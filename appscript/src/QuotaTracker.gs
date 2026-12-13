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

/** Cộng thêm số giây vừa chạy vào bộ đếm: tổng + theo tài khoản */
function addRuntime(seconds) {
  if (!seconds || seconds <= 0) return;

  const props = PropertiesService.getScriptProperties();
  const key = runtimeKey();
  const email = userEmail();
  const userKey = key + '_' + email;

  props.setProperty(key, String(Number(props.getProperty(key) || 0) + seconds));
  props.setProperty(userKey, String(Number(props.getProperty(userKey) || 0) + seconds));
  props.setProperty('RUNTIME_LAST_' + email, nowText());
}

/** Thời gian đã dùng hôm nay theo từng tài khoản: [{ email, seconds, usedMin, leftMin }] */
function runtimeByAccount() {
  const props = PropertiesService.getScriptProperties();
  const prefix = runtimeKey() + '_';
  const out = [];

  props.getKeys().forEach(function (key) {
    if (String(key).indexOf(prefix) !== 0) return;

    const email = String(key).slice(prefix.length);
    const seconds = Number(props.getProperty(key) || 0);

    out.push({
      email: email,
      seconds: seconds,
      usedMin: Math.round(seconds / 60),
      leftMin: Math.max(0, 90 - Math.round(seconds / 60)),
      lastAt: String(props.getProperty('RUNTIME_LAST_' + email) || '')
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
