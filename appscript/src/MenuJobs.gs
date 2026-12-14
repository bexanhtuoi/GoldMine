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

/** Đăng bài: mở popup chọn page + giãn cách */
function menuPostQueue() {
  const html = HtmlService.createHtmlOutputFromFile('PostPicker').setWidth(880).setHeight(680);

  SpreadsheetApp.getUi().showModalDialog(html, 'Đăng reel lên page');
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

/** Mở Dashboard — link chính (tĩnh, mở mọi máy) + link web app Apps Script dự phòng */
function menuDashboard() {
  const url = dashboardUrl();
  const appUrl = dashboardAppUrl();

  if (!url && !appUrl) {
    showResult('Dashboard', [
      'Chưa có link Dashboard.',
      'Chạy "Cập nhật" để seed key Config, hoặc triển khai web app:',
      'Apps Script → Triển khai → Ứng dụng web (Thực thi: Tôi · Truy cập: Bất kỳ ai).'
    ], 'warn');
    return;
  }

  const secondary = appUrl && appUrl !== url
    ? '<p class="sub">Link Apps Script (dự phòng — nếu báo lỗi "unable to open the file" thì mở bằng tab ẩn danh):</p>' +
      '<a class="link small-link" id="app" href="' + escapeHtml(appUrl) + '" target="_blank" rel="noopener">' + escapeHtml(appUrl) + '</a>'
    : '';

  const html = HtmlService.createHtmlOutput(
    '<style>' +
      'body{margin:0;padding:20px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#1c1b17;background:#fff}' +
      'h2{margin:0 0 6px;font-size:15px;font-weight:600}' +
      'p{margin:0 0 10px;font-size:12.5px;color:#6b675d}' +
      'p.sub{margin:14px 0 6px;font-size:11.5px}' +
      '.link{display:block;padding:10px 12px;border:1px solid #e2dfd8;border-radius:8px;font-size:12px;color:#1d4e76;word-break:break-all;text-decoration:none;background:#faf9f5}' +
      '.link.small-link{font-size:11px;padding:8px 10px}' +
      '.row{display:flex;gap:8px;margin-top:12px}' +
      'button{flex:1;height:34px;border-radius:8px;border:1px solid #cfcbc1;background:#fff;font-size:12.5px;cursor:pointer;color:#1c1b17}' +
      'button.primary{background:#1d4e76;border-color:#1d4e76;color:#fff}' +
      'button:active{transform:scale(.98)}' +
    '</style>' +
    '<h2>Bảng điều khiển</h2>' +
    '<p>Link này được gửi kèm cuối báo cáo Telegram 07:00 mỗi ngày.</p>' +
    '<a class="link" id="u" href="' + escapeHtml(url || appUrl) + '" target="_blank" rel="noopener">' + escapeHtml(url || appUrl) + '</a>' +
    '<div class="row"><button class="primary" id="openBtn">Mở Dashboard</button><button id="copyBtn">Copy link</button></div>' +
    secondary +
    '<script>' +
      'var u = document.getElementById("u").href;' +
      'document.getElementById("openBtn").addEventListener("click", function () { window.open(u, "_blank"); });' +
      'document.getElementById("copyBtn").addEventListener("click", function () {' +
        'var btn = this;' +
        'var done = function () { btn.textContent = "Đã copy"; setTimeout(function () { btn.textContent = "Copy link"; }, 1500); };' +
        'if (navigator.clipboard && navigator.clipboard.writeText) {' +
          'navigator.clipboard.writeText(u).then(done, function () { fallbackCopy(u, done); });' +
        '} else { fallbackCopy(u, done); }' +
      '});' +
      'function fallbackCopy(text, done) {' +
        'var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();' +
        'try { document.execCommand("copy"); done(); } catch (e) {} t.remove();' +
      '}' +
    '</script>'
  ).setWidth(560).setHeight(appUrl && appUrl !== url ? 320 : 240);

  SpreadsheetApp.getUi().showModalDialog(html, 'Dashboard');
}
