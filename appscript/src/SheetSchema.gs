/**
 * SheetSchema — khai báo "hình dạng" của Sheet.
 * 5 tab dữ liệu: Page, Story, Reel, Stats, Queue.
 * 2 tab cấu hình: ENV (bí mật: token ảnh/Telegram/CMS), Config (cấu hình ảnh/truyện/threshold…).
 *
 * v3 (15/12/2026): bỏ API Facebook → bỏ Via, Log; Via chỉ còn cột VIA_NAME trên Page.
 * Reel.VIEW / Reel.LAST_STATIS_AT là CÔNG THỨC lấy từ Stats (xem README).
 */

const TAB_HEADERS = {
  ENV: ['KEY', 'VALUE'],
  Config: ['KEY', 'VALUE', 'NOTE'],
  Page: ['ID', 'STORY_ID', 'NAME', 'PAGE_ID', 'FOLLOW', 'LINK', 'STATUS', 'VIA_NAME', 'BUSSINESS_NAME', 'POSTED_AT'],
  Story: ['ID', 'STORY_SOURCE', 'STORY_SAMPLE', 'STORY_VERIFIED', 'FULL_STORY_LINK', 'CAPTION_FACEBOOK', 'VIDEO_PROMPT_20S', 'VIDEO_PROMPT_30S', 'IMAGE_PROMPT', 'LINK', 'COMMENT'],
  Reel: ['ID', 'PAGE_ID', 'LINK', 'VIEW', 'LINKED', 'POSTED_AT', 'LAST_STATIS_AT', 'STATUS'],
  Stats: ['ID', 'PAGE_ID', 'REEL_ID', 'VIEW', 'LIKE', 'COMMENT', 'SHARE', 'STATIS_AT'],
  Queue: ['ID', 'JOB', 'PAGE_ID', 'REF_ID', 'STATUS', 'ATTEMPTS', 'REQUESTED_AT', 'STARTED_AT', 'FINISHED_AT', 'ERROR']
};

const TAB_ROWS = { Reel: 10000, Stats: 10000, Queue: 10000 };
const DEFAULT_ROWS = 1000;

const TAB_VALIDATION = {
  Page: { STATUS: ['ACTIVE', 'PAUSED', 'STOPPED'] },
  Story: { STORY_VERIFIED: 'CHECKBOX' },
  Reel: { LINKED: 'CHECKBOX' },
  Queue: { JOB: ['STORY', 'LINK', 'MEASURE'], STATUS: ['PENDING', 'RUNNING', 'DONE', 'ERROR'] }
};

const TAB_COLORS = {
  Page: { STATUS: { ACTIVE: '#D9EAD3', PAUSED: '#FFF2CC', STOPPED: '#F4CCCC' } },
  Reel: { STATUS: { '🟡': '#FFF2CC', '✅': '#D9EAD3' } },
  Queue: { STATUS: { PENDING: '#FFF2CC', RUNNING: '#CFE2F3', DONE: '#D9EAD3', ERROR: '#F4CCCC' }, JOB: { STORY: '#CFE2F3', LINK: '#EAD1DC', MEASURE: '#EAD1DC' } }
};

const COLUMN_WIDTHS = {
  ID: 60, NAME: 180, PAGE_ID: 170, FOLLOW: 80, LINK: 240, STATUS: 100, VIA_NAME: 140, BUSSINESS_NAME: 170,
  STORY_SOURCE: 240, STORY_SAMPLE: 320, STORY_VERIFIED: 110, FULL_STORY_LINK: 240,
  CAPTION_FACEBOOK: 320, VIDEO_PROMPT_20S: 300, VIDEO_PROMPT_30S: 300, IMAGE_PROMPT: 300, COMMENT: 300,
  VIEW: 80, LINKED: 80, LAST_STATIS_AT: 150, REEL_ID: 170, LIKE: 70, SHARE: 70, STATIS_AT: 150,
  JOB: 110, REF_ID: 190, ATTEMPTS: 90, REQUESTED_AT: 150, STARTED_AT: 150, FINISHED_AT: 150, ERROR: 320, POSTED_AT: 150,
  KEY: 200, VALUE: 380, NOTE: 320
};

const HEADER_BACKGROUND = '#1F4E79';
const LAYOUT_VERSION = 8;

// Định dạng số cho từng cột: '@' = text (id dài), '0' = số nguyên
const NUM_FORMATS = {
  Page: { ID: '0', STORY_ID: '0', PAGE_ID: '@', FOLLOW: '0', POSTED_AT: '@' },
  Story: { ID: '0' },
  Reel: { ID: '0', PAGE_ID: '@', VIEW: '0' },
  Stats: { ID: '0', PAGE_ID: '@', REEL_ID: '@', VIEW: '0', LIKE: '0', COMMENT: '0', SHARE: '0' },
  Queue: { ID: '0', PAGE_ID: '@', REF_ID: '@', ATTEMPTS: '0' }
};

/** Các cột phải lưu dạng TEXT trong 1 tab (dùng để ép định dạng trước khi ghi) */
function textColumns(name) {
  const formats = NUM_FORMATS[name] || {};

  return Object.keys(formats).filter(function (column) { return formats[column] === '@'; });
}

const ROW_HEIGHTS = { Story: 50 };
const DEFAULT_ROW_HEIGHT = 24;

const CLIP_COLUMNS = {
  Story: ['STORY_SOURCE', 'STORY_SAMPLE', 'FULL_STORY_LINK', 'CAPTION_FACEBOOK', 'VIDEO_PROMPT_20S', 'VIDEO_PROMPT_30S', 'IMAGE_PROMPT', 'LINK', 'COMMENT'],
  Queue: ['ERROR']
};

const BANDING_TABS = { ENV: true, Config: true, Page: true, Story: true, Reel: true, Stats: true, Queue: true };
