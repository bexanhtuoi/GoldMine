/**
 * Config — cấu hình MẶC ĐỊNH nằm trong Git.
 * Giá trị riêng từng CTV/máy nằm ở tab `Config` (xem Settings.gs) và được ưu tiên hơn.
 * Bí mật (token/key) nằm ở tab ENV; nếu trống thì lấy tiếp từ Script Properties.
 */

const APP_CONFIG = {
  TZ: 'Asia/Saigon',

  // Drive
  ROOT_FOLDER_ID: '1c6xY-D81_wFV_IIURxnDaOkTq648eAaH',

  // Ảnh bìa (ArgoLink)
  IMAGE_API_BASE: 'https://argolink.io/v1',
  IMAGE_MODEL: 'seedream-5.5',
  IMAGE_ASPECT_RATIO: '16:9',
  IMAGE_RESOLUTION: '1k',

  // CMS truyện (OnePublish qua relay Cloudflare)
  CMS_BASE: 'https://familyechoes.hadu.io.vn',
  CMS_EXPECT_PARTS: 5,
  CMS_RELAY: 'https://cms-relay.phamhuyhoangforjob.workers.dev',
  CMS_RELAY_KEY: 'dmbonhacker',

  // Ngưỡng reel vàng
  THRESHOLD_YELLOW_VIEW: 5000,

  // Queue: mỗi lượt trigger 5 phút tối đa mấy truyện + dừng sau bao nhiêu giây
  STORY_BATCH_PER_RUN: 2,
  TIME_BUDGET_SECONDS: 240,

  // Dọn dữ liệu cũ (JobCleanup): số ngày giữ lại mỗi tab, dòng cũ hơn thì xoá
  CLEANUP_KEEP_DAYS_QUEUE: 3,
  CLEANUP_KEEP_DAYS_STATS: 5,

  // Dashboard tĩnh (GitHub Pages) — gửi kèm báo cáo Telegram 07:00
  DASHBOARD_URL: 'https://bexanhtuoi.github.io/GoldMine/dashboard.html',

  TELEGRAM_ENABLED: true
};

let CONFIG_CACHE = null;

/** Bản sao config đã merge với tab `Config`; cache theo từng lần chạy */
function getConfig(force) {
  if (CONFIG_CACHE && !force) return CONFIG_CACHE;

  const config = Object.assign({}, APP_CONFIG);

  applyConfigTab(config);

  config.thresholdYellow = Number(config.THRESHOLD_YELLOW_VIEW || 5000);

  CONFIG_CACHE = config;

  return config;
}

/** Xoá cache config (dùng sau khi sửa tab Config) */
function reloadConfig() {
  CONFIG_CACHE = null;

  return getConfig(true);
}

const ENV_TAB = 'ENV';

/**
 * Đọc bí mật: tab ENV trước, thiếu thì lấy từ Script Properties.
 * ⚠️ Token nằm trong sheet => KHÔNG share sheet này cho người ngoài.
 */
function getToken(key) {
  try {
    const rows = readObjects(ENV_TAB);
    const found = rows.filter(function (row) { return String(row.key).trim() === key; })[0];

    if (found) {
      const value = String(found.value === undefined || found.value === null ? '' : found.value).trim();

      if (value) return value;
    }
  } catch (error) {
    // ENV chưa có ở lần chạy đầu
  }

  try {
    return String(PropertiesService.getScriptProperties().getProperty(key) || '').trim();
  } catch (error) {
    return '';
  }
}

function setToken(key, value) {
  const rows = readObjects(ENV_TAB);
  const found = rows.filter(function (row) { return String(row.key).trim() === key; })[0];

  if (found) {
    updateCell(ENV_TAB, found.__row, 'value', String(value || '').trim());
    return;
  }

  appendObject(ENV_TAB, { KEY: key, VALUE: String(value || '').trim() });
}
