/**
 * QueueService — hàng đợi việc trên tab Queue (2 loại, ID lớn/mới nhất luôn ở trên):
 *  - JOB=STORY (REF_ID = Story ID): trigger 5 phút tự tạo ảnh bìa + truyện CMS, ghi Story.LINK.
 *  - JOB=LINK  (REF_ID = Reel.ID): trigger tự xếp khi reel đã đủ view (> ngưỡng) mà chưa gắn link và Story đã có link;
 *    agent gắn link bằng UI xong → đặt STATUS=DONE (+FINISHED_AT) → trigger báo Telegram "đã gắn link".
 */

const QUEUE_MAX_ATTEMPTS = 3;
const QUEUE_STALE_MINUTES = 15;
const LINK_NOTIFIED_KEY = 'LINK_NOTIFIED';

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

  const values = sheet.getRange(2, 4, last - 1, 1).getValues();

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

/** Thêm việc vào queue; bỏ qua việc đang chờ/đang chạy (cùng JOB + REF_ID) */
function enqueueJob(job, items) {
  const existing = readObjects('Queue');
  const busy = {};

  existing.forEach(function (row) {
    const status = String(row.status || '').trim().toUpperCase();
    const attempts = Number(row.attempts) || 0;
    const key = queueKey(row.job, row.ref_id);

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
    const key = queueKey(job, item.refId);

    if (busy[key]) return;

    busy[key] = true;

    rows.push([id++, String(job).toUpperCase(), item.refId || '', 'PENDING', 0, now, '', '', '']);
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

function queueKey(job, refId) {
  return [String(job).toUpperCase(), String(refId || '')].join('|');
}

/**
 * Ghi trạng thái nhiều dòng Queue trong 1 lần (đọc khối D..I rồi ghi lại).
 * Tìm dòng theo ID (không dùng __row) vì sortQueueSheet có thể đã đổi thứ tự dòng
 * trong lúc job đang chạy (vd vừa enqueue thêm STORY) -> __row cũ sẽ ghi nhầm sang dòng khác.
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

  // cột D..I = STATUS · ATTEMPTS · REQUESTED_AT · STARTED_AT · FINISHED_AT · ERROR
  const range = sheet.getRange(minRow, 4, maxRow - minRow + 1, 6);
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

/** Đọc gọn tab Queue (A..E) — dùng cho trigger 5 phút để khỏi đọc cả tab */
function queueBrief() {
  const sheet = sheetByName('Queue');
  const last = sheet.getLastRow();

  if (last < 2) return [];

  return sheet.getRange(2, 1, last - 1, 10).getValues()
    .filter(function (row) { return String(row[0] || '').trim() !== ''; })
    .map(function (row) {
      return {
        id: String(row[0]).trim(),
        job: String(row[1] || '').trim().toUpperCase(),
        refId: String(row[2] || '').trim(),
        status: String(row[3] || '').trim().toUpperCase(),
        attempts: Number(row[4]) || 0,
        finishedAt: row[7] ? timeText(row[7]) : '',
        note: String(row[9] === undefined || row[9] === null ? '' : row[9]).trim()
      };
    });
}

/** Ngày hôm nay theo giờ VN (yyyy-MM-dd) */
function todayVnText() {
  return Utilities.formatDate(new Date(), 'Asia/Saigon', 'yyyy-MM-dd');
}

/**
 * Reup hằng ngày: mỗi page ACTIVE 1 video/ngày.
 * Trả về danh sách Page.ID chưa có job REUP (PENDING/RUNNING, hoặc DONE hôm nay)
 * và CHƯA đăng bài mới hôm nay (job POST DONE hôm nay → không reup nữa — anh chốt 16/12/2026).
 */
function dailyReupMissingPages() {
  const pages = pageBriefMap();
  const today = todayVnText();
  const covered = {};

  queueBrief().forEach(function (row) {
    // Page vừa đăng bài mới hôm nay (POST DONE) → không xếp reup hôm nay
    if (row.job === 'POST' && row.status === 'DONE' && String(row.finishedAt || '').slice(0, 10) === today) { covered[row.refId] = true; return; }
    if (row.job !== 'REUP') return;
    if (row.status === 'PENDING' || row.status === 'RUNNING') { covered[row.refId] = true; return; }
    if (row.status === 'DONE' && String(row.finishedAt || '').slice(0, 10) === today) covered[row.refId] = true;
  });

  return Object.keys(pages).filter(function (id) {
    return pages[id].status === 'ACTIVE' && !covered[id];
  });
}

/** Xếp job REUP PENDING cho page ACTIVE chưa reup hôm nay */
function syncDailyReupJobs() {
  const missing = dailyReupMissingPages();
  if (!missing.length) return 0;
  return enqueueJob('REUP', missing.map(function (id) { return { refId: id }; }));
}

/** NOTE lưu JSON gọn: {sec, src, link, note} (hoặc text thường) */
function parseNoteInfo(text) {
  const raw = String(text || '').trim();
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? obj : { note: raw };
  } catch (error) {
    return { note: raw };
  }
}

function secText(value) {
  const n = Number(value);
  if (!n || n <= 0) return '';
  return (Math.round(n * 10) / 10) + 's';
}

function notifiedLinkIds() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(LINK_NOTIFIED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (error) {
    return [];
  }
}

/** Trạng thái gọn để trigger quyết định có cần chạy tiếp hay không (không đọc cả bảng) */
function queueWorkState() {
  const notified = notifiedLinkIds();
  const state = { storyPending: 0, linkPending: 0, reupPending: 0, postPending: 0, actionPending: 0, unnotified: 0 };

  queueBrief().forEach(function (row) {
    if (row.status === 'PENDING') {
      if (row.job === 'STORY') state.storyPending++;
      else if (row.job === 'LINK') state.linkPending++;
      else if (row.job === 'REUP') state.reupPending++;
      else if (row.job === 'POST') state.postPending++;
      else state.actionPending++;
    }
    if ((row.job === 'LINK' || row.job === 'REUP' || row.job === 'POST') && row.status === 'DONE' && notified.indexOf(row.id) < 0) state.unnotified++;
  });

  return state;
}

function countUnnotifiedLinkDone() {
  return queueWorkState().unnotified;
}

/** Map page theo Page.ID nội bộ: { storyId, name, status } */
function pageBriefMap() {
  const sheet = sheetByName('Page');
  const last = Math.min(sheet.getLastRow(), 500);
  const map = {};

  if (last < 2) return map;

  sheet.getRange(2, 1, last - 1, 7).getValues().forEach(function (row) {
    const id = String(row[0] || '').trim();
    if (!id) return;
    map[id] = { storyId: String(row[1] || '').trim(), name: String(row[2] || '').trim(), status: String(row[5] || '').trim().toUpperCase() };
  });

  return map;
}

/** Map Story ID → link (chỉ đọc cột A & LINK, không đọc cả cột prompt nặng) */
function storyLinkMap() {
  const sheet = sheetByName('Story');
  const linkColumn = TAB_HEADERS.Story.indexOf('LINK') + 1;
  const last = Math.min(sheet.getLastRow(), 3000);
  const map = {};

  if (last < 2) return map;

  const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
  const links = sheet.getRange(2, linkColumn, last - 1, 1).getValues();

  ids.forEach(function (row, index) {
    const id = String(row[0] || '').trim();
    if (id) map[id] = String(links[index][0] || '').trim();
  });

  return map;
}

/** Reel gọn: [{ id, pageId, link, view, linked }] */
function reelBriefRows() {
  const sheet = sheetByName('Reel');
  const last = Math.min(sheet.getLastRow(), 3000);
  const rows = [];

  if (last < 2) return rows;

  sheet.getRange(2, 1, last - 1, 5).getValues().forEach(function (row) {
    const id = String(row[0] || '').trim();
    if (!id) return;
    rows.push({
      id: id,
      pageId: String(row[1] || '').trim(),
      link: String(row[2] || '').trim(),
      view: Number(row[3]) || 0,
      linked: row[4] === true || String(row[4]).toLowerCase() === 'true'
    });
  });

  return rows;
}

/**
 * Tìm reel đủ view (vàng) mà chưa gắn link cần xếp việc:
 *  - Story của page chưa có LINK  → cần job STORY (tạo ảnh + truyện)
 *  - Story đã có LINK            → cần job LINK (chờ agent gắn link bằng UI, REF_ID = Reel.ID)
 */
function collectReelJobCandidates() {
  const threshold = Number(getConfig().thresholdYellow || 5000);
  const pages = pageBriefMap();
  const stories = storyLinkMap();
  const busy = {};

  queueBrief().forEach(function (row) {
    if (row.status === 'PENDING' || row.status === 'RUNNING' || row.status === 'DONE' || (row.status === 'ERROR' && row.attempts >= QUEUE_MAX_ATTEMPTS)) {
      busy[row.job + '|' + row.refId] = true;
    }
  });

  const storyIds = {};
  const linkIds = {};

  reelBriefRows().forEach(function (reel) {
    if (!reel.link || reel.linked) return;
    if (!(reel.view > threshold)) return;

    const page = pages[reel.pageId];
    if (!page || page.status !== 'ACTIVE') return;

    const storyId = page.storyId || reel.pageId;
    if (stories[storyId] === undefined) return;

    if (!stories[storyId]) {
      if (!busy['STORY|' + storyId]) storyIds[storyId] = true;
      return;
    }

    if (!busy['LINK|' + reel.id]) linkIds[reel.id] = true;
  });

  return { storyIds: Object.keys(storyIds), linkIds: Object.keys(linkIds) };
}

/** Quét reel vàng → xếp job STORY/LINK còn thiếu vào Queue (mới nhất lên đầu nhờ sortQueueSheet) */
function syncReelJobs() {
  const candidates = collectReelJobCandidates();
  let added = 0;

  if (candidates.storyIds.length) {
    added += enqueueJob('STORY', candidates.storyIds.map(function (id) { return { refId: id }; }));
  }

  if (candidates.linkIds.length) {
    added += enqueueJob('LINK', candidates.linkIds.map(function (id) { return { refId: id }; }));
  }

  return { stories: candidates.storyIds.length, links: candidates.linkIds.length, added: added };
}

/** Job LINK / REUP / POST vừa được đánh DONE → báo Telegram 1 lần cho từng job (id đã báo lưu Script Properties) */
function notifyDoneLinkJobs() {
  const done = queueBrief().filter(function (row) {
    return (row.job === 'LINK' || row.job === 'REUP' || row.job === 'POST') && row.status === 'DONE';
  });
  if (!done.length) return 0;

  const notified = notifiedLinkIds();
  const fresh = done.filter(function (row) { return notified.indexOf(row.id) < 0; });
  if (!fresh.length) return 0;
  // Thứ tự theo ID từ trên xuống dưới (Queue xếp ID giảm dần) — anh chốt 18/12/2026
  fresh.sort(function (a, b) { return (Number(b.id) || 0) - (Number(a.id) || 0); });

  const pages = pageBriefMap();
  const stories = storyLinkMap();
  const reelById = {};
  reelBriefRows().forEach(function (reel) { reelById[reel.id] = reel; });

  const linkRows = fresh.filter(function (row) { return row.job === 'LINK'; });
  const reupRows = fresh.filter(function (row) { return row.job === 'REUP'; });
  const postRows = fresh.filter(function (row) { return row.job === 'POST'; });

  if (linkRows.length) {
    let html = '🔗 <b>Đã gắn link ' + linkRows.length + ' reel</b>';

    linkRows.forEach(function (row, index) {
      const reel = reelById[row.refId];
      const page = reel ? pages[reel.pageId] : null;
      const storyId = page ? (page.storyId || reel.pageId) : '';
      const storyLink = storyId ? stories[storyId] : '';
      const info = parseNoteInfo(row.note);

      html += '\n\n<b>' + (index + 1) + '.</b> <b>' + escapeHtml(page ? page.name : 'Page ?') + '</b>' + (page ? ' <code>#' + escapeHtml(row.refId) + '</code>' : '');
      html += '\n🎞 ' + (reel && reel.link ? '<a href="' + escapeHtml(reel.link) + '">Xem reel</a>' : 'Reel ' + escapeHtml(row.refId));
      if (storyLink) html += '\n📖 <a href="' + escapeHtml(storyLink) + '">Mở truyện</a>';
      if (info.note) html += '\n📝 ' + escapeHtml(String(info.note));
    });

    telegram(html);
  }

  if (reupRows.length) {
    const items = [];

    reupRows.forEach(function (row, index) {
      const page = pages[row.refId];
      const info = parseNoteInfo(row.note);
      const bits = [];
      let item = '\n\n<b>' + (index + 1) + '.</b> <b>' + escapeHtml(page ? page.name : ('Page #' + row.refId)) + '</b>' + (page ? ' <code>#' + escapeHtml(row.refId) + '</code>' : '');

      if (info.sec) bits.push('⏱ ' + secText(info.sec));
      if (info.src) bits.push('📥 nguồn ' + secText(info.src));
      if (bits.length) item += '\n' + bits.join(' · ');
      if (info.link) item += '\n🔗 <a href="' + escapeHtml(info.link) + '">Mở bài</a>';
      if (info.note) item += '\n📝 ' + escapeHtml(String(info.note));

      items.push(item);
    });

    telegramListChunks('🎬 <b>Đã reup xong ' + reupRows.length + ' page</b>', items);
  }

  if (postRows.length) {
    let html = '📝 <b>Đã đăng bài xong ' + postRows.length + ' page</b>';

    postRows.forEach(function (row, index) {
      const page = pages[row.refId];
      const info = parseNoteInfo(row.note);

      html += '\n\n<b>' + (index + 1) + '.</b> <b>' + escapeHtml(page ? page.name : ('Page #' + row.refId)) + '</b>' + (page ? ' <code>#' + escapeHtml(row.refId) + '</code>' : '');
      if (info.stt) html += '\n📖 Story STT ' + escapeHtml(String(info.stt));
      if (info.link) html += '\n🔗 <a href="' + escapeHtml(info.link) + '">Mở bài</a>';
      if (info.note) html += '\n📝 ' + escapeHtml(String(info.note));
    });

    telegram(html);
  }

  const next = notified.concat(fresh.map(function (row) { return row.id; })).slice(-500);
  PropertiesService.getScriptProperties().setProperty(LINK_NOTIFIED_KEY, JSON.stringify(next));

  return fresh.length;
}

/** Trigger + nút "Chạy Queue": quét reel vàng xếp job STORY/LINK, xử lý STORY, báo Telegram cho LINK vừa DONE */
function jobProcessQueue(ctx) {
  const config = (ctx && ctx.config) || getConfig();
  const startedAt = Date.now();
  const deadline = startedAt + Number(config.TIME_BUDGET_SECONDS || 240) * 1000;

  recoverStaleQueue(QUEUE_STALE_MINUTES);

  const synced = syncReelJobs();
  syncDailyReupJobs();
  const pending = queueRows('PENDING').sort(queueSortById);
  const storyJobs = pending.filter(function (row) {
    return String(row.job || '').toUpperCase() === 'STORY';
  }).slice(0, Number(config.STORY_BATCH_PER_RUN || 2));

  const counts = { processed: 0, errors: 0 };

  if (storyJobs.length) {
    runStoryJobs(storyJobs, config, deadline, counts);
    syncReelJobs();
  }

  const auxJobs = pending.filter(function (row) {
    const job = String(row.job || '').toUpperCase();
    return job === 'CLEAN' || job === 'REPORT';
  });

  auxJobs.forEach(function (row) {
    if (Date.now() > deadline) return;

    markQueueRows([row], 'RUNNING');

    try {
      if (String(row.job || '').toUpperCase() === 'CLEAN') {
        const res = pruneOldData();
        notifyReport('🧹 Đã dọn dữ liệu cũ', ['Queue xoá: ' + (res.Queue || 0) + ' dòng', 'Stats xoá: ' + (res.Stats || 0) + ' dòng']);
      } else {
        sendDailyReport();
      }

      row.__status = 'DONE';
      row.__error = '';
      row.__finishedAt = nowText();
      counts.processed++;
    } catch (error) {
      const message = String(error && error.message ? error.message : error);
      const attempts = (Number(row.attempts) || 0) + 1;

      row.__attempts = attempts;
      row.__finishedAt = nowText();
      row.__error = message.slice(0, 300);
      row.__status = attempts >= QUEUE_MAX_ATTEMPTS ? 'ERROR' : 'PENDING';

      if (attempts >= QUEUE_MAX_ATTEMPTS) counts.errors++;
    }

    saveQueueRows([row]);
  });

  const notified = notifyDoneLinkJobs();
  const pendingNow = queueRows('PENDING');
  const linkJobs = pendingNow.filter(function (row) { return String(row.job || '').toUpperCase() === 'LINK'; }).length;
  const postJobs = pendingNow.filter(function (row) { return String(row.job || '').toUpperCase() === 'POST'; }).length;
  const remaining = pendingNow.length;

  return {
    processed: counts.processed,
    errors: counts.errors,
    notified: notified,
    queuedStory: synced.stories,
    queuedLink: synced.links,
    linkPending: linkJobs,
    postPending: postJobs,
    remaining: remaining,
    note: 'Còn ' + remaining + ' việc chờ' + (linkJobs ? ' (' + linkJobs + ' LINK chờ gắn)' : '') + (postJobs ? ' (' + postJobs + ' POST chờ đăng)' : '')
  };
}
