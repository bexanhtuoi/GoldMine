/**
 * Lớp HTTP: gọi Graph/Argolink/CMS. Không import job nào.
 * Đặc điểm Graph: lỗi trả HTTP 400 kèm error.code -> phải đọc body, không chỉ status.
 */

function fetchJson(url, options) {
  const opts = options || {};
  const maxTry = opts.maxTry || 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxTry; attempt++) {
    let response;

    try {
      response = UrlFetchApp.fetch(url, {
        method: opts.method || 'get',
        headers: opts.headers || {},
        payload: opts.payload,
        contentType: opts.contentType,
        muteHttpExceptions: true,
        followRedirects: true
      });
    } catch (error) {
      lastError = new Error('UrlFetch loi: ' + error.message);
      Utilities.sleep(1500 * attempt);
      continue;
    }

    const code = response.getResponseCode();
    const text = response.getContentText() || '';
    let body = null;

    try {
      body = text ? JSON.parse(text) : null;
    } catch (error) {
      body = null;
    }

    if (code >= 200 && code < 300) return body;

    const raw = (body && body.error) || {};
    const graphCode = raw.code;

    lastError = new Error('HTTP ' + code + (graphCode ? ' | code ' + graphCode : '') + ' | ' + (raw.message || text.slice(0, 200)));

    // Chỉ retry lỗi tạm thời: 429, 500-599, chạm rate limit (4/17/32/613/80001)
    const transient = code === 429 || (code >= 500 && code <= 599) || [4, 17, 32, 613, 80001].indexOf(graphCode) >= 0;
    if (!transient || attempt === maxTry) break;

    Utilities.sleep(2000 * attempt);
  }

  throw lastError;
}

function graphUrl(config, path) {
  return config.FB_GRAPH + '/' + config.FB_API_VERSION + path;
}

/**
 * UrlFetch hay bị chặn tạm khi gọi dồn vào 1 host ("quá nhiều lưu lượng truy cập").
 * Thử lại vài lần, giãn cách tăng dần.
 */
function urlFetchText(url, options, maxTry) {
  const tries = Number(maxTry) || 4;

  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      return UrlFetchApp.fetch(url, options);
    } catch (error) {
      if (attempt === tries) throw error;

      Utilities.sleep(2500 * attempt);
    }
  }

  throw new Error('UrlFetch thất bại: ' + url);
}

function graphGet(config, path, params, token) {
  const query = Object.keys(params || {})
    .filter(function (key) { return params[key] !== null && params[key] !== undefined && params[key] !== ''; })
    .map(function (key) { return encodeURIComponent(key) + '=' + encodeURIComponent(params[key]); })
    .join('&');

  return fetchJson(graphUrl(config, path) + (query ? '?' + query : ''), {
    headers: { Authorization: 'Bearer ' + token }
  });
}

function graphPost(config, path, body, token) {
  return fetchJson(graphUrl(config, path), {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(body || {})
  });
}

/** Gọi nhiều URL song song (nhanh hơn nhiều so với tuần tự) */
function fetchAllJson(urls, token) {
  if (!urls.length) return [];

  const requests = urls.map(function (url) {
    return {
      url: url,
      method: 'get',
      headers: { Authorization: 'Bearer ' + token },
      muteHttpExceptions: true
    };
  });

  return UrlFetchApp.fetchAll(requests).map(function (response) {
    try {
      return JSON.parse(response.getContentText() || '{}');
    } catch (error) {
      return null;
    }
  });
}

/** Upload nhị phân (rupload.facebook.com) — dùng blob.getBytes(), header OAuth */
function uploadBytes(url, token, blob) {
  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    headers: {
      Authorization: 'OAuth ' + token,
      offset: '0',
      file_size: String(blob.getBytes().length)
    },
    contentType: 'application/octet-stream',
    payload: blob.getBytes(),
    muteHttpExceptions: true
  });

  const code = response.getResponseCode();
  const text = response.getContentText() || '';

  if (code < 200 || code >= 300) throw new Error('Upload loi HTTP ' + code + ' ' + text.slice(0, 200));
  return text ? JSON.parse(text) : {};
}
