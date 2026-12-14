/**
 * Dashboard — web app 1 trang đọc dữ liệu từ các tab của Sheet (chỉ đọc, không ghi).
 * - doGet: trả trang Dashboard.html; thêm ?api=json để lấy dữ liệu dạng JSON.
 * - dashboardData: gom dữ liệu 9 tab và tính sẵn chỉ số cho trang tổng quan.
 */

const DASH_ROUND_GAP_MS = 4 * 60000;

function doGet(event) {
  const params = (event && event.parameter) || {};

  if (params.api === 'json') {
    return ContentService.createTextOutput(JSON.stringify(dashboardPayload()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (params.api === 'debug') {
    return ContentService.createTextOutput(JSON.stringify(dashboardTimings()))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return HtmlService.createTemplateFromFile('DashboardPage')
    .evaluate()
    .setTitle('GoldMine · Bảng điều khiển')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Đo thời gian từng bước của dashboardData (chỉ dùng khi dò chậm: ?api=debug) */
function dashboardTimings() {
  const out = {};
  let started = Date.now();

  function mark(name) {
    out[name] = Math.round(Date.now() - started);
    started = Date.now();
  }

  rememberBoundSheetId();
  mark('rememberBoundSheetId');

  getConfig();
  mark('getConfig');

  ['Via', 'Page', 'Story', 'Reel', 'Stats', 'Queue', 'Log', 'Config', 'ENV'].forEach(function (name) {
    const rows = dashRows(name);
    mark('rows:' + name + '=' + rows.length);
  });

  dashboardUrl();
  mark('dashboardUrl');

  todayRuntimeSeconds();
  quotaWindowText();
  mark('quota');

  out.total = Object.keys(out).reduce(function (sum, key) { return sum + out[key]; }, 0);

  return out;
}

/** Nhúng file HTML khác (CSS/JS) vào template Dashboard */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function dashboardPayload() {
  try {
    return dashboardData();
  } catch (error) {
    return {
      error: String(error && error.message ? error.message : error)
    };
  }
}

/**
 * Link chính gửi kèm báo cáo: ưu tiên `Config!DASHBOARD_URL` (bản tĩnh, mở được trên mọi máy);
 * chưa đặt thì lấy link web app hiện tại.
 */
function dashboardUrl() {
  const configured = String(getConfig().DASHBOARD_URL || '').trim();

  if (configured) return configured;

  return dashboardAppUrl();
}

/** Link web app Apps Script đang triển khai (dự phòng) */
function dashboardAppUrl() {
  try {
    const url = ScriptApp.getService().getUrl();

    if (url) return url;
  } catch (error) {
    // chưa triển khai web app
  }

  return String(getConfig().DASHBOARD_APP_URL || '');
}

/** Toàn bộ dữ liệu cho trang Dashboard */
function dashboardData() {
  rememberBoundSheetId();

  const config = getConfig();
  const tz = config.TZ || 'Asia/Saigon';
  const threshold = Number(config.thresholdYellow || 5000);

  const viaRows = dashRows('Via');
  const pageRows = dashRows('Page');
  const storyRows = dashRows('Story');
  const reelRows = dashRows('Reel');
  const statsRows = dashRows('Stats');
  const queueRows = dashRows('Queue');
  const logRows = dashRows('Log');
  const configRows = dashRows('Config');
  const envRows = dashRows('ENV');

  const pageNameById = {};

  pageRows.forEach(function (row) {
    const id = dashKey(row.ID);

    if (id) pageNameById[id] = dashText(row.NAME);
  });

  const pages = pageRows
    .filter(function (row) { return dashKey(row.ID) !== ''; })
    .map(function (row) {
      return {
        id: dashNumber(row.ID),
        storyId: dashNumber(row.STORY_ID),
        name: dashText(row.NAME),
        pageId: dashText(row.PAGE_ID),
        follow: dashNumber(row.FOLLOW),
        link: dashText(row.LINK),
        status: dashText(row.STATUS).toUpperCase(),
        viaName: dashText(row.VIA_NAME),
        bizName: dashText(row.BUSSINESS_NAME),
        postedAt: dashTime(row.POSTED_AT, tz)
      };
    });

  const reels = reelRows
    .filter(function (row) { return dashText(row.LINK) !== ''; })
    .map(function (row) {
      const view = dashNumber(row.VIEW);
      const linked = dashBool(row.LINKED);
      const link = dashText(row.LINK);

      return {
        id: dashNumber(row.ID),
        pageId: dashNumber(row.PAGE_ID),
        pageName: pageNameById[dashKey(row.PAGE_ID)] || ('Page ' + dashKey(row.PAGE_ID)),
        link: link,
        fbId: dashReelId(link),
        view: view,
        linked: linked,
        postedAt: dashTime(row.POSTED_AT, tz),
        lastStatsAt: dashTime(row.LAST_STATIS_AT, tz),
        state: linked ? 'linked' : (view > threshold ? 'yellow' : 'low')
      };
    });

  const reelByPage = {};

  reels.forEach(function (reel) {
    const key = String(reel.pageId);
    const bucket = reelByPage[key] || { count: 0, view: 0, maxView: 0, linked: 0 };

    bucket.count += 1;
    bucket.view += reel.view;
    bucket.maxView = Math.max(bucket.maxView, reel.view);

    if (reel.linked) bucket.linked += 1;

    reelByPage[key] = bucket;
  });

  pages.forEach(function (page) {
    const bucket = reelByPage[String(page.id)] || { count: 0, view: 0, maxView: 0, linked: 0 };

    page.reels = bucket.count;
    page.view = bucket.view;
    page.maxView = bucket.maxView;
    page.linkedReels = bucket.linked;
  });

  const stories = storyRows
    .filter(function (row) { return dashKey(row.ID) !== ''; })
    .map(function (row) {
      const sample = dashText(row.STORY_SAMPLE);
      const title = String(sample.split(/\r?\n/)[0] || '').trim().slice(0, 140);

      return {
        id: dashNumber(row.ID),
        title: title,
        source: dashText(row.STORY_SOURCE).slice(0, 200),
        verified: dashBool(row.STORY_VERIFIED),
        hasDoc: dashText(row.FULL_STORY_LINK) !== '',
        hasCaption: dashText(row.CAPTION_FACEBOOK) !== '',
        hasPrompt: dashText(row.IMAGE_PROMPT) !== '',
        link: dashText(row.LINK),
        hasComment: dashText(row.COMMENT) !== ''
      };
    });

  const stats = statsRows
    .filter(function (row) { return dashText(row.REEL_ID) !== ''; })
    .map(function (row) {
      return {
        id: dashNumber(row.ID),
        pageId: dashNumber(row.PAGE_ID),
        pageName: pageNameById[dashKey(row.PAGE_ID)] || ('Page ' + dashKey(row.PAGE_ID)),
        reelId: dashText(row.REEL_ID),
        view: dashNumber(row.VIEW),
        like: dashNumber(row.LIKE),
        comment: dashNumber(row.COMMENT),
        share: dashNumber(row.SHARE),
        at: dashTime(row.STATIS_AT, tz)
      };
    });

  const queue = queueRows
    .filter(function (row) { return dashKey(row.ID) !== ''; })
    .map(function (row) {
      return {
        id: dashNumber(row.ID),
        job: dashText(row.JOB).toUpperCase(),
        pageId: dashNumber(row.PAGE_ID),
        pageName: pageNameById[dashKey(row.PAGE_ID)] || '',
        refId: dashText(row.REF_ID),
        status: dashText(row.STATUS).toUpperCase(),
        attempts: dashNumber(row.ATTEMPTS),
        requestedAt: dashTime(row.REQUESTED_AT, tz),
        startedAt: dashTime(row.STARTED_AT, tz),
        finishedAt: dashTime(row.FINISHED_AT, tz),
        error: dashText(row.ERROR).slice(0, 300)
      };
    })
    .sort(function (a, b) { return b.id - a.id; });

  const log = logRows
    .filter(function (row) { return dashTime(row.TIMESTAMPS, tz) !== ''; })
    .map(function (row) {
      return {
        at: dashTime(row.TIMESTAMPS, tz),
        status: dashText(row.STATUS).toUpperCase(),
        job: dashText(row.JOB).toUpperCase(),
        step: dashText(row.STEP).slice(0, 300)
      };
    })
    .sort(function (a, b) { return a.at < b.at ? 1 : (a.at > b.at ? -1 : 0); });

  const vias = viaRows
    .filter(function (row) { return dashKey(row.ID) !== ''; })
    .map(function (row) {
      return {
        id: dashNumber(row.ID),
        name: dashText(row.NAME),
        tokenKey: dashText(row.TOKEN),
        hasProxy: dashText(row.PROXY) !== '',
        type: dashText(row.TYPE).toUpperCase(),
        status: dashText(row.STATUS).toUpperCase(),
        pagesCount: dashNumber(row.PAGES_COUNT)
      };
    });

  const configList = configRows
    .filter(function (row) { return dashText(row.KEY) !== ''; })
    .map(function (row) {
      const key = dashText(row.KEY);
      const raw = dashText(row.VALUE);
      const secret = /KEY|TOKEN|SECRET|PASSWORD/i.test(key);

      return {
        key: key,
        value: secret && raw !== '' ? '••••••••' : raw,
        note: dashText(row.NOTE)
      };
    });

  const env = envRows
    .filter(function (row) { return dashText(row.KEY) !== ''; })
    .map(function (row) {
      return {
        key: dashText(row.KEY),
        set: dashText(row.VALUE) !== ''
      };
    });

  const series = dashSeries(stats);
  const lastPoint = series.length ? series[series.length - 1] : { at: '', view: 0, like: 0, comment: 0, share: 0 };
  const nowMs = Date.now();
  const dayAgoMs = nowMs - 86400000;

  const summary = {
    generatedAt: Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm:ss'),
    threshold: threshold,
    appUrl: dashboardUrl(),
    pageCount: pages.length,
    pageActive: pages.filter(function (p) { return p.status === 'ACTIVE'; }).length,
    viaCount: vias.length,
    viaActive: vias.filter(function (v) { return v.status === 'ACTIVE'; }).length,
    reelCount: reels.length,
    reelLinked: reels.filter(function (r) { return r.linked; }).length,
    reelYellow: reels.filter(function (r) { return r.state === 'yellow'; }).length,
    reelWithViews: reels.filter(function (r) { return r.view > 0; }).length,
    viewTotal: reels.reduce(function (sum, r) { return sum + r.view; }, 0),
    viewMax: reels.reduce(function (top, r) { return Math.max(top, r.view); }, 0),
    storyCount: stories.length,
    storyReady: stories.filter(function (s) { return s.hasDoc && s.hasCaption && s.hasPrompt; }).length,
    storyLinked: stories.filter(function (s) { return s.link !== ''; }).length,
    queueTotal: queue.length,
    queuePending: dashCount(queue, 'status', 'PENDING'),
    queueRunning: dashCount(queue, 'status', 'RUNNING'),
    queueDone: dashCount(queue, 'status', 'DONE'),
    queueError: dashCount(queue, 'status', 'ERROR'),
    queueError24h: queue.filter(function (q) {
      return q.status === 'ERROR' && dashTimeMs(q.finishedAt || q.requestedAt) >= dayAgoMs;
    }).length,
    logTotal: log.length,
    logErrors: dashCount(log, 'status', 'ERROR'),
    logError24h: log.filter(function (l) { return l.status === 'ERROR' && dashTimeMs(l.at) >= dayAgoMs; }).length,
    statsRounds: series.length,
    latestStatsAt: lastPoint.at,
    statView: lastPoint.view,
    statLike: lastPoint.like,
    statComment: lastPoint.comment,
    statShare: lastPoint.share
  };

  return {
    summary: summary,
    series: series,
    pages: pages,
    stories: stories,
    reels: reels,
    stats: stats,
    queue: queue,
    log: log,
    via: vias,
    config: configList,
    env: env,
    quota: {
      usedMinutes: Math.round(todayRuntimeSeconds() / 60),
      totalMinutes: 90,
      windowText: quotaWindowText()
    }
  };
}

/** Đọc 1 tab thành mảng objects (header ở dòng 1). Chỉ đọc tới dòng cuối có dữ liệu ở cột A. */
function dashRows(name) {
  const sheet = sheetByName(name);
  const headers = TAB_HEADERS[name];
  const width = headers.length;
  const last = dashLastRow(sheet, name);

  if (last < 2) return [];

  const values = sheet.getRange(2, 1, last - 1, width).getValues();

  return values.map(function (row) {
    const obj = {};

    headers.forEach(function (header, index) { obj[header] = row[index]; });

    return obj;
  });
}

/**
 * Dòng cuối có dữ liệu ở cột A.
 * Tab Reel/Story có cột checkbox kéo dài cả tab (ô FALSE) nên getLastRow() trả về 10.000
 * -> quét cột A theo khối 500 dòng, dừng ngay khi hết dữ liệu.
 */
function dashLastRow(sheet, name) {
  if (name !== 'Reel' && name !== 'Story') return sheet.getLastRow();

  const maxRows = sheet.getMaxRows();
  const chunkSize = 500;
  let start = 1;
  let last = 0;

  while (start <= maxRows) {
    const count = Math.min(chunkSize, maxRows - start + 1);
    const values = sheet.getRange(start, 1, count, 1).getValues();
    let lastInChunk = 0;

    for (let index = 0; index < values.length; index++) {
      const value = values[index][0];

      if (value === false || value === true) continue;
      if (String(value === undefined || value === null ? '' : value).trim() !== '') lastInChunk = start + index;
    }

    if (lastInChunk) last = lastInChunk;

    if (lastInChunk === 0 || lastInChunk < start + count - 1) return last;

    start += count;
  }

  return last;
}

/** Chuỗi gọn để hiển thị (Date -> text, giữ nguyên id dạng text) */
function dashText(value) {
  if (value === undefined || value === null) return '';
  if (value instanceof Date) return Utilities.formatDate(value, getConfig().TZ || 'Asia/Saigon', 'yyyy-MM-dd HH:mm:ss');

  return String(value).trim();
}

/** Khoá so khớp giữa các tab (page id nội bộ dạng số hoặc text) */
function dashKey(value) {
  if (value === undefined || value === null) return '';
  if (typeof value === 'number') return String(value);

  return String(value).trim();
}

/** Số từ ô Sheet (chấp nhận cả '5.000' kiểu Việt Nam) */
function dashNumber(value) {
  if (typeof value === 'number') return isNaN(value) ? 0 : value;

  const text = String(value === undefined || value === null ? '' : value).trim();

  if (!text) return 0;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ''));

  const number = Number(text.replace(',', '.'));

  return isNaN(number) ? 0 : number;
}

function dashBool(value) {
  return value === true || String(value).toLowerCase() === 'true';
}

/** Giá trị thời gian -> 'yyyy-MM-dd HH:mm:ss' (Date, serial number hoặc text) */
function dashTime(value, tz) {
  if (value === undefined || value === null || value === '') return '';

  if (value instanceof Date) return Utilities.formatDate(value, tz || 'Asia/Saigon', 'yyyy-MM-dd HH:mm:ss');

  if (typeof value === 'number') {
    if (value > 20000 && value < 80000) {
      const ms = Date.UTC(1899, 11, 30) + value * 86400000;

      return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
    }

    return String(value);
  }

  return String(value).trim();
}

/** 'yyyy-MM-dd HH:mm:ss' -> mốc mili-giây (giờ naive, dùng để so khoảng cách) */
function dashTimeMs(text) {
  const match = String(text || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);

  if (!match) return 0;

  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]));
}

function dashReelId(link) {
  const match = String(link || '').match(/\/reel\/(\d+)/);

  return match ? match[1] : '';
}

function dashCount(list, key, value) {
  return list.filter(function (item) { return item[key] === value; }).length;
}

/**
 * Chuỗi view theo từng lần đo: gom các dòng Stats cách nhau <= 4 phút thành 1 lượt,
 * mỗi reel lấy số lớn nhất đã thấy (lượt đo thiếu page không làm tụt tổng).
 */
function dashSeries(stats) {
  const sorted = stats.slice().sort(function (a, b) {
    return a.at < b.at ? -1 : (a.at > b.at ? 1 : 0);
  });

  const rounds = [];
  let lastMs = 0;

  sorted.forEach(function (row) {
    const ms = dashTimeMs(row.at);
    const current = rounds.length ? rounds[rounds.length - 1] : null;

    if (!current || ms - lastMs > DASH_ROUND_GAP_MS) {
      rounds.push({ at: row.at, items: {} });
    }

    const round = rounds[rounds.length - 1];
    const prev = round.items[row.reelId] || { view: 0, like: 0, comment: 0, share: 0 };

    round.items[row.reelId] = {
      view: Math.max(prev.view, row.view),
      like: Math.max(prev.like, row.like),
      comment: Math.max(prev.comment, row.comment),
      share: Math.max(prev.share, row.share)
    };

    lastMs = ms;
  });

  const latest = {};

  return rounds.map(function (round) {
    Object.keys(round.items).forEach(function (id) {
      const item = round.items[id];
      const prev = latest[id] || { view: 0, like: 0, comment: 0, share: 0 };

      latest[id] = {
        view: Math.max(prev.view, item.view),
        like: Math.max(prev.like, item.like),
        comment: Math.max(prev.comment, item.comment),
        share: Math.max(prev.share, item.share)
      };
    });

    let view = 0;
    let like = 0;
    let comment = 0;
    let share = 0;

    Object.keys(latest).forEach(function (id) {
      view += latest[id].view;
      like += latest[id].like;
      comment += latest[id].comment;
      share += latest[id].share;
    });

    return { at: round.at, view: view, like: like, comment: comment, share: share };
  });
}
