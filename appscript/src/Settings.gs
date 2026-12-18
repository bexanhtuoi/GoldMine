/**
 * Settings — tab `Config` (KEY / VALUE / NOTE): cấu hình riêng cho từng CTV/máy.
 * Giá trị mặc định nằm trong Config.gs; sửa tab này, không sửa code.
 */

const CONFIG_NOTES = {
  ROOT_FOLDER_ID: 'Folder Drive gốc của tài khoản chạy tool (chứa image/video/report)',
  TZ: 'Múi giờ dùng khi ghi giờ vào sheet',
  THRESHOLD_YELLOW_VIEW: 'Ngưỡng reel vàng (view phải LỚN HƠN số này)',
  IMAGE_MODEL: 'Model tạo ảnh ArgoLink',
  IMAGE_ASPECT_RATIO: 'Tỷ lệ ảnh bìa',
  IMAGE_RESOLUTION: 'Độ phân giải ảnh bìa',
  CMS_BASE: 'Tên miền CMS truyện',
  CMS_EXPECT_PARTS: 'Số phần bắt buộc của 1 truyện',
  CMS_RELAY: 'URL Cloudflare Worker relay (để trống = gọi thẳng CMS)',
  CMS_RELAY_KEY: 'Khoá X-Relay-Key của Worker',
  STORY_BATCH_PER_RUN: 'Số truyện tối đa mỗi lượt trigger 5 phút',
  TIME_BUDGET_SECONDS: 'Dừng lượt chạy sau bao nhiêu giây',
  CLEANUP_KEEP_DAYS_QUEUE: 'Dọn Queue: giữ các dòng trong bao nhiêu ngày (PENDING/RUNNING luôn giữ)',
  CLEANUP_KEEP_DAYS_STATS: 'Dọn Stats: giữ các dòng đo trong bao nhiêu ngày (mặc định 5)',
  DASHBOARD_URL: 'Link Dashboard tĩnh gửi kèm báo cáo 07:00',
  TELEGRAM_ENABLED: 'true = gửi thông báo Telegram'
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
