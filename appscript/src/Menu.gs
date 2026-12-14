/**
 * Menu — điểm vào duy nhất: dựng menu "Job", lock chống chạy song song,
 * cờ bật/tắt hẹn giờ. Không chứa logic nghiệp vụ (xem MenuJobs / TriggerService).
 */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu('Job');
  const ready = isInitialized();

  // Chưa đủ 9 tab -> hiện Khởi tạo; đủ rồi thì chỉ còn Cập nhật ở cuối menu
  if (!ready) menu.addItem('Khởi tạo Sheet', 'menuSetup');

  menu
    .addItem('Thêm Page', 'menuAddPage')
    .addItem('Thêm Reels', 'menuAddReel')
    .addItem('Thống kê', 'menuStats')
    .addItem('Gắn link', 'menuAttachLink')
    .addItem('Reup', 'menuReup')
    .addItem('Đăng bài', 'menuPostQueue')
    .addItem('Chạy Queue', 'menuRunQueue')
    .addSeparator()
    .addItem('Kiểm tra', 'menuHealth')
    .addItem('Mở Dashboard', 'menuDashboard');

  menu.addItem('Hẹn giờ', 'menuTriggers');


  if (ready) menu.addItem('Cập nhật', 'menuUpdate');

  menu.addToUi();
}

/** Đủ 9 tab chưa (dùng để đổi menu Khởi tạo -> Cập nhật) */
function isInitialized() {
  const names = ss().getSheets().map(function (sheet) { return sheet.getName(); });

  return Object.keys(TAB_HEADERS).every(function (name) {
    return names.indexOf(name) >= 0;
  });
}

/** Có trigger nào đang chạy không (đổi nhãn Bật/Tắt hẹn giờ) */
function triggersOn() {
  const flag = PropertiesService.getScriptProperties().getProperty('TRIGGERS_ON');

  if (flag === '1') return true;
  if (flag === '0') return false;

  try {
    return ScriptApp.getProjectTriggers().length > 0;
  } catch (error) {
    return false;
  }
}

function setTriggersFlag(on) {
  PropertiesService.getScriptProperties().setProperty('TRIGGERS_ON', on ? '1' : '0');
}

function toggleTriggers() {
  if (triggersOn()) stopTriggers();
  else installTriggers();
}

function runWithLock(name, fn) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    showResult('Đang bận', ['Có job khác đang chạy, thử lại sau.'], 'warn');
    return null;
  }

  try {
    ensureAllTabs();

    // nhớ email chủ sheet để bộ đếm hạn mức không hiện "unknown"
    rememberOwnerEmail();

    // nhớ id bảng tính để web app Dashboard mở được khi không có sheet active
    rememberBoundSheetId();

    const config = getConfig();
    const ctx = { config: config, dryRun: config.dryRun };
    const started = Date.now();

    const result = fn(ctx);

    addRuntime((Date.now() - started) / 1000);
    flushLogs();
    writeLog(name, '', 'chạy job', 'OK', JSON.stringify(result).slice(0, 240) + ' · ' + Math.round((Date.now() - started) / 1000) + 's');
    return result;
  } catch (error) {
    addRuntime((Date.now() - started) / 1000);
    writeLog(name, '', 'chạy job', 'ERROR', String(error.message).slice(0, 240));
    flushLogs();
    telegram('<b>' + name + ' LỖI</b>\n' + String(error.message).slice(0, 300));
    showResult(name + ' — lỗi', [String(error.message)], 'error');
    return null;
  } finally {
    lock.releaseLock();
  }
}

function triggerHandlers() {
  return ScriptApp.getProjectTriggers().map(function (trigger) {
    return trigger.getHandlerFunction();
  });
}
