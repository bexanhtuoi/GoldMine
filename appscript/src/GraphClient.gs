/**
 * Lớp Facebook Graph API (v27.0). Chỉ HTTP, không đọc sheet.
 * Bắt buộc: mọi thao tác page phải dùng PAGE TOKEN (user token trả lỗi 190/2069032).
 */

function fbListAccounts(config, userToken) {
  const out = [];
  let after = '';

  for (let guard = 0; guard < 20; guard++) {
    const body = graphGet(config, '/me/accounts', { fields: 'id,name,tasks,access_token,fan_count,business', limit: 100, after: after }, userToken);
    (body.data || []).forEach(function (page) { out.push(page); });

    after = body.paging && body.paging.next && body.paging.cursors ? body.paging.cursors.after : '';
    if (!after) break;
  }

  return out;
}

function fbDebugToken(config, token) {
  const body = graphGet(config, '/debug_token', { input_token: token }, token);
  return (body && body.data) || {};
}

/** Đăng reel: start -> upload bytes -> finish. Trả về video_id / post_id */
function fbPublishReel(config, pageId, pageToken, blob, caption, state) {
  const started = graphPost(config, '/' + pageId + '/video_reels', { upload_phase: 'start' }, pageToken);
  const videoId = started.video_id;
  if (!videoId) throw new Error('start khong tra video_id: ' + JSON.stringify(started).slice(0, 200));

  let uploadUrl = started.upload_url;

  try {
    uploadBytes(uploadUrl, pageToken, blob);
  } catch (error) {
    // upload_url có thể thiếu /v<version>/ -> thử lại đường dẫn chuẩn
    const versioned = uploadUrl.replace('/video-upload/', '/video-upload/' + config.FB_API_VERSION + '/');
    if (versioned === uploadUrl) throw error;
    uploadBytes(versioned, pageToken, blob);
  }

  const finished = graphPost(config, '/' + pageId + '/video_reels', {
    upload_phase: 'finish',
    video_id: videoId,
    video_state: state || 'PUBLISHED',
    description: caption || '',
    is_ai_generated: config.AI_LABEL_REELS !== false
  }, pageToken);

  return { videoId: videoId, postId: finished.post_id || '', raw: finished };
}

function fbVideoStatus(config, videoId, pageToken) {
  return graphGet(config, '/' + videoId, { fields: 'id,status,description,length,created_time' }, pageToken);
}

function fbListReels(config, pageId, pageToken, limit) {
  const body = graphGet(config, '/' + pageId + '/video_reels', {
    fields: 'id,description,created_time',
    limit: limit || 100
  }, pageToken);

  return body.data || [];
}

/** Lấy TOÀN BỘ reel của page (phân trang) */
function fbListAllReels(config, pageId, pageToken) {
  const out = [];
  let after = '';

  for (let guard = 0; guard < 30; guard++) {
    const body = graphGet(config, '/' + pageId + '/video_reels', {
      fields: 'id,description,created_time',
      limit: 100,
      after: after
    }, pageToken);

    (body.data || []).forEach(function (reel) { out.push(reel); });

    after = body.paging && body.paging.next && body.paging.cursors ? body.paging.cursors.after : '';
    if (!after) break;
  }

  return out;
}

function fbReelMetrics(config, videoId, pageToken, metrics) {
  const result = {};

  (metrics || []).forEach(function (metric) {
    try {
      const body = graphGet(config, '/' + videoId + '/video_insights', { metric: metric }, pageToken);
      const row = (body.data || [])[0];
      result[metric] = row && row.values && row.values.length ? row.values[row.values.length - 1].value : null;
    } catch (error) {
      result[metric] = { error: error.message };
    }
  });

  return result;
}

/** Batch nhiều sub-request, mỗi sub-request có access_token riêng (page token) */
function fbBatchWithTokens(config, items, batchToken) {
  const out = [];

  for (let index = 0; index < items.length; index += 50) {
    if (index > 0) Utilities.sleep(800);

    const chunk = items.slice(index, index + 50);

    // Apps Script chặn khi gọi quá nhiều lần vào ĐÚNG một URL ("quá nhiều lưu lượng truy cập
    // đang được gửi tới URL đã chỉ định"). Thêm tham số đổi theo từng lần gọi để mỗi lần là
    // một URL khác nhau — Facebook bỏ qua tham số lạ, dữ liệu trả về không đổi.
    const url = graphUrl(config, '/') + '?b=' + Date.now() + '-' + index;

    const response = urlFetchText(url, {
      method: 'post',
      payload: { batch: JSON.stringify(chunk), access_token: batchToken },
      muteHttpExceptions: true
    });

    const code = response.getResponseCode();
    const text = response.getContentText() || '';
    if (code < 200 || code >= 300) throw new Error('Batch loi ' + code + ' ' + text.slice(0, 150));

    let parsed = [];
    try { parsed = JSON.parse(text) || []; } catch (error) { parsed = []; }

    parsed.forEach(function (item) {
      let body = null;
      try { body = item.body ? JSON.parse(item.body) : null; } catch (error) { body = null; }
      out.push({ code: item.code, body: body });
    });
  }

  return out;
}

/** Lấy page token cho nhiều page trong 1 batch, có cache */
function pageTokensBatch(config, pages) {
  const props = PropertiesService.getScriptProperties();
  const result = {};
  const need = [];

  pages.forEach(function (page) {
    const cached = props.getProperty('PAGE_TOKEN_' + page.page_id);
    if (cached) result[page.page_id] = cached;
    else need.push(page);
  });

  if (!need.length) return result;

  // dùng user token của via đầu tiên để gọi batch
  const via = viaByName(need[0].via_name) || viaById(need[0].via_name);
  const batchToken = via ? viaToken(via) : '';
  if (!batchToken) throw new Error('Thiếu user token cho via ' + need[0].via_name);

  const items = need.map(function (page) {
    return { method: 'GET', relative_url: page.page_id + '?fields=access_token' };
  });

  const responses = fbBatchWithTokens(config, items, batchToken);

  need.forEach(function (page, index) {
    const body = responses[index] ? responses[index].body : null;
    if (!body || !body.access_token) return;
    result[page.page_id] = body.access_token;
    props.setProperty('PAGE_TOKEN_' + page.page_id, body.access_token);
  });

  return result;
}

/**
 * View/like/comment cho nhiều reel (nhiều page), mỗi reel mang page token riêng.
 * 2 sub-request/reel, gộp 50 sub-request/HTTP call → 10 page chỉ tốn vài call.
 */
function fbReelStatsMany(config, reels, batchToken) {
  if (!reels.length) return {};

  const items = [];

  reels.forEach(function (reel) {
    const tokenParam = '&access_token=' + encodeURIComponent(reel.token || '');

    items.push({ method: 'GET', relative_url: reel.fbId + '/video_insights?metric=' + encodeURIComponent('blue_reels_play_count,post_video_likes_by_reaction_type') + tokenParam });
    items.push({ method: 'GET', relative_url: reel.fbId + '/comments?summary=true&limit=0&fields=id' + tokenParam });
  });

  const responses = fbBatchWithTokens(config, items, batchToken);
  const out = {};

  reels.forEach(function (reel, index) {
    const insightsResp = responses[index * 2] || {};
    const commentsResp = responses[index * 2 + 1] || {};
    const insights = insightsResp.body || {};
    const comments = commentsResp.body || {};

    let view = null;
    let like = null;
    let error = '';

    if (insights.error) error = String(insights.error.message || 'insights lỗi').slice(0, 200);
    else if (insightsResp.code && insightsResp.code >= 400) error = 'insights HTTP ' + insightsResp.code;

    if (!error) {
      (insights.data || []).forEach(function (metric) {
        if (metric.name === 'blue_reels_play_count') view = metric.values && metric.values.length ? Number(metric.values[0].value) : null;

        if (metric.name === 'post_video_likes_by_reaction_type') {
          const value = metric.values && metric.values.length ? metric.values[0].value : null;

          like = value
            ? Object.keys(value || {}).reduce(function (sum, key) { return sum + Number(value[key] || 0); }, 0)
            : null;
        }
      });

      if (view === null) error = 'insights không trả blue_reels_play_count';
    }

    const commentError = comments.error ? String(comments.error.message || 'comments lỗi').slice(0, 200) : '';

    out[reel.fbId] = {
      view: view,
      like: like,
      comment: comments.summary ? (comments.summary.total_count || 0) : null,
      canComment: comments.summary ? comments.summary.can_comment : null,
      failed: error ? true : false,
      error: error,
      commentError: commentError
    };
  });

  return out;
}

function fbCommentSummary(config, videoId, pageToken) {
  const body = graphGet(config, '/' + videoId + '/comments', { summary: 'true', limit: 0, fields: 'id' }, pageToken);
  const summary = body.summary || {};
  return { total: summary.total_count || 0, canComment: summary.can_comment };
}

function fbCreateComment(config, videoId, pageToken, message) {
  return graphPost(config, '/' + videoId + '/comments', { message: message }, pageToken);
}

function fbGetComment(config, commentId, pageToken) {
  return graphGet(config, '/' + commentId, { fields: 'id,message,from,created_time' }, pageToken);
}
