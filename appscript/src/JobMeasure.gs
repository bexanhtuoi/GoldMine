/**
 * JobMeasure — phần đo reel của queue: gom job theo page, gọi batch Graph
 * (list reel + insights), phân loại lỗi tạm thời/thật, mở lại reel vàng.
 * Không ghi Sheet trực tiếp — trả dữ liệu cho ReelLedger.
 */

/**
 * Bỏ việc đo trùng page trong cùng lượt chạy (bấm Thêm Reels rồi Thống kê sẽ ra 2 việc).
 * Giữ STATS (đo đủ mọi reel), đánh DONE cho việc bị gộp.
 */
function dedupeMeasureJobs(jobs) {
  const keep = [];
  const byPage = {};

  jobs.forEach(function (row) {
    const key = String(row.page_id);
    const mode = String(row.job || '').toUpperCase();
    const found = byPage[key];

    if (!found) {
      byPage[key] = row;
      keep.push(row);
      return;
    }

    if (mode === 'STATS' && String(found.job || '').toUpperCase() !== 'STATS') {
      found.__status = 'DONE';
      found.__error = 'gộp vào việc STATS cùng page';
      found.__finishedAt = nowText();
      byPage[key] = row;
      keep[keep.indexOf(found)] = row;
      return;
    }

    row.__status = 'DONE';
    row.__error = 'gộp vào việc cùng page: ' + found.job;
    row.__finishedAt = nowText();
  });

  if (keep.length !== jobs.length) saveQueueRows(jobs);

  return keep;
}

/** Chạy các việc đo reel (ADD_REEL/STATS) theo nhóm 10 page/lần để kịp dừng */
function runMeasureJobs(jobs, config, deadline, ledger, counts, pagesById) {
  for (let start = 0; start < jobs.length; start += QUEUE_GROUP_SIZE) {
    if (Date.now() > deadline) break;

    runMeasureGroup(jobs.slice(start, start + QUEUE_GROUP_SIZE), config, ledger, counts, pagesById);
  }
}

function runMeasureGroup(jobs, config, ledger, counts, pagesById) {
  const pages = pagesById || indexPages();
  const valid = [];

  jobs.forEach(function (row) {
    const page = pages[String(row.page_id)];

    if (!page) {
      row.__status = 'ERROR';
      row.__error = 'Không có PAGE_ID ' + row.page_id;
      row.__finishedAt = nowText();
      counts.errors++;
      return;
    }

    row.__page = page;
    row.__mode = String(row.job || '').toUpperCase();
    valid.push(row);
  });

  if (!valid.length) return saveQueueRows(jobs);

  markQueueRows(valid, 'RUNNING');

  try {
    let entries = listReelsForJobs(config, valid);

    // Page token cũ (app/user khác) -> xoá cache rồi gọi lại 1 lần
    if (entries.some(function (entry) { return entry.error && entry.error.indexOf('Cannot call API for app') >= 0; })) {
      valid.forEach(function (row) { clearPageToken(row.__page.page_id); });
      entries = listReelsForJobs(config, valid);
    }

    const flats = [];

    entries.forEach(function (entry) {
      (entry.reels || []).forEach(function (reel) {
        flats.push({ fbId: String(reel.id), token: entry.token });
      });
    });

    const stats = fbReelStatsMany(config, flats, batchTokenFor(valid[0].__page));

    entries.forEach(function (entry) {
      if (!entry.reels) {
        retryOrError(entry.row, entry.error, isTransientError(entry.error) || isRateLimitGraphError(entry.error), counts);
        return;
      }

      const info = applyPageReels(entry, stats, ledger);

      // Insights lỗi (rate limit/mất quyền) -> KHÔNG chốt DONE, để PENDING chạy lại
      if (entry.reels.length && info.failed >= entry.reels.length) {
        retryOrError(entry.row, 'insights lỗi: ' + (info.error || 'không có view'), true, counts);
        return;
      }

      entry.row.__status = 'DONE';
      entry.row.__error = '';
      entry.row.__finishedAt = nowText();
      counts.processed++;

      writeLog('STATS', entry.row.page_id, entry.row.__mode.toLowerCase(), 'OK', 'reel=' + info.reels + ' · them=' + info.added + (info.failed ? ' · loi=' + info.failed : ''));
    });
  } catch (error) {
    const message = String(error.message).slice(0, 300);
    const transient = isTransientError(message);

    valid.forEach(function (row) {
      if (row.__status !== 'RUNNING') return;

      retryOrError(row, message, transient, counts);
    });
  }

  saveQueueRows(valid);
}

/** Lấy danh sách reel cho cả nhóm page trong 1 batch */
function listReelsForJobs(config, jobs) {
  const tokens = pageTokensBatch(config, jobs.map(function (row) { return row.__page; }));

  const responses = fbBatchWithTokens(config, jobs.map(function (row) {
    return {
      method: 'GET',
      relative_url: row.__page.page_id + '/video_reels?fields=id,created_time&limit=' + Number(config.REEL_FETCH_LIMIT || 5) + '&access_token=' + encodeURIComponent(tokens[row.__page.page_id] || '')
    };
  }), batchTokenFor(jobs[0].__page));

  return jobs.map(function (row, index) {
    const body = responses[index] ? responses[index].body : null;

    return {
      row: row,
      token: tokensOf(row, tokens),
      reels: body && body.data ? body.data : null,
      error: listErrorOf(body)
    };
  });
}

function listErrorOf(body) {
  const error = body && body.error;

  if (error) return 'Graph ' + (error.code || '?') + ': ' + String(error.message || '').slice(0, 160);

  return 'Không lấy được danh sách reel';
}

/** Lỗi tạm thời (nghẽn tần suất) -> để PENDING chạy lại, không đánh ERROR vội */
function isTransientError(message) {
  const text = String(message || '').toLowerCase();

  const needles = [
    'quá nhiều lưu lượng',
    'too many requests',
    'ratemax',
    'http 429',
    'http 500',
    'http 502',
    'http 503',
    'timed out',
    'timeout',
    'service invoked too many times'
  ];

  return needles.some(function (needle) { return text.indexOf(needle) >= 0; });
}

/** Graph trả mã chạm giới hạn (4/17/32/613/80001) — cũng coi là tạm thời */
function isRateLimitGraphError(message) {
  return /Graph (4|17|32|613|80001):/.test(String(message || ''));
}

/** Lỗi tạm thời thì trả về PENDING (thử lại lượt sau), quá 3 lần mới ERROR */
function retryOrError(row, message, transient, counts) {
  const attempts = (Number(row.attempts) || 0) + 1;

  row.__attempts = attempts;

  if (transient && attempts < QUEUE_MAX_ATTEMPTS) {
    row.__status = 'PENDING';
    row.__error = 'thử lại lần ' + attempts + ': ' + message;
    return;
  }

  row.__status = 'ERROR';
  row.__error = message;
  row.__finishedAt = nowText();
  counts.errors++;
}

/** Các reel đang đủ điều kiện vàng mà chưa gắn link */
function openYellowReels(config) {
  return readObjects('Reel').filter(function (row) {
    if (!String(row.link || '').trim()) return false;

    const linked = row.linked === true || String(row.linked).toLowerCase() === 'true';

    return !linked && Number(row.view || 0) > config.thresholdYellow;
  }).sort(function (a, b) { return Number(b.view || 0) - Number(a.view || 0); });
}

/** Báo cáo 1 lượt chạy queue qua Telegram */

/**
 * Kiểm tra nhanh token của via trước khi chạy: gọi /me.
 * Trả '' nếu OK, trả thông báo lỗi nếu chết.
 */
function checkTokenAlive(config, take, pagesById) {
  const first = take[0];

  if (!first) return '';

  const page = pagesById[String(first.page_id)];

  if (!page) return '';

  const via = viaByName(page.via_name) || viaById(page.via_name);

  if (!via) return '';

  const token = viaToken(via);

  if (!token) return 'Via ' + via.name + ' chưa có token trong ENV';

  try {
    graphGet(config, '/me', { fields: 'id' }, token);
    return '';
  } catch (error) {
    const message = String(error.message);

    if (message.indexOf('API access blocked') >= 0 || message.indexOf('code 190') >= 0 || message.indexOf('Invalid OAuth') >= 0) {
      return 'Via ' + via.name + ': ' + message.slice(0, 140);
    }

    return '';
  }
}

/** Báo token chết tối đa 1 lần/giờ để khỏi spam Telegram */
function warnTokenDead(message) {
  const props = PropertiesService.getScriptProperties();
  const last = Number(props.getProperty('TOKEN_WARN_AT') || 0);

  if (Date.now() - last < 3600000) return;

  props.setProperty('TOKEN_WARN_AT', String(Date.now()));

  writeLog('HEALTH', '', 'token chết', 'ERROR', message.slice(0, 200));

  notifyReport('🔑 Token Facebook không dùng được', [
    'Facebook trả: ' + message.slice(0, 120),
    'Hàng đợi tạm dừng, việc vẫn để PENDING (không mất).',
    'Cần lấy token mới rồi cập nhật ENV, sau đó bấm Kiểm tra.'
  ]);
}

function tokensOf(row, tokens) {
  return (tokens && tokens[row.__page.page_id]) || '';
}

/** Lấy user token của via (batch cần 1 token gốc; page token truyền trong từng sub-request) */
function batchTokenFor(page) {
  const via = viaByName(page.via_name) || viaById(page.via_name);
  const token = via ? viaToken(via) : '';

  if (!token) throw new Error('Thiếu user token cho via ' + page.via_name);

  return token;
}
