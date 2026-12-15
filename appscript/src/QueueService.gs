/**
 * QueueService — hàng đợi việc trên tab Queue:
 *  - JOB=STORY  : trigger 5 phút tự làm (ảnh bìa + truyện CMS + ghi Story!LINK → xếp LINK)
 *  - JOB=LINK   : chờ agent làm bằng UI (comment link dưới reel)
 *  - JOB=MEASURE: chờ agent làm bằng UI (đo view → ghi Stats)
 *
 * Trigger chỉ bốc STORY; LINK/MEASURE để nguyên PENDING cho agent.
 */

const QUEUE_MAX_ATTEMPTS = 3;
const QUEUE_STALE_MINUTES = 15;

/** Header Queue đã đúng schema mới chưa (lần đầu sẽ do ensureAllTabs sửa) */
function queueColumnsReady() {
  const sheet = ss().getSheetByName('Queue');

  if (!sheet) return false;

  const header = sheet.getRange(1, 1, 1, TAB_HEADERS.Queue.length).getValues()[0];

  return header.join('|') === TAB_HEADERS.Queue.join('|');
}

/** Đọc danh sách việc trong queue, lọc theo trạng thái nếu cần */
function queueRows(status) {
  const rows = readObjects('Queue');

  if (!status) return rows;

  const wanted = String(status).trim().toUpperCase();

  return rows.filter(function (row) {
    return String(row.status || '').trim().toUpperCase() === wanted;
  });
}

function queueSortById(a, b) {
  return (Number(a.id) || 0) - (Number(b.id) || 0);
}

/** Đếm việc đang chờ — chỉ đọc 1 cột để trigger thoát nhanh khi queue rỗng */
function queuePendingCount() {
  const sheet = ss().getSheetByName('Queue');

  if (!sheet) return 0;

  const last = sheet.getLastRow();

  if (last < 2) return 0;

  const values = sheet.getRange(2, 5, last - 1, 1).getValues();

  return values.filter(function (row) {
    return String(row[0] || '').trim().toUpperCase() === 'PENDING';
  }).length;
}

/** Đếm riêng việc STORY đang chờ — trigger chỉ cần chạy khi còn loại này */
function storyPendingCount() {
  const rows = readObjects('Queue');

  return rows.filter(function (row) {
    return String(row.job || '').toUpperCase() === 'STORY' && String(row.status || '').toUpperCase() === 'PENDING';
  }).length;
}

/** Thêm việc vào queue; bỏ qua việc đang chờ/đang chạy (cùng JOB + PAGE_ID + REF_ID) */
function enqueueJob(job, items) {
  const existing = readObjects('Queue');
  const busy = {};

  existing.forEach(function (row) {
    const status = String(row.status || '').trim().toUpperCase();
    const attempts = Number(row.attempts) || 0;
    const key = queueKey(row.job, row.page_id, row.ref_id);

    if (status === 'PENDING' || status === 'RUNNING') {
      busy[key] = true;
      return;
    }

    // Việc đã lỗi 3 lần thì không xếp lại (tránh lặp vô hạn)
    if (status === 'ERROR' && attempts >= QUEUE_MAX_ATTEMPTS) busy[key] = true;
  });

  const now = nowText();
  let id = existing.reduce(function (top, row) { return Math.max(top, Number(row.id) || 0); }, 0) + 1;
  const rows = [];

  items.forEach(function (item) {
    const key = queueKey(job, item.pageId, item.refId);

    if (busy[key]) return;

    busy[key] = true;

    rows.push([id++, String(job).toUpperCase(), item.pageId || '', item.refId || '', 'PENDING', 0, now, '', '', '']);
  });

  if (rows.length) {
    writeBlock('Queue', sheetByName('Queue').getLastRow() + 1, rows);
    sortQueueSheet();
  }

  return rows.length;
}

/** Sắp lại Queue: ID lớn (mới nhất) lên đầu để dễ nhìn */
function sortQueueSheet() {
  const rows = readObjects('Queue');

  if (!rows.length) return 0;

  const sorted = rows.slice().sort(function (a, b) {
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });

  const sheet = sheetByName('Queue');
  const last = sheet.getLastRow();

  if (last > 1) sheet.getRange(2, 1, last - 1, TAB_HEADERS.Queue.length).clearContent();

  writeBlock('Queue', 2, sorted.map(function (row) {
    return TAB_HEADERS.Queue.map(function (header) {
      const value = row[header.toLowerCase()];

      return value === undefined || value === null ? '' : value;
    });
  }));

  return sorted.length;
}

function queueKey(job, pageId, refId) {
  return [String(job).toUpperCase(), String(pageId || ''), String(refId || '')].join('|');
}

/**
 * Ghi trạng thái nhiều dòng Queue trong 1 lần (đọc khối E..J rồi ghi lại).
 * Tìm dòng theo ID (không dùng __row) vì sortQueueSheet có thể đã đổi thứ tự dòng
 * trong lúc job đang chạy (vd vừa enqueue LINK) -> __row cũ sẽ ghi nhầm sang dòng khác.
 */
function saveQueueRows(rows) {
  const touched = rows.filter(function (row) { return row && row.id !== undefined && row.id !== null && row.id !== ''; });

  if (!touched.length) return;

  const sheet = sheetByName('Queue');
  const last = sheet.getLastRow();

  if (last < 2) return;

  const idValues = sheet.getRange(2, 1, last - 1, 1).getValues();
  const rowById = {};

  idValues.forEach(function (line, index) {
    const key = String(Number(line[0])).trim();
    if (key && key !== 'NaN') rowById[key] = index + 2;
  });

  const positions = [];

  touched.forEach(function (row) {
    const pos = rowById[String(Number(row.id)).trim()];
    if (pos) positions.push(pos);
  });

  if (!positions.length) return;

  const minRow = positions.reduce(function (min, pos) { return Math.min(min, pos); }, Infinity);
  const maxRow = positions.reduce(function (max, pos) { return Math.max(max, pos); }, 0);

  const range = sheet.getRange(minRow, 5, maxRow - minRow + 1, 6);
  const values = range.getValues();

  touched.forEach(function (row) {
    const pos = rowById[String(Number(row.id)).trim()];
    if (!pos) return;

    const line = values[pos - minRow];

    if (row.__status) line[0] = row.__status;
    if (row.__attempts !== undefined) line[1] = row.__attempts;
    if (row.__startedAt !== undefined) line[3] = row.__startedAt;
    if (row.__finishedAt !== undefined) line[4] = row.__finishedAt;
    if (row.__error !== undefined) line[5] = row.__error;
  });

  range.setValues(values);
}

/** Dòng STORY RUNNING bị bỏ dở quá N phút -> trả về PENDING để chạy lại */
function recoverStaleQueue(maxMinutes) {
  const minutes = Number(maxMinutes || QUEUE_STALE_MINUTES);
  const cutoff = Date.now() - minutes * 60000;

  const stale = queueRows('RUNNING').filter(function (row) {
    if (String(row.job || '').toUpperCase() !== 'STORY') return false;

    const started = row.started_at ? new Date(row.started_at).getTime() : 0;

    return started > 0 && started < cutoff;
  });

  if (!stale.length) return 0;

  stale.forEach(function (row) {
    row.__status = 'PENDING';
    row.__attempts = (Number(row.attempts) || 0) + 1;
    row.__error = 'treo từ ' + timeText(row.started_at) + ' — chạy lại';
    row.__startedAt = '';
    row.__finishedAt = '';
  });

  saveQueueRows(stale);

  return stale.length;
}

function markQueueRows(rows, status, startedAt) {
  const stamp = startedAt || nowText();

  rows.forEach(function (row) {
    row.__status = status;
    if (status === 'RUNNING') row.__startedAt = stamp;
    if (status === 'DONE' || status === 'ERROR') row.__finishedAt = stamp;
  });

  saveQueueRows(rows);
}

/** Khi 1 story có link: xếp việc LINK cho mọi page ACTIVE đang dùng story đó */
function enqueueLinkJobsForStory(storyId) {
  const pages = readObjects('Page').filter(function (page) {
    const sid = String(page.story_id || '').trim() || String(page.id);

    return sid === String(storyId) && String(page.status || '').toUpperCase() === 'ACTIVE';
  });

  if (!pages.length) return 0;

  return enqueueJob('LINK', pages.map(function (page) {
    return { pageId: page.id, refId: storyId };
  }));
}

/** Trigger + nút "Chạy Queue": chỉ xử lý JOB=STORY; LINK/MEASURE để agent làm bằng UI */
function jobProcessQueue(ctx) {
  const config = (ctx && ctx.config) || getConfig();
  const startedAt = Date.now();
  const deadline = startedAt + Number(config.TIME_BUDGET_SECONDS || 240) * 1000;

  recoverStaleQueue(QUEUE_STALE_MINUTES);

  const pending = queueRows('PENDING').sort(queueSortById);

  if (!pending.length) return { processed: 0, errors: 0, remaining: 0, note: 'Queue rỗng' };

  const storyJobs = pending.filter(function (row) {
    return String(row.job || '').toUpperCase() === 'STORY';
  }).slice(0, Number(config.STORY_BATCH_PER_RUN || 2));

  if (!storyJobs.length) {
    return {
      processed: 0,
      errors: 0,
      remaining: pending.length,
      note: 'Không có việc STORY — còn ' + pending.length + ' việc UI (LINK/MEASURE) chờ agent'
    };
  }

  const counts = { processed: 0, errors: 0 };

  runStoryJobs(storyJobs, config, deadline, counts);

  const remaining = queueRows('PENDING').length;

  return {
    processed: counts.processed,
    errors: counts.errors,
    remaining: remaining,
    note: 'Còn ' + remaining + ' việc chờ'
  };
}
