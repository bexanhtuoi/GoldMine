/**
 * PageTokenStore — via + page token: đọc token via từ ENV, đổi sang page token,
 * cache trong Script Properties, xoá cache khi token chết.
 */

function viaByName(name) {
  const wanted = String(name || '').trim().toLowerCase();

  return readObjects('Via').filter(function (row) {
    return String(row.name).trim().toLowerCase() === wanted;
  })[0] || null;
}

function viaById(id) {
  return readObjects('Via').filter(function (row) { return String(row.id) === String(id); })[0] || null;
}

/**
 * Token của via: cột Via.TOKEN là TÊN KEY trong tab ENV.
 * Nếu cột TOKEN chứa token trực tiếp (chuỗi rất dài) thì dùng luôn.
 */
function viaToken(via) {
  if (!via) return '';

  const pointer = String(via.token || '').trim();

  if (!pointer) return '';

  const value = getToken(pointer);

  if (value) return value;

  if (pointer.length > 80) return pointer;

  return '';
}

/** Page token (bắt buộc cho API cấp page) — cache theo page để khỏi gọi lại */
function pageToken(page, config) {
  const props = PropertiesService.getScriptProperties();
  const cacheKey = 'PAGE_TOKEN_' + page.page_id;
  const cached = props.getProperty(cacheKey);

  if (cached) return cached;

  const via = viaByName(page.via_name) || viaById(page.via_name);

  if (!via) throw new Error('Không có via "' + page.via_name + '" trong tab Via');

  const userToken = viaToken(via);

  if (!userToken) throw new Error('Via.TOKEN phải là tên key trong ENV (đang là "' + String(via.token || '') + '")');

  const body = graphGet(config, '/' + page.page_id, { fields: 'access_token' }, userToken);

  if (!body.access_token) throw new Error('Không lấy được page token cho ' + page.page_id);

  props.setProperty(cacheKey, body.access_token);

  return body.access_token;
}

/** Xoá cache page token (dùng khi gặp lỗi 190) */
function clearPageToken(pageId) {
  PropertiesService.getScriptProperties().deleteProperty('PAGE_TOKEN_' + pageId);
}

/** Xoá toàn bộ cache page token — gọi khi đổi app/token hoặc gặp lỗi "Cannot call API for app" */
function clearAllPageTokens() {
  const props = PropertiesService.getScriptProperties();
  const keys = props.getKeys();
  let removed = 0;

  keys.forEach(function (key) {
    if (String(key).indexOf('PAGE_TOKEN_') !== 0) return;

    props.deleteProperty(key);
    removed++;
  });

  return removed;
}
