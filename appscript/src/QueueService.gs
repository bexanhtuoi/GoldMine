/**
 * QueueService — hàng đợi việc: enqueue, bốc PENDING chạy theo nhóm 5 page,
 * retry/dừng theo hạn mức thời gian, sắp xếp tab Queue. Dispatcher gọi đúng
 * JobMeasure (đo reel) / StoryService (gắn link) / JobPost (đăng bài).
 */

const QUEUE_GROUP_SIZE = 5;
const QUEUE_MAX_ATTEMPTS = 3;
const QUEUE_STALE_MINUTES = 15;

/** Header Queue đã đúng schema mới chưa (lần đầu sẽ do ensureAllTabs sửa) */
function queueColumnsReady() {
  const sheet = ss().getSheetByName('Queue');

  if (!sheet) return false;

  const header = sheet.getRange(1, 1, 1, TAB_HEADERS.Queue.length).getValues()[0];

  return header.join('|') === TAB_HEADERS.Queue.join('|');
}

/** Đọc tab Page 1 lần rồi tra theo Page.ID (tránh đọc lại 30 lần/lượt) */
function indexPages() {
  const map = {};

  pageRows(false).forEach(function (page) {
    map[String(page.id)] = page;
  });

  return map;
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

    // Việc đã lỗi 3 lần thì không xếp lại (tránh comment/đăng lặp vô hạn)
    if (status === 'ERROR' && attempts >= QUEUE_MAX_ATTEMPTS) busy[key] = true;
  });

  const now = nowText();
  let id = existing.reduce(function (top, row) { return Math.max(top, Number(row.id) || 0); }, 0) + 1;
  const rows = [];

  items.forEach(function (item) {
    const key = queueKey(job, item.pageId, item.refId);

    if (busy[key]) return;

    busy[key] = true;

    rows.push([id++, String(job).toUpperCase(), item.pageId, item.refId || '', 'PENDING', 0, now, '', '', '']);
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
  return [String(job).toUpperCase(), String(pageId), String(refId || '')].join('|');
}

/**
 * Ghi trạng thái nhiều dòng Queue trong 1 lần (đọc khối E..J rồi ghi lại).
 * Chỉ dòng có cờ thay đổi mới bị sửa, các dòng chen giữa giữ nguyên.
 */
function saveQueueRows(rows) {
  const touched = rows.filter(function (row) { return Number(row.__row) > 1; });

  if (!touched.length) return;

  const minRow = touched.reduce(function (min, row) { return Math.min(min, row.__row); }, Infinity);
  const maxRow = touched.reduce(function (max, row) { return Math.max(max, row.__row); }, 0);

  const range = sheetByName('Queue').getRange(minRow, 5, maxRow - minRow + 1, 6);
  const values = range.getValues();

  touched.forEach(function (row) {
    const line = values[row.__row - minRow];

    if (row.__status) line[0] = row.__status;
    if (row.__attempts !== undefined) line[1] = row.__attempts;
    if (row.__startedAt !== undefined) line[3] = row.__startedAt;
    if (row.__finishedAt !== undefined) line[4] = row.__finishedAt;
    if (row.__error !== undefined) line[5] = row.__error;
  });

  range.setValues(values);
}

/** Dòng RUNNING bị bỏ dở (hết 6 phút / lỗi) quá N phút -> trả về PENDING để chạy lại */
function recoverStaleQueue(maxMinutes) {
  const minutes = Number(maxMinutes || QUEUE_STALE_MINUTES);
  const cutoff = Date.now() - minutes * 60000;

  const stale = queueRows('RUNNING').filter(function (row) {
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
  writeLog('STATS', '', 'dọn queue treo', 'OK', 'tra ve PENDING=' + stale.length);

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

/** Trigger + nút "Chạy Queue": bốc PENDING ra chạy, hết ngân sách thời gian thì dừng */
function jobProcessQueue(ctx) {
  const config = (ctx && ctx.config) || getConfig();
  const startedAt = Date.now();
  const deadline = startedAt + Number(config.TIME_BUDGET_SECONDS || 270) * 1000;

  recoverStaleQueue(QUEUE_STALE_MINUTES);

  const pending = queueRows('PENDING').sort(queueSortById);

  if (!pending.length) return { done: true, processed: 0, errors: 0, remaining: 0, note: 'Queue rỗng' };

  const take = pending.slice(0, Number(config.PAGE_BATCH || 30));
  const ledger = createReelLedger();
  const pagesById = indexPages();
  const counts = { processed: 0, errors: 0, skipped: 0 };

  // Token chết thì dừng cả lượt, KHÔNG đánh ERROR hàng loạt
  const tokenError = checkTokenAlive(config, take, pagesById);

  if (tokenError) {
    warnTokenDead(tokenError);
    return { done: false, processed: 0, errors: 0, skipped: 0, remaining: pending.length, note: 'token lỗi: ' + tokenError };
  }

  const measureJobs = dedupeMeasureJobs(take.filter(function (row) {
    return ['ADD_REEL', 'STATS'].indexOf(String(row.job || '').toUpperCase()) >= 0;
  }));

  const linkJobs = take.filter(function (row) {
    return String(row.job || '').toUpperCase() === 'LINK';
  }).slice(0, Number(config.LINK_BATCH || 20));

  const postJobs = take.filter(function (row) {
    return String(row.job || '').toUpperCase() === 'POST';
  }).slice(0, 1); // mỗi lượt chỉ đăng 1 reel (an toàn, không bắn dồn)

  const otherJobs = take.filter(function (row) {
    const job = String(row.job || '').toUpperCase();
    return ['ADD_REEL', 'STATS', 'LINK', 'POST'].indexOf(job) < 0;
  });

  runMeasureJobs(measureJobs, config, deadline, ledger, counts, pagesById);

  if (Date.now() < deadline) runLinkJobs(linkJobs, config, deadline, ledger, counts);

  if (Date.now() < deadline) runPostJobs(postJobs, config, deadline, counts);

  otherJobs.forEach(function (row) {
    row.__status = 'ERROR';
    row.__error = 'JOB chưa có worker: ' + row.job;
    row.__finishedAt = nowText();
    counts.skipped++;
  });

  if (otherJobs.length) saveQueueRows(otherJobs);

  flushReelLedger(ledger);

  const pendingLeft = queueRows('PENDING');
  const remaining = pendingLeft.length;
  const pendingByJob = {};

  pendingLeft.forEach(function (row) {
    const job = String(row.job || '').toUpperCase();
    pendingByJob[job] = (pendingByJob[job] || 0) + 1;
  });

  sortQueueSheet();
  notifyQueueRun(take, remaining, Date.now() - startedAt, pendingByJob);

  return {
    done: remaining === 0,
    processed: counts.processed,
    errors: counts.errors,
    skipped: counts.skipped,
    remaining: remaining
  };
}
