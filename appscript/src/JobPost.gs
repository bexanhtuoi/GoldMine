/**
 * POST: đăng reel đã cắt sẵn (Drive) lên page.
 * Queue quy ước: JOB=POST · REF_ID = id file video trên Drive · caption lấy từ Story.CAPTION_FACEBOOK.
 * Chưa có worker cắt video nên hiện chưa có dòng POST nào được tạo.
 */

/** Đăng 1 reel theo dòng queue. Trả về id reel Facebook. */
function publishQueuedReel(row, config) {
  const fileId = String(row.ref_id || '').trim();
  const page = pageById(row.page_id);

  if (!fileId) throw new Error('Thiếu REF_ID (id file video trên Drive)');
  if (!page) throw new Error('Không có PAGE_ID ' + row.page_id);

  const posted24h = countReels24h(page.id);

  if (posted24h >= config.reelDailyLimit) throw new Error('Chạm trần ' + posted24h + '/' + config.reelDailyLimit + ' reel mỗi 24h');

  const story = storyByPage(page);
  const caption = captionForPost(story && story.caption_facebook);

  if (!caption) throw new Error('Story ' + page.story_id + ' không có CAPTION_FACEBOOK để đăng');

  const token = pageToken(page, config);
  const blob = DriveApp.getFileById(fileId).getBlob();
  const result = fbPublishReel(config, page.page_id, token, blob, caption, 'PUBLISHED');

  const status = waitPublishStatus(config, result.videoId, token);

  upsertReel(result.videoId, page, 0);

  writeLog('POST', page.id, 'đăng reel', 'OK', 'reel=' + result.videoId + ' publish=' + status.publishStatus + ' length=' + status.length);

  return result.videoId;
}

/**
 * Caption để đăng: bỏ header "PART 1" ở đầu, cắt từ dòng hook "🔥 PART 2 IS READY…".
 * Dòng hook được GIỮ LẠI làm câu kết; mọi thứ bên dưới (CTA + toàn bộ phần 2) bị bỏ.
 */
function captionForPost(raw) {
  const lines = String(raw || '').split(/\r?\n/);
  const kept = [];
  let started = false;
  let seen = 0;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const value = line.trim();

    if (value) seen++;

    if (isPartOneHeader(value, seen, started)) continue;

    if (isCaptionCutLine(value)) {
      if (isCaptionHook(value)) kept.push(line.replace(/\s+$/, ''));

      break;
    }

    if (!value && !started) continue;

    started = true;
    kept.push(line.replace(/\s+$/, ''));
  }

  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();

  return kept.join('\n');
}

/** Dòng hook giữ lại làm câu kết: "🔥 PART 2 IS READY!…" */
function isCaptionHook(value) {
  return /\b(PART|CHAPTER)\s*2\s*(IS\s+)?(READY|HERE|OUT)\b/i.test(value);
}

/** Header phần 1 ở đầu caption: "PART 1", "PART 1:", "CHAPTER 1: Tên" */
function isPartOneHeader(value, seen, started) {
  if (started || seen > 2 || !value || value.length > 120) return false;

  return /^(PART|CHAPTER)\s*1\s*([:\-–—].*)?$/i.test(value);
}

/** Dòng mở đầu khối kêu gọi phần 2 -> cắt từ đây trở đi */
function isCaptionCutLine(value) {
  if (!value) return false;

  const markers = [
    /^[^\p{L}\p{N}]{0,3}\s*(PART|CHAPTER)\s*2\b/iu,
    /^[^\p{L}\p{N}]{0,3}\s*NEXT\s+PART\b/iu,
    /\bPART\s*2\s*(IS\s+)?(READY|HERE|OUT)\b/i,
    /\b(FULL|WHOLE)\s+STORY\s+(IS\s+)?(IN|BELOW|HERE)\b/i,
    /\bREAD\s+(THE\s+)?(MORE|REST|NEXT)\b/i,
    /\bLINK\s+(IS\s+)?IN\s+(THE\s+|MY\s+)?(FIRST\s+)?COMMENT/i
  ];

  return markers.some(function (pattern) { return pattern.test(value); });
}

/**
 * Quét thư mục `video/` để lập danh sách đăng: tên file phải là `<STORY_ID>.mp4`.
 * Bỏ qua page chưa có video, page đã đăng, page đang có việc POST.
 */
function postQueuePlan() {
  const videoFiles = listFiles(folderByName('video'));
  const byStory = {};

  videoFiles.forEach(function (file) {
    const found = String(file.name).match(/^(\d+)\.mp4$/i);

    if (found) byStory[String(Number(found[1]))] = file;
  });

  const queue = readObjects('Queue');
  const busy = {};
  const done = {};

  queue.forEach(function (row) {
    if (String(row.job || '').toUpperCase() !== 'POST') return;

    const pageId = String(row.page_id || '').trim();
    const status = String(row.status || '').toUpperCase();

    if (status === 'PENDING' || status === 'RUNNING') busy[pageId] = true;

    if (status === 'DONE') done[pageId] = true;
  });

  const plan = [];
  const skipped = [];

  pageRows(true).forEach(function (page) {
    const storyId = String(page.story_id || page.id || '').trim();
    const file = byStory[storyId];
    const pageId = String(page.page_id || '').trim();

    if (!file) {
      skipped.push(page.name + ': chưa có video ' + storyId + '.mp4');
      return;
    }

    if (done[pageId]) {
      skipped.push(page.name + ': đã đăng rồi');
      return;
    }

    if (busy[pageId]) {
      skipped.push(page.name + ': đang có việc POST trong Queue');
      return;
    }

    plan.push({
      pageId: page.id,
      name: String(page.name || page.id),
      refId: file.id,
      file: file.name,
      mb: Math.round((Number(file.size) || 0) / 1048576)
    });
  });

  return { plan: plan, skipped: skipped, videos: videoFiles.length };
}

/** Chờ Facebook xử lý xong (tối đa ~25s) rồi đọc lại trạng thái thật */
function waitPublishStatus(config, videoId, token) {
  let body = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    body = fbVideoStatus(config, videoId, token);

    const phase = (body && body.status) || {};
    const publishStatus = (phase.publishing_phase && phase.publishing_phase.publish_status) || '';

    if (publishStatus === 'published' || phase.video_status === 'ready') break;

    Utilities.sleep(5000);
  }

  const phase = (body && body.status) || {};

  return {
    publishStatus: (phase.publishing_phase && phase.publishing_phase.publish_status) || '',
    length: body ? body.length : ''
  };
}

/**
 * Chạy việc JOB=POST trong queue: publish reel đã cắt sẵn trên Drive, ghi lại
 * trạng thái từng dòng và báo Telegram khi xong.
 */

/** POST: đăng reel đã cắt sẵn, tuần tự và giãn cách */
function runPostJobs(jobs, config, deadline, counts) {
  const spacingMs = postSpacingMs(config);

  for (let index = 0; index < jobs.length; index++) {
    const row = jobs[index];

    if (Date.now() > deadline) break;

    if (waitingForSpacing(spacingMs)) {
      counts.note = 'Đăng cách nhau ' + Math.round(spacingMs / 60000) + ' phút — chờ lượt sau';
      break;
    }

    markQueueRows([row], 'RUNNING');

    try {
      const videoId = publishQueuedReel(row, config);

      row.__status = 'DONE';
      row.__error = '';
      row.__finishedAt = nowText();
      counts.processed++;
      setLastPostAt(Date.now());
      writeLog('POST', row.page_id, 'đăng reel', 'OK', 'video=' + videoId);

      notifyReport('✅ Đăng reel xong', [
        'Page ' + row.page_id,
        'Reel: https://www.facebook.com/reel/' + videoId
      ]);
    } catch (error) {
      row.__status = 'ERROR';
      row.__error = String(error.message).slice(0, 300);
      row.__attempts = (Number(row.attempts) || 0) + 1;
      row.__finishedAt = nowText();
      counts.errors++;
      writeLog('POST', row.page_id, 'đăng reel', 'ERROR', String(error.message).slice(0, 200));
    }

    saveQueueRows([row]);
    Utilities.sleep(1000);
  }
}

/** Giãn cách đăng reel (ms) theo config */
function postSpacingMs(config) {
  const minutes = Number(config.POST_SPACING_MINUTES);

  return (isNaN(minutes) || minutes <= 0 ? 2 : minutes) * 60000;
}

/** Lần đăng reel gần nhất (ms), lưu trong Script Properties */
function lastPostAt() {
  const value = PropertiesService.getScriptProperties().getProperty('POST_LAST_AT');

  return Number(value) || 0;
}

function setLastPostAt(millis) {
  PropertiesService.getScriptProperties().setProperty('POST_LAST_AT', String(millis));
}

/** Còn trong khoảng giãn cách thì chưa đăng lượt này */
function waitingForSpacing(spacingMs) {
  const last = lastPostAt();

  return last > 0 && Date.now() - last < spacingMs;
}

/** Trigger-safe: chỉ đăng reel, mỗi lượt 1 cái. Không có việc POST thì thoát ngay. */
function runPostTrigger() {
  const pending = queueRows('PENDING').filter(function (row) {
    return String(row.job || '').toUpperCase() === 'POST';
  });

  if (!pending.length) return;

  if (waitingForSpacing(postSpacingMs(getConfig()))) return;

  withScriptLock(function () {
    try {
      const config = getConfig();
      const deadline = Date.now() + 60000;
      const counts = { processed: 0, errors: 0, note: '' };

      runPostJobs(pending.slice(0, 1), config, deadline, counts);

      writeLog('POST', '', 'đăng theo lượt', counts.errors ? 'ERROR' : 'OK', 'dang=' + counts.processed + ' · loi=' + counts.errors + (counts.note ? ' · ' + counts.note : ''));
    } catch (error) {
      writeLog('POST', '', 'đăng theo lượt', 'ERROR', String(error.message).slice(0, 200));
    }
  });
}

/** Dữ liệu cho popup chọn page để đăng */
function postPickerData() {
  const plan = withScriptLock(function () { return postQueuePlan(); });
  const config = getConfig();

  if (!plan) return { pages: [], spacing: Number(config.POST_SPACING_MINUTES) || 2, lastPost: '', error: 'Đang bận, thử lại sau.' };

  const last = lastPostAt();

  return {
    pages: plan.plan,
    skipped: plan.skipped,
    videos: plan.videos,
    spacing: Number(config.POST_SPACING_MINUTES) || 2,
    lastPost: last ? Utilities.formatDate(new Date(last), config.TZ || 'Asia/Saigon', 'HH:mm dd/MM') : '',
    error: plan.videos ? '' : 'Thư mục video/ trống hoặc tên file không phải <ID>.mp4'
  };
}

/** Nhận danh sách page đã tick trong popup -> xếp Queue */
function enqueuePostSelection(items, spacing) {
  const picked = (items || []).filter(function (item) { return item && item.pageId && item.refId; });

  if (!picked.length) throw new Error('Chưa chọn page nào');

  const minutes = Number(spacing);

  if (!isNaN(minutes) && minutes > 0) setConfigValue('POST_SPACING_MINUTES', minutes);

  const queued = enqueueJob('POST', picked.map(function (item) {
    return { pageId: item.pageId, refId: item.refId };
  }));

  writeLog('POST', '', 'chọn tay trên popup', 'OK', 'chon=' + picked.length + ' · xep=' + queued + ' · gian_cach=' + minutes + 'p');

  return { queued: queued, picked: picked.length };
}
