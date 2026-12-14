/**
 * Config — cấu hình MẶC ĐỊNH nằm trong Git.
 * Giá trị đặc thù từng CTV/máy nằm ở tab `Config` (xem Settings.gs) và được ưu tiên hơn.
 * Bí mật (token/key) KHÔNG nằm đây — lưu ở tab ENV hoặc Script Properties.
 */

const APP_CONFIG = {
  SCHEMA_VERSION: 1,

  // Drive
  ROOT_FOLDER_ID: '1c6xY-D81_wFV_IIURxnDaOkTq648eAaH',

  // Facebook
  FB_API_VERSION: 'v27.0',
  FB_GRAPH: 'https://graph.facebook.com',
  FB_RUPLOAD: 'https://rupload.facebook.com',

  // Chung
  TZ: 'Asia/Saigon',
  DRY_RUN: false,

  // Link Dashboard gửi kèm báo cáo Telegram (ưu tiên link tĩnh GitHub Pages — mở được mọi máy)
  DASHBOARD_URL: '',

  // Link web app Apps Script (dự phòng; mặc định tự lấy từ ScriptApp.getService().getUrl())
  DASHBOARD_APP_URL: '',

  // Nghiệp vụ đã chốt
  THRESHOLD_YELLOW_VIEW: 5000,
  REUP_MIN_SECONDS: 15,
  REUP_HEAD_CUT: 1,
  REUP_TAIL_CUT: 2,
  REUP_MAX_TOTAL_CUT: 3.2,
  REEL_DAILY_LIMIT: 30,
  REEL_FETCH_LIMIT: 5,

  // Ảnh
  IMAGE_API_BASE: 'https://argolink.io/v1',
  IMAGE_MODEL: 'seedream-5.5',
  IMAGE_ASPECT_RATIO: '16:9',
  IMAGE_RESOLUTION: '2k',

  // CMS truyện
  CMS_BASE: 'https://familyechoes.hadu.io.vn',
  CMS_EXPECT_PARTS: 5,
  CMS_RELAY: 'https://cms-relay.phamhuyhoangforjob.workers.dev',
  CMS_RELAY_KEY: 'dmbonhacker',

  // Tự tạo truyện khi Story chưa có link (ảnh → truyện → ghi cột J)
  AUTO_CREATE_STORY: true,

  // Khai báo nội dung AI: gửi is_ai_generated khi đăng reel (Meta yêu cầu tự khai)
  AI_LABEL_REELS: true,

  // Chia lô (né giới hạn 6 phút/lần chạy) — job tự dừng theo ngân sách thời gian
  PAGE_BATCH: 30,
  TIME_BUDGET_SECONDS: 270,
  LINK_BATCH: 20,


  // Bật/tắt việc tự nạp Thống kê + Gắn link vào queue (mỗi 2 giờ)
  ENABLE_ENQUEUE_TRIGGERS: true,

  // Thông tin chung
  TELEGRAM_ENABLED: true
};

let CONFIG_CACHE = null;

/** Bản sao config đã merge với tab `Config`; cache theo từng lần chạy */
function getConfig(force) {
  if (CONFIG_CACHE && !force) return CONFIG_CACHE;

  const config = {};

  Object.keys(APP_CONFIG).forEach(function (key) { config[key] = APP_CONFIG[key]; });

  applyConfigTab(config);

  config.dryRun = config.DRY_RUN === true;
  config.thresholdYellow = Number(config.THRESHOLD_YELLOW_VIEW || 5000);
  config.reelDailyLimit = Number(config.REEL_DAILY_LIMIT || 30);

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
 * Đọc bí mật: tab ENV (key/value) trước, thiếu thì lấy Script Properties.
 * ⚠️ Token trong sheet => KHÔNG share sheet này cho người ngoài.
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

  const prop = PropertiesService.getScriptProperties().getProperty(key);

  return prop ? String(prop).trim() : '';
}

function setToken(key, value) {
  const rows = readObjects(ENV_TAB);
  const found = rows.filter(function (row) { return String(row.key).trim() === key; })[0];

  if (found) {
    updateCell(ENV_TAB, found.__row, 'value', String(value || '').trim());
    return;
  }

  appendObject(ENV_TAB, { key: key, value: String(value || '').trim(), note: '' });
}
