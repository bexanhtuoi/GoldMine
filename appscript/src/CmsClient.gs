/**
 * CMS OnePublish: tạo truyện 5 phần bằng API (Bearer token trong ENV.CMS_TOKEN).
 * Logic cắt doc giống bản MMO: dòng 1 = tiêu đề, nội dung từ dòng 2,
 * phần chia theo dòng "PART n" / "CHAPTER n", phải đúng 5 phần.
 */

function cmsToken() {
  const token = getToken('CMS_TOKEN');

  if (!token) throw new Error('Thiếu CMS_TOKEN trong Script Properties');

  return token;
}

// Cloudflare chặn request "trần" từ Apps Script -> gửi header giống trình duyệt
const CMS_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
  'X-Requested-With': 'XMLHttpRequest'
};

/** URL gọi CMS: đi trực tiếp, hoặc qua relay (Cloudflare Worker) nếu cấu hình CMS_RELAY */
function cmsUrl(config, path) {
  const relay = String(config.CMS_RELAY || '').trim();

  if (relay) return relay.replace(/\/+$/, '') + '/api' + path;

  return config.CMS_BASE + '/api' + path;
}

/** Header xác thực: relay dùng X-Relay-Key, gọi trực tiếp dùng Bearer token */
function cmsAuthHeaders(config) {
  if (String(config.CMS_RELAY || '').trim()) {
    return { 'X-Relay-Key': String(config.CMS_RELAY_KEY || '') };
  }

  return { Authorization: 'Bearer ' + cmsToken() };
}

/** Gọi CMS: tự thêm header trình duyệt, thử lại khi gặp Cloudflare/403/429/5xx */
function cmsFetchText(config, path, options) {
  const opts = options || {};
  const tries = 3;
  let lastError = null;

  for (let attempt = 1; attempt <= tries; attempt++) {
    const headers = Object.assign(cmsAuthHeaders(config), CMS_HEADERS, opts.headers || {});
    let response = null;

    try {
      response = UrlFetchApp.fetch(cmsUrl(config, path), {
        method: opts.method || 'get',
        contentType: opts.contentType,
        headers: headers,
        payload: opts.payload,
        muteHttpExceptions: true,
        followRedirects: true
      });
    } catch (error) {
      lastError = error.message;
      Utilities.sleep(4000 * attempt);
      continue;
    }

    const code = response.getResponseCode();
    const text = response.getContentText() || '';

    if (code >= 200 && code < 300) return text;

    const blocked = text.indexOf('Just a moment') >= 0 || text.indexOf('cf-browser-verification') >= 0;

    if (blocked || code === 403 || code === 429 || code >= 500) {
      lastError = (blocked ? 'Cloudflare chặn (HTTP ' + code + ')' : 'HTTP ' + code) + ': ' + text.replace(/\s+/g, ' ').slice(0, 120);
      Utilities.sleep(4000 * attempt);
      continue;
    }

    throw new Error('HTTP ' + code + ': ' + text.slice(0, 200));
  }

  throw new Error('CMS không phản hồi sau ' + tries + ' lần — ' + lastError);
}

function cmsJson(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error('CMS trả về không phải JSON: ' + String(text).slice(0, 120));
  }
}

function cmsGet(config, path) {
  return cmsJson(cmsFetchText(config, path, { method: 'get' }));
}

function cmsPost(config, path, payload) {
  return cmsJson(cmsFetchText(config, path, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload)
  }));
}

function cmsDelete(config, path) {
  return cmsJson(cmsFetchText(config, path, { method: 'delete' }));
}

/** Upload ảnh bìa, trả về path để gắn vào truyện */
function cmsUploadMedia(config, blob, name) {
  const text = cmsFetchText(config, '/media', {
    method: 'post',
    payload: { file: blob, name: name }
  });

  const body = cmsJson(text);

  if (!body.path) throw new Error('Upload ảnh không trả path: ' + text.slice(0, 120));

  return body.path;
}

/** Tìm truyện đã có theo tiêu đề (đúng tên, không phân biệt hoa thường) */
function cmsFindStory(config, title) {
  const body = cmsGet(config, '/stories?q=' + encodeURIComponent(String(title).slice(0, 60)));
  const list = (body && body.data) || [];
  const wanted = String(title).trim().toLowerCase();

  return list.filter(function (item) {
    return String(item.title || '').trim().toLowerCase() === wanted;
  })[0] || null;
}

function cmsCreateStory(config, title, content, imagePath) {
  return cmsPost(config, '/stories', {
    title: title,
    content: content,
    image_path: imagePath
  });
}

function cmsDeleteSeries(config, seriesId) {
  try {
    cmsDelete(config, '/series/' + seriesId);
    return true;
  } catch (error) {
    console.warn('xoá truyện lỗi: ' + String(error.message).slice(0, 150));
    return false;
  }
}

/** Tải Google Doc (public) dạng text — giữ nguyên tab trên link, mỗi tab là 1 truyện */
function fetchDocText(docUrl) {
  const idMatch = String(docUrl || '').match(/\/document\/d\/([\w-]+)/);

  if (!idMatch) throw new Error('FULL_STORY_LINK (cột E) không phải link Google Doc');

  const tabMatch = String(docUrl || '').match(/[?&#]tab=([\w.-]+)/);
  const tab = tabMatch ? tabMatch[1] : '';

  const response = UrlFetchApp.fetch(
    'https://docs.google.com/document/d/' + idMatch[1] + '/export?format=txt' + (tab ? '&tab=' + tab : ''),
    { muteHttpExceptions: true, followRedirects: true }
  );

  if (response.getResponseCode() !== 200) throw new Error('Không tải được Google Doc: HTTP ' + response.getResponseCode());

  return response.getContentText();
}

/** Cắt doc thành tiêu đề + nội dung HTML + danh sách tiêu đề phần */
function buildStoryFromDoc(text) {
  const lines = splitGluedHeadings(String(text).split(/\r?\n/));
  const title = (lines[0] || '').trim();

  if (!title) throw new Error('Doc rỗng — dòng 1 phải là tiêu đề truyện');

  const heads = [];

  lines.forEach(function (line, index) {
    const value = line.trim();

    if (/^(PART|CHAPTER)\s*\d+\b/i.test(value) && value.length < 130) heads.push({ i: index, s: value });
  });

  const endLine = findStoryEnd(lines);
  const block = lines.slice(1, endLine).map(function (line) { return line.trim(); }).filter(Boolean);
  const storyHeads = heads.filter(function (head) { return head.i < endLine; });
  const parts = storyHeads.map(function (head, index) { return partInfo(lines, storyHeads, index, endLine); });

  return {
    title: title,
    content: block.map(function (line) { return '<p>' + escapeHtml(line) + '</p>'; }).join('\n'),
    parts: parts,
    lines: lines.length
  };
}

/** Tiêu đề phần + số từ thân bài của phần đó (không tính dòng tiêu đề) */
function partInfo(lines, storyHeads, index, endLine) {
  const head = storyHeads[index];
  const stop = index + 1 < storyHeads.length ? storyHeads[index + 1].i : endLine;
  let words = 0;

  for (let line = head.i + 1; line < stop; line++) {
    const value = lines[line].trim();

    if (value) words += value.split(/\s+/).filter(Boolean).length;
  }

  return { i: head.i, s: head.s, words: words };
}

/**
 * Doc thật hay bị dính tiêu đề phần vào cuối đoạn, ví dụ
 * "...nobody answered for meCHAPTER 2: The Empty Seat" -> tách thành 2 dòng,
 * nếu không sẽ đếm thiếu phần và tool từ chối tạo truyện.
 */
function splitGluedHeadings(lines) {
  const out = [];

  lines.forEach(function (line) {
    const pieces = String(line).split(/(?=(?:PART|CHAPTER)\s*\d+\s*[:\-–])/i);

    if (pieces.length < 2) {
      out.push(line);
      return;
    }

    pieces.forEach(function (piece) {
      if (piece.trim()) out.push(piece);
    });
  });

  return out;
}


/** Doc có thể chứa nhiều truyện: dừng ở dòng tiêu đề truyện kế tiếp */
function findStoryEnd(lines) {
  const titleIdxs = [];

  for (let index = 0; index < lines.length; index++) {
    const value = lines[index].trim();

    if (!value || /^(PART|CHAPTER)\b/i.test(value) || value.length < 20) continue;

    let next = index + 1;

    while (next < lines.length && !lines[next].trim()) next++;

    if (next < lines.length && /^(PART|CHAPTER)\s*1\b/i.test(lines[next].trim()) && next - index >= 2) titleIdxs.push(index);
  }

  return titleIdxs.length > 1 ? titleIdxs[1] : lines.length;
}

/**
 * Bảo đảm Story có ảnh bìa + truyện trên CMS, trả về link part-1.
 * Chạy lại nhiều lần không tạo trùng: ảnh dùng lại, truyện tìm theo tiêu đề.
 */
function ensureStoryReady(config, story) {
  const docUrl = String(story.full_story_link || '').trim();

  if (!docUrl) throw new Error('Story thiếu FULL_STORY_LINK (cột E) — không biết lấy nội dung truyện');

  const cover = ensureCoverImage(config, story.id, story.image_prompt);
  const built = buildStoryFromDoc(fetchDocText(docUrl));

  if (built.parts.length !== config.CMS_EXPECT_PARTS) {
    if (built.parts.length > config.CMS_EXPECT_PARTS) {
      throw new Error('Doc chứa ' + built.parts.length + ' tiêu đề phần (nhiều truyện) — chưa có quy ước chọn truyện nào cho page này');
    }

    throw new Error('Doc có ' + built.parts.length + ' tiêu đề phần — cần đúng ' + config.CMS_EXPECT_PARTS + '. Sửa doc rồi chạy lại.');
  }

  let found = cmsFindStory(config, built.title);
  let createdId = 0;

  if (!found) {
    const imagePath = cmsUploadMedia(config, DriveApp.getFileById(cover.fileId).getBlob(), cover.name);
    const created = cmsCreateStory(config, built.title, built.content, imagePath);

    createdId = created && created.id ? created.id : 0;
    found = cmsFindStory(config, built.title);
  }

  if (!found) {
    if (createdId) cmsDeleteSeries(config, createdId);
    throw new Error('Đã tạo truyện nhưng không đọc lại được trên CMS');
  }

  const partCount = Array.isArray(found.parts) ? found.parts.length : Number(found.parts || 0);
  const status = String(found.status || '').toLowerCase();

  if (partCount !== config.CMS_EXPECT_PARTS || (status && status !== 'published')) {
    if (createdId) cmsDeleteSeries(config, createdId);
    throw new Error('Truyện chưa đủ ' + config.CMS_EXPECT_PARTS + ' phần published (' + partCount + ', ' + status + ') — đã xoá bản vừa tạo');
  }

  const url = found.url || (Array.isArray(found.parts) && found.parts[0] ? found.parts[0].url : '');

  if (!url) throw new Error('Không lấy được link truyện từ CMS');

  return { url: url, title: built.title, cover: cover, parts: partCount };
}
