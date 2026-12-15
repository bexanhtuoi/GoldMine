/**
 * SheetSchema — khai báo "hình dạng" của Sheet.
 * 5 tab dữ liệu: Page, Story, Reel, Stats, Queue.
 * 2 tab cấu hình: ENV (bí mật), Config (cấu hình).
 *
 * v3b (15/12/2026): bỏ cột dư (FOLLOW, BUSSINESS_NAME, POSTED_AT, VIDEO_PROMPT_*, STORY_VERIFIED,
 * LIKE/Comment/Share của Stats); Queue chỉ còn JOB=STORY (bỏ PAGE_ID, LINK, MEASURE).
 */

const TAB_HEADERS = {
  ENV: ['KEY', 'VALUE'],
  Config: ['KEY', 'VALUE', 'NOTE'],
  Page: ['ID', 'STORY_ID', 'NAME', 'PAGE_ID', 'LINK', 'STATUS', 'VIA_NAME'],
  Story: ['ID', 'STORY_SOURCE', 'STORY_SAMPLE', 'FULL_STORY_LINK', 'CAPTION_FACEBOOK', 'IMAGE_PROMPT', 'LINK', 'COMMENT'],
  Reel: ['ID', 'PAGE_ID', 'LINK', 'VIEW', 'LINKED', 'LAST_STATIS_AT', 'STATUS'],
  Stats: ['ID', 'PAGE_ID', 'REEL_ID', 'VIEW', 'STATIS_AT'],
  Queue: ['ID', 'JOB', 'REF_ID', 'STATUS', 'ATTEMPTS', 'REQUESTED_AT', 'STARTED_AT', 'FINISHED_AT', 'ERROR']
};

// Reel có checkbox LINKED -> giữ 1.000 dòng cho gọn; tab khác cũng 1.000 (ensureCapacity tự nới khi ghi)
const TAB_ROWS = {};
const DEFAULT_ROWS = 1000;

const TAB_VALIDATION = {
  Page: { STATUS: ['ACTIVE', 'PAUSED', 'STOPPED'] },
  Reel: { LINKED: 'CHECKBOX' },
  Queue: { JOB: ['STORY'], STATUS: ['PENDING', 'RUNNING', 'DONE', 'ERROR'] }
};

const TAB_COLORS = {
  Page: { STATUS: { ACTIVE: '#D9EAD3', PAUSED: '#FFF2CC', STOPPED: '#F4CCCC' } },
  Reel: { STATUS: { '🟡': '#FFF2CC', '✅': '#D9EAD3' } },
  Queue: { STATUS: { PENDING: '#FFF2CC', RUNNING: '#CFE2F3', DONE: '#D9EAD3', ERROR: '#F4CCCC' }, JOB: { STORY: '#CFE2F3' } }
};

const COLUMN_WIDTHS = {
  ID: 60, NAME: 180, PAGE_ID: 170, LINK: 240, STATUS: 100, VIA_NAME: 140,
  STORY_SOURCE: 240, STORY_SAMPLE: 320, FULL_STORY_LINK: 240,
  CAPTION_FACEBOOK: 320, IMAGE_PROMPT: 300, COMMENT: 300,
  VIEW: 80, LINKED: 80, LAST_STATIS_AT: 150, REEL_ID: 170, STATIS_AT: 150,
  JOB: 110, REF_ID: 190, ATTEMPTS: 90, REQUESTED_AT: 150, STARTED_AT: 150, FINISHED_AT: 150, ERROR: 320,
  KEY: 200, VALUE: 380, NOTE: 320
};

const HEADER_BACKGROUND = '#1F4E79';
const LAYOUT_VERSION = 10;

// Định dạng số cho từng cột: '@' = text (id dài), '0' = số nguyên
const NUM_FORMATS = {
  Page: { ID: '0', STORY_ID: '0', PAGE_ID: '@' },
  Story: { ID: '0' },
  Reel: { ID: '0', PAGE_ID: '@', VIEW: '0' },
  Stats: { ID: '0', PAGE_ID: '@', REEL_ID: '@', VIEW: '0' },
  Queue: { ID: '0', REF_ID: '@', ATTEMPTS: '0' }
};

/** Các cột phải lưu dạng TEXT trong 1 tab (dùng để ép định dạng trước khi ghi) */
function textColumns(name) {
  const formats = NUM_FORMATS[name] || {};

  return Object.keys(formats).filter(function (column) { return formats[column] === '@'; });
}

const ROW_HEIGHTS = { Story: 50 };
const DEFAULT_ROW_HEIGHT = 24;

const CLIP_COLUMNS = {
  Story: ['STORY_SOURCE', 'STORY_SAMPLE', 'FULL_STORY_LINK', 'CAPTION_FACEBOOK', 'IMAGE_PROMPT', 'LINK', 'COMMENT'],
  Queue: ['ERROR']
};

const BANDING_TABS = { ENV: true, Config: true, Page: true, Story: true, Reel: true, Stats: true, Queue: true };
