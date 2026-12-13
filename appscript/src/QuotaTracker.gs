/**
 * QuotaTracker — đo thời gian thực thi theo từng tài khoản (để chia 90 phút/ngày).
 * Ghi vào Script Properties, reset theo ngày hạn mức của Google (00:00 giờ PT).
 */

function userEmail() {
  try {
    const active = Session.getActiveUser().getEmail();

    if (active) return active;
  } catch (error) {
    // trigger chạy nền có thể không có active user
  }

  try {
    const owner = Session.getEffectiveUser().getEmail();

    if (owner) return owner;
  } catch (error) {
    // chưa cấp quyền userinfo.email
  }

  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty('OWNER_EMAIL');

  if (saved) return saved;

  return 'chủ sheet';
}

/** Lưu email chủ sheet 1 lần (gọi lúc khởi tạo/cập nhật) để bộ đếm không bị "unknown" */
function rememberOwnerEmail() {
  const email = userEmail();

  if (email && email !== 'chủ sheet') {
    PropertiesService.getScriptProperties().setProperty('OWNER_EMAIL', email);
  }

  return email;
}

/** Khoá tài khoản: email nếu có; nếu Google không trả email thì dùng ID riêng (UserProperties) */
function accountKey() {
  const email = userEmail();

  if (email && email !== 'chủ sheet') return email;

  const userProps = PropertiesService.getUserProperties();
  let id = userProps.getProperty('ACCOUNT_ID');

  if (!id) {
    id = 'u' + Math.random().toString(36).slice(2, 8);
    userProps.setProperty('ACCOUNT_ID', id);
  }

  return id;
}

/** Tên hiển thị của 1 tài khoản (email, hoặc tên do người đó tự đặt) */
function accountLabel(key) {
  if (!key) return '?';
  if (String(key).indexOf('@') > 0) return String(key);

  const saved = PropertiesService.getScriptProperties().getProperty('ACCOUNT_LABEL_' + key);

  return saved || ('tài khoản ' + key);
}

/** Đặt tên cho tài khoản đang chạy — dùng khi Google không trả email (người được share sheet) */
function setAccountLabel(name) {
  const text = String(name || '').trim();

  if (!text) throw new Error('Tên không được để trống');

  const key = accountKey();

  PropertiesService.getScriptProperties().setProperty('ACCOUNT_LABEL_' + key, text);

  return { key: key, label: text };
}

/** Cộng thêm số giây vừa chạy vào bộ đếm: tổng + theo tài khoản */
function addRuntime(seconds) {
  if (!seconds || seconds <= 0) return;

  const props = PropertiesService.getScriptProperties();
  const key = runtimeKey();
  const account = accountKey();
  const userKey = key + '_' + account;

  props.setProperty(key, String(Number(props.getProperty(key) || 0) + seconds));
  props.setProperty(userKey, String(Number(props.getProperty(userKey) || 0) + seconds));
  props.setProperty('RUNTIME_LAST_' + account, nowText());
}

/** Thời gian đã dùng hôm nay theo từng tài khoản: [{ email, key, seconds, usedMin, leftMin }] */
function runtimeByAccount() {
  const props = PropertiesService.getScriptProperties();
  const prefix = runtimeKey() + '_';
  const out = [];

  props.getKeys().forEach(function (key) {
    if (String(key).indexOf(prefix) !== 0) return;

    const account = String(key).slice(prefix.length);
    const seconds = Number(props.getProperty(key) || 0);

    out.push({
      email: accountLabel(account),
      key: account,
      seconds: seconds,
      usedMin: Math.round(seconds / 60),
      leftMin: Math.max(0, 90 - Math.round(seconds / 60)),
      lastAt: String(props.getProperty('RUNTIME_LAST_' + account) || '')
    });
  });

  return out.sort(function (a, b) { return b.seconds - a.seconds; });
}

function runtimeKey() {
  // Hạn mức Apps Script reset lúc 00:00 giờ Thái Bình Dương (PT), không phải giờ VN
  return 'RUNTIME_' + Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
}

/** Mốc 00:00 PT hôm nay (thời điểm hạn mức được reset), trả về Date */
function quotaDayStart() {
  const ptDate = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
  const offsets = ['-08:00', '-07:00'];

  for (let index = 0; index < offsets.length; index++) {
    const candidate = new Date(ptDate + 'T00:00:00' + offsets[index]);

    if (Utilities.formatDate(candidate, 'America/Los_Angeles', 'HH:mm') === '00:00') return candidate;
  }

  return new Date(ptDate + 'T00:00:00-08:00');
}

/** Khung giờ hạn mức quy ra giờ VN: "15:00 09/12 → 15:00 10/12" */
function quotaWindowText() {
  const tz = getConfig().TZ || 'Asia/Saigon';
  const start = quotaDayStart();
  const end = new Date(start.getTime() + 86400000);

  return Utilities.formatDate(start, tz, 'HH:mm dd/MM') + ' → ' + Utilities.formatDate(end, tz, 'HH:mm dd/MM');
}

/** Số giây đã dùng trong ngày (theo giờ VN) */
function todayRuntimeSeconds() {
  return Number(PropertiesService.getScriptProperties().getProperty(runtimeKey()) || 0);
}
