/**
 * TriggerService — quản lý hẹn giờ theo nhóm (queue/stats/link/cleanup/health/report):
 * cài, gỡ, trạng thái, chủ sở hữu từng nhóm, và bộ đếm hạn mức theo tài khoản.
 * Chỉ làm việc với ScriptApp + Properties, không chứa logic job.
 */

/** Cấu hình từng nhóm hẹn giờ — mỗi tài khoản có thể bật 1 nhóm để chia tải */
const TRIGGER_SPECS = {
  queue: { handlers: ['runQueueTrigger'], minutes: 5, label: 'Queue 5 phút' },
  post: { handlers: ['runPostTrigger'], minutes: 1, label: 'Đăng bài 1 phút (1 reel/lượt)' },
  stats: { handlers: ['enqueueStatsBatch'], hours: 2, minute: 5, label: 'Thống kê 2 giờ (:05)' },
  link: { handlers: ['enqueueLinkBatch'], hours: 2, minute: 35, label: 'Gắn link 2 giờ (:35)' },
  cleanup: { handlers: ['runCleanupTrigger'], hour: 3, minute: 0, label: 'Dọn dữ liệu 03:00' },
  health: { handlers: ['runHealthTrigger'], hour: 6, minute: 50, label: 'Kiểm tra 06:50' },
  report: { handlers: ['runDailyReport'], hour: 7, minute: 0, label: 'Báo cáo 07:00' }
};

/** Mở popup quản lý hẹn giờ */
function menuTriggers() {
  const html = HtmlService.createHtmlOutputFromFile('TriggerManager').setWidth(760).setHeight(620);
  SpreadsheetApp.getUi().showModalDialog(html, 'Hẹn giờ');
}

/** Tên người bật: bỏ 'unknown'/rỗng cho dễ đọc */
function cleanOwner(value) {
  const text = String(value || '').trim();

  if (!text || text === 'unknown') return '';

  return text;
}

/** Lịch chạy dạng chữ cho popup */
function scheduleText(spec) {
  if (spec.minutes) return 'Mỗi ' + spec.minutes + ' phút';

  if (spec.hours) {
    const minute = String(spec.minute || 0).padStart(2, '0');

    return 'Mỗi ' + spec.hours + ' giờ (phút :' + minute + ')';
  }

  const hour = String(spec.hour || 0).padStart(2, '0');
  const minute = String(spec.minute || 0).padStart(2, '0');

  return 'Hằng ngày ' + hour + ':' + minute;
}

/** Trạng thái từng nhóm hẹn giờ để popup hiển thị */
function triggerStatus() {
  const installed = {};

  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    const handler = trigger.getHandlerFunction();
    installed[handler] = (installed[handler] || 0) + 1;
  });

  const scopes = Object.keys(TRIGGER_SPECS).map(function (key) {
    const spec = TRIGGER_SPECS[key];
    const count = spec.handlers.reduce(function (sum, handler) { return sum + (installed[handler] || 0); }, 0);

    return {
      key: key,
      label: spec.label,
      schedule: scheduleText(spec),
      on: count > 0,
      count: count,
      owner: cleanOwner(PropertiesService.getScriptProperties().getProperty('TRIGGER_OWNER_' + key))
    };
  });

  const runtime = Math.round(todayRuntimeSeconds() / 60);
  let accounts = runtimeByAccount();

  if (!accounts.length && runtime > 0) {
    accounts = [{
      email: 'chưa xác định (số liệu trước bản cập nhật)',
      seconds: runtime * 60,
      usedMin: runtime,
      leftMin: Math.max(0, 90 - runtime),
      lastAt: ''
    }];
  }

  return {
    scopes: scopes,
    total: ScriptApp.getProjectTriggers().length,
    runtime: runtime,
    window: quotaWindowText(),
    me: userEmail(),
    accounts: accounts
  };
}

/** Bật tất cả nhóm hẹn giờ từ popup */
function enableAllScopes() {
  ['queue', 'post', 'cleanup', 'health', 'report'].forEach(function (scope) { installScope(scope); });

  if (getConfig().ENABLE_ENQUEUE_TRIGGERS) {
    installScope('stats');
    installScope('link');
  }

  setTriggersFlag(true);
  writeLog('SETUP', '', 'bật hẹn giờ', 'OK', 'tất cả nhóm');

  return triggerStatus();
}

/** Tắt toàn bộ hẹn giờ từ popup */
function disableAllScopes() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });

  setTriggersFlag(false);
  writeLog('SETUP', '', 'tắt hẹn giờ', 'OK', 'tất cả nhóm');

  return triggerStatus();
}

/** Bật/tắt 1 nhóm hẹn giờ từ popup */
function toggleScope(scope) {
  const spec = TRIGGER_SPECS[scope];

  if (!spec) throw new Error('Không rõ nhóm hẹn giờ: ' + scope);

  const installed = ScriptApp.getProjectTriggers().filter(function (trigger) {
    return spec.handlers.indexOf(trigger.getHandlerFunction()) >= 0;
  });

  if (installed.length) {
    installed.forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });
    PropertiesService.getScriptProperties().deleteProperty('TRIGGER_' + scope);
    writeLog('SETUP', '', 'tắt hẹn giờ', 'OK', scope);

    return triggerStatus();
  }

  installScope(scope);
  writeLog('SETUP', '', 'bật hẹn giờ', 'OK', scope + ' · ' + spec.label);

  return triggerStatus();
}

/** Xoá toàn bộ bộ đếm thời gian chạy (RUNTIME_*, RUNTIME_LAST_*) — dùng khi muốn đo lại từ đầu */
function resetRuntimeCounters() {
  const props = PropertiesService.getScriptProperties();
  let removed = 0;

  props.getKeys().forEach(function (key) {
    const text = String(key);

    if (text.indexOf('RUNTIME_') !== 0) return;

    props.deleteProperty(text);
    removed++;
  });

  writeLog('SETUP', '', 'đặt lại bộ đếm hạn mức', 'OK', 'xoa=' + removed);

  return triggerStatus();
}

/** Bật 1 nhóm hẹn giờ (thay cho nhóm cũ cùng loại) */
function installScope(scope) {
  const spec = TRIGGER_SPECS[scope];

  if (!spec) throw new Error('Không rõ nhóm hẹn giờ: ' + scope);

  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (spec.handlers.indexOf(trigger.getHandlerFunction()) < 0) return;

    ScriptApp.deleteTrigger(trigger);
  });

  const builder = ScriptApp.newTrigger(spec.handlers[0]).timeBased().inTimezone('Asia/Saigon');

  if (spec.minutes) builder.everyMinutes(spec.minutes);
  else if (spec.hours) builder.everyHours(spec.hours).nearMinute(spec.minute);
  else builder.atHour(spec.hour).nearMinute(spec.minute).everyDays(1);

  builder.create();
  PropertiesService.getScriptProperties().setProperty('TRIGGER_' + scope, '1');
  PropertiesService.getScriptProperties().setProperty('TRIGGER_OWNER_' + scope, userEmail());

  return spec.label;
}

function installScopeWithUi(scope) {
  const label = installScope(scope);

  writeLog('SETUP', '', 'bật hẹn giờ', 'OK', scope + ' · ' + label);
  showResult('Đã bật hẹn giờ', [
    'Nhóm: ' + label,
    'Đang chạy: ' + triggerHandlers().join(' · '),
    'Tài khoản khác muốn chia tải: bật nhóm khác, đừng bật trùng nhóm này.'
  ]);
}

function menuTriggersAll() { installTriggers(); }

function menuTriggerQueue() { installScopeWithUi('queue'); }

function menuTriggerPost() { installScopeWithUi('post'); }

function menuTriggerStats() { installScopeWithUi('stats'); }

function menuTriggerLink() { installScopeWithUi('link'); }

function menuTriggerHealth() { installScopeWithUi('health'); }

function menuTriggerReport() { installScopeWithUi('report'); }

function menuTriggerCleanup() { installScopeWithUi('cleanup'); }

/** Tắt toàn bộ hẹn giờ (dừng tự động chạy) */
function stopTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (trigger) { ScriptApp.deleteTrigger(trigger); });

  writeLog('SETUP', '', 'tắt hẹn giờ', 'OK', 'đã xoá ' + triggers.length + ' trigger');
  setTriggersFlag(false);

  showResult('Đã tắt hẹn giờ', [
    'Đã xoá ' + triggers.length + ' trigger. Không còn job tự chạy.',
    'Mở lại menu Job (hoặc Ctrl+R) để thấy mục "Bật hẹn giờ".'
  ], 'warn');
}

/**
 * Hẹn giờ (tạm thời): chỉ Queue 5 phút + Kiểm tra 06:50.
 * Thống kê / Gắn link đang để bấm tay (menu) cho tới khi Reels + Queue chạy ổn.
 */
function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    ScriptApp.deleteTrigger(trigger);
  });

  const installed = [];
  const scopes = ['queue', 'post', 'cleanup', 'health', 'report'];

  if (getConfig().ENABLE_ENQUEUE_TRIGGERS) scopes.push('stats', 'link');

  scopes.forEach(function (scope) {
    installed.push(installScope(scope));
  });

  writeLog('SETUP', '', 'bật hẹn giờ', 'OK', installed.join(' · '));
  setTriggersFlag(true);

  showResult('Bật tất cả hẹn giờ', [
    'Đã bật: ' + installed.join(' · '),
    'Đang chạy: ' + triggerHandlers().join(' · '),
    'Muốn chia tải: tài khoản khác chỉ bật 1 nhóm trong menu Hẹn giờ.'
  ]);
}
