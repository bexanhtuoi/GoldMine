/**
 * MenuJobs — các lệnh chạy tay trên menu (Thêm Page/Reels, Thống kê, Gắn link,
 * Chạy Queue, Kiểm tra, Reup, Đăng bài) + bản trigger-safe của chúng.
 * Chỉ điều phối: đẩy việc vào Queue hoặc gọi đúng 1 service.
 */

function menuHealth() {
  const result = runWithLock('HEALTH', jobHealth);
  if (!result) return;

  showResult('Kiểm tra', result.report.map(function (row) {
    return row.via + ': ' + row.status + ' · ' + row.pages + ' page' + (row.error ? ' · ' + row.error : '');
  }));
}

/** Trigger-safe: kiểm tra token/quyền rồi báo Telegram, không mở popup */
function runHealthTrigger() {
  withScriptLock(function () {
    try {
      const result = jobHealth({ config: getConfig(), dryRun: false });

      const bad = result.report.filter(function (row) { return row.status !== 'OK'; });

      if (bad.length) {
        notifyReport('🔑 Kiểm tra token — có lỗi', bad.map(function (row) {
          return 'Via ' + row.via + ': ' + (row.error || row.status);
        }));
      }
    } catch (error) {
      writeLog('HEALTH', '', 'kiểm tra tự động', 'ERROR', String(error.message).slice(0, 200));
      telegram('<b>KIỂM TRA LỖI</b>\n' + String(error.message).slice(0, 300));
    }
  });
}

function menuAddPage() {
  const html = HtmlService.createHtmlOutputFromFile('PagePicker').setWidth(940).setHeight(680);
  SpreadsheetApp.getUi().showModalDialog(html, 'Thêm Page');
}

function menuAddReel() {
  const pages = pageRows(true);
  if (!pages.length) return showResult('Thêm Reels', ['Không có page ACTIVE.'], 'warn');

  const count = enqueueJob('ADD_REEL', pages.map(function (page) { return { pageId: page.id }; }));

  showResult('Thêm Reels → Queue', [
    'Đã xếp ' + count + ' page vào hàng đợi.',
    'Trigger 5 phút sẽ tự chạy (hoặc bấm Chạy Queue).'
  ]);
}

function menuStats() {
  const pages = pageRows(true);
  if (!pages.length) return showResult('Thống kê', ['Không có page ACTIVE.'], 'warn');

  const count = enqueueJob('STATS', pages.map(function (page) { return { pageId: page.id }; }));

  showResult('Thống kê → Queue', [
    'Đã xếp ' + count + ' page vào hàng đợi.',
    'Trigger 5 phút sẽ tự chạy (hoặc bấm Chạy Queue).'
  ]);
}

/** Reel đang có view vượt ngưỡng vàng, chưa gắn link, thuộc page đang ACTIVE */
function yellowLinkTasks() {
  const threshold = getConfig().thresholdYellow;
  const activePages = {};

  pageRows(true).forEach(function (page) { activePages[String(page.id)] = true; });

  return readObjects('Reel').filter(function (reel) {
    if (!String(reel.link || '').trim()) return false;
    if (!activePages[String(reel.page_id)]) return false;

    const linked = reel.linked === true || String(reel.linked).toLowerCase() === 'true';

    return !linked && Number(reel.view || 0) > threshold;
  }).map(function (reel) {
    return { pageId: reel.page_id, refId: reelFbId(reel) };
  });
}

function menuAttachLink() {
  const html = HtmlService.createHtmlOutputFromFile('LinkPicker').setWidth(1180).setHeight(760);
  SpreadsheetApp.getUi().showModalDialog(html, 'Gắn link truyện cho Reel');
}

/**
 * Dữ liệu cho hộp chọn reel:
 * - eligible: reel đủ điều kiện gắn (view > ngưỡng vàng và chưa gắn link)
 * - searchable: toàn bộ reel đã có trong sổ, để tìm và thêm tay
 */
function linkPickerData() {
  const config = getConfig();
  const pages = pageRows(false);
  const byId = {};
  const active = {};

  pages.forEach(function (page) {
    byId[String(page.id)] = page;

    if (String(page.status || '').trim().toUpperCase() === 'ACTIVE') active[String(page.id)] = true;
  });

  const all = readObjects('Reel').filter(function (row) {
    if (!String(row.link || '').trim()) return false;
    if (!active[String(row.page_id)]) return false;

    return true;
  }).map(function (row) {
    const page = byId[String(row.page_id)] || {};

    return {
      reelId: reelFbId(row),
      link: String(row.link).trim(),
      pageId: String(row.page_id),
      pageName: String(page.name || ''),
      view: Number(row.view || 0),
      linked: row.linked === true || String(row.linked).toLowerCase() === 'true',
      lastStatisAt: timeText(row.last_statis_at)
    };
  }).filter(function (row) { return row.reelId; });

  const eligible = all.filter(function (row) {
    return !row.linked && row.view > config.thresholdYellow;
  }).sort(function (a, b) { return b.view - a.view; });

  const searchable = all.slice().sort(function (a, b) { return b.view - a.view; });

  return {
    threshold: config.thresholdYellow,
    pages: pages.filter(function (page) {
      return String(page.status || '').trim().toUpperCase() === 'ACTIVE';
    }).map(function (page) {
      return { id: String(page.id), name: String(page.name || '') };
    }),
    eligible: eligible,
    searchable: searchable
  };
}

/** Nhận danh sách reel người dùng tick trong hộp chọn -> xếp vào Queue */
function enqueueLinkSelection(items) {
  const linkedIds = {};

  readObjects('Reel').forEach(function (row) {
    if (row.linked === true || String(row.linked).toLowerCase() === 'true') linkedIds[reelFbId(row)] = true;
  });

  const picked = (items || []).filter(function (item) { return item && item.refId && item.pageId; });

  if (!picked.length) throw new Error('Chưa chọn reel nào');

  const tasks = [];
  let skipped = 0;

  picked.forEach(function (item) {
    const reelId = String(item.refId);

    if (linkedIds[reelId]) {
      skipped++;
      return;
    }

    tasks.push({ pageId: item.pageId, refId: reelId });
  });

  const queued = tasks.length ? enqueueJob('LINK', tasks) : 0;

  writeLog('LINK', '', 'chọn tay trên UI', 'OK', 'chon=' + picked.length + ' · xep=' + queued + ' · bo_qua_da_gan=' + skipped);

  return { queued: queued, picked: picked.length, skipped: skipped };
}

/** Chạy 1 hàm dưới lock, dùng được cả trong trigger (không mở popup) */
function withScriptLock(fn) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) return null;

  const started = Date.now();

  try {
    ensureAllTabs();
    return fn();
  } finally {
    addRuntime((Date.now() - started) / 1000);
    flushLogs();
    lock.releaseLock();
  }
}

/** Trigger-safe: nạp Thống kê vào queue (dùng khi bật lại hẹn giờ) */
function enqueueStatsBatch() {
  const result = withScriptLock(function () {
    return enqueueJob('STATS', pageRows(true).map(function (page) { return { pageId: page.id }; }));
  });

  if (result === null) return;

  writeLog('STATS', '', 'nạp queue', 'OK', 'thong ke=' + result + ' page');
}

/** Trigger-safe: nạp Gắn link vào queue (dùng khi bật lại hẹn giờ) */
function enqueueLinkBatch() {
  const result = withScriptLock(function () {
    return enqueueJob('LINK', yellowLinkTasks());
  });

  if (result === null) return;

  writeLog('LINK', '', 'nạp queue', 'OK', 'gan link=' + result + ' reel');
}

/** Nút chạy queue ngay (không chờ trigger) */
function menuRunQueue() {
  const result = runWithLock('STATS', jobProcessQueue);
  if (!result) return;

  showResult('Chạy Queue', [
    'Xử lý xong: ' + (result.processed || 0),
    'Lỗi: ' + (result.errors || 0),
    'Còn chờ: ' + (result.remaining || 0),
    result.note || (result.done ? 'Queue đã sạch.' : 'Còn việc — bấm tiếp hoặc chờ trigger.')
  ]);
}

/** Trigger-safe: dọn dữ liệu cũ hằng ngày (Log/Queue 3 ngày, Stats 30 ngày) */

/** Trigger-safe: chạy queue không dùng UI. Thoát ngay khi queue rỗng để tiết kiệm hạn mức. */
function runQueueTrigger() {
  if (queueColumnsReady() && queuePendingCount() === 0) return;

  withScriptLock(function () {
    try {
      const config = getConfig();
      const result = jobProcessQueue({ config: config, dryRun: config.dryRun });

      writeLog('STATS', '', 'queue trigger', 'OK', 'xu ly=' + result.processed + ' · loi=' + result.errors + ' · con=' + result.remaining);
    } catch (error) {
      writeLog('STATS', '', 'queue trigger', 'ERROR', String(error.message).slice(0, 200));
    }
  });
}

/** Đăng bài: quét thư mục video/, xem trước rồi mới xếp Queue */
function menuPostQueue() {
  const plan = withScriptLock(function () { return postQueuePlan(); });

  if (!plan) return showResult('Đăng bài', ['Đang bận, thử lại sau.'], 'warn');

  if (!plan.plan.length) {
    return showResult('Đăng bài', [
      'Không có page nào đăng được.',
      'Video trong thư mục: ' + plan.videos,
      plan.skipped.length ? 'Bỏ qua: ' + plan.skipped.join(' · ') : 'Thư mục video/ trống.'
    ], 'warn');
  }

  const lines = plan.plan.slice(0, 12).map(function (item, index) {
    return (index + 1) + ') ' + item.name + ' — ' + item.file + ' (' + item.mb + 'MB)';
  });

  if (plan.plan.length > 12) lines.push('… và ' + (plan.plan.length - 12) + ' page khác');

  const ui = SpreadsheetApp.getUi();
  const answer = ui.alert(
    'Đăng ' + plan.plan.length + ' reel',
    lines.join('\n') + '\n\nChỉ xếp vào Queue (trigger 5 phút sẽ đăng). Tiếp tục?',
    ui.ButtonSet.YES_NO
  );

  if (answer !== ui.Button.YES) return;

  const queued = withScriptLock(function () {
    return enqueueJob('POST', plan.plan.map(function (item) {
      return { pageId: item.pageId, refId: item.refId };
    }));
  });

  showResult('Đăng bài → Queue', [
    'Đã xếp ' + (queued || 0) + ' việc POST.',
    plan.skipped.length ? 'Bỏ qua: ' + plan.skipped.length + ' page' : 'Không bỏ page nào.',
    'Trigger 5 phút sẽ đăng (hoặc bấm Chạy Queue).'
  ]);
}

function menuReup() {
  showResult('Reup', [
    'Chưa nối worker cắt video.',
    'Khi có worker: cắt bằng ffmpeg rồi thêm dòng Queue (JOB=POST, REF_ID=id file đã cắt).'
  ], 'warn');
}

/** Cấu hình từng nhóm hẹn giờ — mỗi tài khoản có thể bật 1 nhóm để chia tải */

/** Trigger-safe: dọn dữ liệu cũ hằng ngày (Log/Queue 3 ngày, Stats 30 ngày) */
function runCleanupTrigger() {
  withScriptLock(function () {
    try {
      pruneOldData();
    } catch (error) {
      writeLog('SETUP', '', 'dọn dữ liệu', 'ERROR', String(error.message).slice(0, 200));
    }
  });
}
