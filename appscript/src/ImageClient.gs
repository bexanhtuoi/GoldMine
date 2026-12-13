/**
 * Ảnh bìa truyện: gọi API ArgoLink rồi lưu Drive thư mục `image/`.
 * Tên file = ID của dòng Story (ví dụ 12.jpg) để lần sau dùng lại, không tạo trùng.
 */

/** Có ảnh bìa của story chưa? Trả file hoặc null */
function findCoverImage(storyId) {
  const folder = folderByName('image');
  const names = ['jpg', 'jpeg', 'png', 'webp'].map(function (ext) { return storyId + '.' + ext; });
  const files = folder.getFiles();

  while (files.hasNext()) {
    const file = files.next();

    if (names.indexOf(file.getName()) >= 0) return file;
  }

  return null;
}

/**
 * Bảo đảm có ảnh bìa: dùng lại nếu đã có, chưa có thì tạo (thử 3 lần, nghỉ tăng dần).
 * Ảnh có thể mất 30s–2 phút, có thể lỗi mạng -> gọi lại được, không tạo file trùng.
 */
function ensureCoverImage(config, storyId, prompt) {
  const existing = findCoverImage(storyId);

  if (existing) return { fileId: existing.getId(), name: existing.getName(), reused: true };

  if (!prompt || !String(prompt).trim()) throw new Error('Story thiếu IMAGE_PROMPT (cột I)');

  const key = getToken('IMAGE_API_KEY');
  if (!key) throw new Error('Thiếu IMAGE_API_KEY trong tab ENV');

  const blob = requestCoverImage(config, key, prompt, storyId);
  const file = folderByName('image').createFile(blob.setName(storyId + imageExtension(blob)));

  return { fileId: file.getId(), name: file.getName(), reused: false };
}

/** Gọi API ảnh; lỗi thì thử lại, tối đa 3 lần */
function requestCoverImage(config, key, prompt, storyId) {
  let lastError = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const body = fetchJson(config.IMAGE_API_BASE + '/images/generations', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + key },
        payload: JSON.stringify({
          model: config.IMAGE_MODEL,
          prompt: prompt,
          aspect_ratio: config.IMAGE_ASPECT_RATIO,
          resolution: config.IMAGE_RESOLUTION,
          n: 1,
          response_format: 'url',
          output_format: 'jpeg'
        })
      });

      return downloadCover(body, storyId);
    } catch (error) {
      lastError = error;
      Utilities.sleep(5000 * attempt);
    }
  }

  throw new Error('Tạo ảnh thất bại sau 3 lần: ' + String(lastError && lastError.message).slice(0, 150));
}

function downloadCover(body, storyId) {
  const item = body && body.data && body.data[0];

  if (!item) throw new Error('API ảnh không trả data');

  if (item.b64_json) return Utilities.newBlob(Utilities.base64Decode(item.b64_json), 'image/png', storyId);

  if (!item.url) throw new Error('API ảnh không trả url/b64_json');

  const response = UrlFetchApp.fetch(item.url, { muteHttpExceptions: true });

  if (response.getResponseCode() !== 200) throw new Error('Tải ảnh từ URL lỗi ' + response.getResponseCode());

  return response.getBlob();
}

function imageExtension(blob) {
  const type = String(blob.getContentType() || '').toLowerCase();

  if (type.indexOf('jpeg') >= 0) return '.jpg';
  if (type.indexOf('webp') >= 0) return '.webp';

  return '.png';
}
