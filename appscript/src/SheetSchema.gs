/**
 * SheetSchema — toàn bộ "hình dạng" của Sheet: tab, header, số dòng, định dạng,
 * validation, màu, độ rộng cột, chiều cao dòng. Chỉ khai báo dữ liệu, không logic.
 */

/**
 * Lớp Sheet: header + style + dropdown/checkbox + màu + kẻ bảng.
 * ID luôn là số thứ tự (1,2,3…). Page.PAGE_ID là id Facebook.
 */

const TAB_HEADERS = {
  ENV: ['KEY', 'VALUE'],
  Config: ['KEY', 'VALUE', 'NOTE'],
  Via: ['ID', 'NAME', 'TOKEN', 'PROXY', 'TYPE', 'STATUS', 'PAGES_COUNT'],
  Page: ['ID', 'STORY_ID', 'NAME', 'PAGE_ID', 'FOLLOW', 'LINK', 'STATUS', 'VIA_NAME', 'BUSSINESS_NAME', 'POSTED_AT'],
  Story: ['ID', 'STORY_SOURCE', 'STORY_SAMPLE', 'STORY_VERIFIED', 'FULL_STORY_LINK', 'CAPTION_FACEBOOK', 'VIDEO_PROMPT_20S', 'VIDEO_PROMPT_30S', 'IMAGE_PROMPT', 'LINK', 'COMMENT'],
  Reel: ['ID', 'PAGE_ID', 'LINK', 'VIEW', 'LINKED', 'POSTED_AT', 'LAST_STATIS_AT', 'STATUS'],
  Stats: ['ID', 'PAGE_ID', 'REEL_ID', 'VIEW', 'LIKE', 'COMMENT', 'SHARE', 'STATIS_AT'],
  Queue: ['ID', 'JOB', 'PAGE_ID', 'REF_ID', 'STATUS', 'ATTEMPTS', 'REQUESTED_AT', 'STARTED_AT', 'FINISHED_AT', 'ERROR'],
  Log: ['TIMESTAMPS', 'STATUS', 'JOB', 'STEP']
};

const TAB_ROWS = { Reel: 10000, Stats: 10000, Queue: 10000, Log: 10000 };
const DEFAULT_ROWS = 1000;
const TAB_VALIDATION = {
  Via: { TYPE: ['MAIN', 'CLONE'], STATUS: ['ACTIVE', 'PAUSED', 'STOPPED'] },
  Page: { STATUS: ['ACTIVE', 'PAUSED', 'STOPPED'] },
  Story: { STORY_VERIFIED: 'CHECKBOX' },
  Reel: { LINKED: 'CHECKBOX' },
  Queue: { JOB: ['ADD_REEL', 'STATS', 'LINK', 'REUP', 'POST'], STATUS: ['PENDING', 'RUNNING', 'DONE', 'ERROR'] },
  Log: { STATUS: ['OK', 'ERROR'], JOB: ['SETUP', 'HEALTH', 'STATS', 'LINK', 'REUP', 'POST', 'SEED'] }
};

const TAB_COLORS = {
  Via: { TYPE: { MAIN: '#CFE2F3', CLONE: '#EAD1DC' }, STATUS: { ACTIVE: '#D9EAD3', PAUSED: '#FFF2CC', STOPPED: '#F4CCCC' } },
  Page: { STATUS: { ACTIVE: '#D9EAD3', PAUSED: '#FFF2CC', STOPPED: '#F4CCCC' } },
  Reel: { STATUS: { '🟡': '#FFF2CC', '✅': '#D9EAD3' } },
  Queue: { STATUS: { PENDING: '#FFF2CC', RUNNING: '#CFE2F3', DONE: '#D9EAD3', ERROR: '#F4CCCC' }, JOB: { ADD_REEL: '#CFE2F3', STATS: '#CFE2F3', LINK: '#EAD1DC', REUP: '#EAD1DC', POST: '#EAD1DC' } },
  Log: { STATUS: { OK: '#D9EAD3', ERROR: '#F4CCCC' } }
};

const COLUMN_WIDTHS = {
  ID: 60, NAME: 180, PAGE_ID: 170, FOLLOW: 80, LINK: 240, STATUS: 100, VIA_NAME: 140, BUSSINESS_NAME: 170,
  TOKEN: 240, PROXY: 200, TYPE: 90, PAGES_COUNT: 110,
  STORY_SOURCE: 240, STORY_SAMPLE: 320, STORY_VERIFIED: 110, FULL_STORY_ID: 100, FULL_STORY_LINK: 240,
  CAPTION_FACEBOOK: 320, VIDEO_PROMPT_20S: 300, VIDEO_PROMPT_30S: 300, IMAGE_PROMPT: 300, COMMENT: 300,
  VIEW: 80, LINKED: 80, LAST_STATIS_AT: 150, REEL_ID: 170, LIKE: 70, SHARE: 70, STATIS_AT: 150,
  JOB: 110, REF_ID: 190, ATTEMPTS: 90, REQUESTED_AT: 150, STARTED_AT: 150, FINISHED_AT: 150, ERROR: 320, POSTED_AT: 150,
  CURSOR: 80, UPDATED_AT: 150, TIMESTAMPS: 150, STEP: 400,
  KEY: 200, VALUE: 380, NOTE: 320, STATUS: 70
};

const HEADER_BACKGROUND = '#1F4E79';
const LAYOUT_VERSION = 6;

// Định dạng số cho từng cột: '@' = text (id dài), '0' = số nguyên
// Page id / reel id Facebook là 16–17 chữ số, để dạng SỐ là mất chữ số hoặc hiện 1,58E+15
const NUM_FORMATS = {
  Via: { ID: '0', PAGES_COUNT: '0' },
  Page: { ID: '0', STORY_ID: '0', PAGE_ID: '@', FOLLOW: '0', POSTED_AT: '@' },
  Story: { ID: '0' },
  Reel: { ID: '0', PAGE_ID: '@', VIEW: '0' },
  Stats: { ID: '0', PAGE_ID: '@', REEL_ID: '@', VIEW: '0', LIKE: '0', COMMENT: '0', SHARE: '0' },
  Queue: { ID: '0', PAGE_ID: '@', REF_ID: '@', ATTEMPTS: '0' },
  Log: {}
};

/** Các cột phải lưu dạng TEXT trong 1 tab (dùng để ép định dạng trước khi ghi) */
function textColumns(name) {
  const formats = NUM_FORMATS[name] || {};

  return Object.keys(formats).filter(function (column) { return formats[column] === '@'; });
}


// Chiều cao dòng dữ liệu (px) — Story 50px cho dễ đọc
const ROW_HEIGHTS = { Story: 50 };
const DEFAULT_ROW_HEIGHT = 24;
const CLIP_COLUMNS = {
  // Story: CLIP hết cột chữ để dòng không bao giờ tự giãn theo nội dung
  Story: ['STORY_SOURCE', 'STORY_SAMPLE', 'FULL_STORY_LINK', 'CAPTION_FACEBOOK', 'VIDEO_PROMPT_20S', 'VIDEO_PROMPT_30S', 'IMAGE_PROMPT', 'LINK', 'COMMENT'],
  Queue: ['ERROR'],
  Log: ['STEP']
};

// Tab nhiều dòng -> tô xen kẽ xám nhạt cho dễ dò
const BANDING_TABS = { ENV: true, Via: true, Page: true, Story: true, Reel: true, Stats: true, Queue: true, Config: true, Log: true };
