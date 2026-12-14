/**
 * Settings — tab `Config` (KEY / VALUE / NOTE): cấu hình RIÊNG cho từng CTV/máy.
 * Code trong Git chỉ chứa giá trị mặc định; CTV sửa tab này, không sửa code.
 */

const CONFIG_NOTES = {
  ROOT_FOLDER_ID: 'Folder Drive gốc của tài khoản chạy tool (chứa image/video/report)',
  FB_API_VERSION: 'Phiên bản Graph API',
  TZ: 'Múi giờ dùng khi ghi giờ vào sheet',
  DRY_RUN: 'true = chỉ mô phỏng, không ghi thật',
  THRESHOLD_YELLOW_VIEW: 'Ngưỡng reel vàng (view phải LỚN HƠN số này)',
  REEL_FETCH_LIMIT: 'Số reel mới nhất lấy mỗi page khi Thêm reel/Thống kê',
  REEL_DAILY_LIMIT: 'Trần đăng reel mỗi 24h / page',
  IMAGE_MODEL: 'Model tạo ảnh ArgoLink',
  IMAGE_ASPECT_RATIO: 'Tỷ lệ ảnh bìa',
  IMAGE_RESOLUTION: 'Độ phân giải ảnh bìa',
  CMS_BASE: 'Tên miền CMS truyện',
  CMS_EXPECT_PARTS: 'Số phần bắt buộc của 1 truyện',
  CMS_RELAY: 'URL Cloudflare Worker relay (để trống = gọi thẳng CMS)',
  CMS_RELAY_KEY: 'Khoá X-Relay-Key của Worker',
  AUTO_CREATE_STORY: 'true = tự tạo ảnh + truyện khi Story chưa có link',
  AI_LABEL_REELS: 'true = gửi is_ai_generated khi đăng reel (khai báo nội dung AI)',
  PAGE_BATCH: 'Số việc tối đa mỗi lượt trigger',
  TIME_BUDGET_SECONDS: 'Dừng lượt chạy sau bao nhiêu giây',
  LINK_BATCH: 'Số comment tối đa mỗi lượt',
  ENABLE_ENQUEUE_TRIGGERS: 'true = tự nạp Thống kê/Gắn link mỗi 2 giờ',
  TELEGRAM_ENABLED: 'true = gửi thông báo Telegram',
  DASHBOARD_URL: 'Link Dashboard gửi kèm báo cáo 07:00 (bản tĩnh GitHub Pages)',
  DASHBOARD_APP_URL: 'Link web app Apps Script (dự phòng)'
};

let CONFIG_READING = false;

/** Áp giá trị từ tab Config lên config mặc định */
function applyConfigTab(config) {
  if (CONFIG_READING) return;

  CONFIG_READING = true;

  try {
    readObjects('Config').forEach(function (row) {
      const key = String(row.key || '').trim().toUpperCase();

      if (!key || !Object.prototype.hasOwnProperty.call(config, key)) return;

      const raw = String(row.value === undefined || row.value === null ? '' : row.value).trim();

      if (!raw) return;

      config[key] = coerceConfig(config[key], raw);
    });
  } catch (error) {
    // tab Config chưa tồn tại ở lần chạy đầu
  } finally {
    CONFIG_READING = false;
  }
}

/** Ép kiểu theo kiểu của giá trị mặc định (số / boolean / chuỗi) */
function coerceConfig(current, raw) {
  if (typeof current === 'boolean') {
    return ['true', '1', 'yes', 'có', 'co'].indexOf(raw.toLowerCase()) >= 0;
  }

  if (typeof current === 'number') {
    // "5.000" (dấu chấm ngăn nghìn) phải hiểu là 5000, không phải 5
    if (/^\d{1,3}(\.\d{3})+$/.test(raw)) return Number(raw.replace(/\./g, ''));

    const direct = Number(raw);

    if (!isNaN(direct)) return direct;

    const cleaned = Number(raw.replace(/\./g, '').replace(',', '.'));

    return isNaN(cleaned) ? current : cleaned;
  }

  return raw;
}

/** Thêm các key còn thiếu vào tab Config (giá trị = mặc định trong code) */
function seedConfigTab() {
  const existing = {};

  readObjects('Config').forEach(function (row) {
    existing[String(row.key || '').trim().toUpperCase()] = true;
  });

  const rows = [];

  Object.keys(APP_CONFIG).forEach(function (key) {
    if (existing[key]) return;

    rows.push([key, String(APP_CONFIG[key]), CONFIG_NOTES[key] || '']);
  });

  if (rows.length) writeBlock('Config', sheetByName('Config').getLastRow() + 1, rows);

  return rows.length;
}

/** Ghi 1 giá trị config từ code/tool */
function setConfigValue(key, value) {
  const wanted = String(key || '').trim().toUpperCase();
  const found = readObjects('Config').filter(function (row) {
    return String(row.key || '').trim().toUpperCase() === wanted;
  })[0];

  if (found) {
    updateCell('Config', found.__row, 'VALUE', value);
  } else {
    appendObject('Config', { KEY: wanted, VALUE: value, NOTE: CONFIG_NOTES[wanted] || '' });
  }

  reloadConfig();
}
