/**
 * Menu — điểm vào duy nhất: menu "Job", lock chống chạy song song, cờ bật/tắt hẹn giờ.
 * v3: chỉ còn những việc không dùng API Facebook (STORY = ảnh + truyện CMS; LINK/MEASURE do agent làm UI).
 */

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const menu = ui.createMenu('Job');
  const ready = isInitialized();

  if (!ready) menu.addItem('Khởi tạo Sheet', 'menuSetup');

  menu
    .addItem('Tạo truyện cho Story thiếu link', 'menuEnqueueStories')
    .addItem('Chạy Queue', 'menuRunQueue')
    .addSeparator()
    .addItem('Kiểm tra doc Story', 'menuCheckStoryDocs')
    .addItem('Hẹn giờ', 'menuTriggers');

  if (ready) menu.addItem('Cập nhật', 'menuUpdate');

  menu.addToUi();
}

/** Đủ 5 tab chưa (để đổi menu Khởi tạo -> Cập nhật) */
function isInitialized() {
  const names = ss().getSheets().map(function (sheet) { return sheet.getName(); });

  return Object.keys(TAB_HEADERS).every(function (name) {
    return names.indexOf(name) >= 0;
  });
}

/** Có trigger nào đang chạy không */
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
  else menuTriggersAll();
}

function runWithLock(name, fn) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    showResult('Đang bận', ['Có job khác đang chạy, thử lại sau.'], 'warn');
    return null;
  }

  const started = Date.now();

  try {
    ensureAllTabs();

    // nhớ email chủ sheet để bộ đếm hạn mức không hiện "unknown"
    rememberOwnerEmail();

    // nhớ id bảng tính để web app Dashboard mở được khi không có sheet active
    rememberBoundSheetId();

    const config = getConfig();
    const ctx = { config: config };

    return fn(ctx);
  } catch (error) {
    addRuntime((Date.now() - started) / 1000);
    telegram('<b>' + name + ' lỗi</b>\n' + escapeHtml(String(error.message).slice(0, 300)));
    showResult(name + ' — lỗi', [String(error.message)], 'error');
    return null;
  } finally {
    addRuntime((Date.now() - started) / 1000);
    lock.releaseLock();
  }
}

function triggerHandlers() {
  return ScriptApp.getProjectTriggers().map(function (trigger) {
    return trigger.getHandlerFunction();
  });
}
