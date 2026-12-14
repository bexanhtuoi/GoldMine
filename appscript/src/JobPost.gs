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
  const file = DriveApp.getFileById(fileId);
  const isReup = /-reup\.(mp4|mov|m4v)$/i.test(file.getName());
  const caption = captionForPost(story && story.caption_facebook, isReup ? 'reup' : 'post');

  if (!caption) throw new Error('Story ' + page.story_id + ' không có CAPTION_FACEBOOK để đăng');

  const token = pageToken(page, config);
  const blob = file.getBlob();
  const result = fbPublishReel(config, page.page_id, token, blob, caption, 'PUBLISHED');

  const status = waitPublishStatus(config, result.videoId, token);
  const postedAt = nowText();

  upsertReel(result.videoId, page, 0, null, postedAt);

  // ghi mốc đăng vào tab Page để không phụ thuộc Queue (Queue bị dọn sau 3 ngày)
  if (page.__row) updateCell('Page', page.__row, 'POSTED_AT', postedAt);

  writeLog('POST', page.id, isReup ? 'đăng reup' : 'đăng reel', 'OK', 'reel=' + result.videoId + ' publish=' + status.publishStatus + ' length=' + status.length + (isReup ? ' · caption=reup' : ''));

  return result.videoId;
}

/**
 * Caption để đăng: bỏ header "PART 1" ở đầu, GIỮ khối hook + CTA
 * ("🔥 PART 2 IS READY…" và "Still following along?…"),
 * chỉ cắt từ tiêu đề "PART 2:" trở xuống (toàn bộ nội dung phần 2).
 * style = 'reup' -> bỏ luôn khối hook + CTA, chỉ còn nội dung truyện (tránh trùng bản gốc).
 */
function captionForPost(raw, style) {
  const reup = String(style || '').toLowerCase() === 'reup';
  const lines = String(raw || '').split(/\r?\n/);
  const kept = [];
  let started = false;
  let seen = 0;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const value = line.trim();

    if (value) seen++;

    if (isPartOneHeader(value, seen, started)) continue;

    if (isPartTwoStart(value)) break;

    if (reup && isCaptionHookLine(value)) break;

    if (!value && !started) continue;

    started = true;
    kept.push(line.replace(/\s+$/, ''));
  }

  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();

  return kept.join('\n');
}

/** Dòng hook kêu gọi phần 2: "🔥 PART 2 IS READY!…" (khác tiêu đề "PART 2:") */
function isCaptionHookLine(value) {
  return /\b(PART|CHAPTER)\s*(2|TWO)\s*(IS\s+)?(READY|HERE|OUT)\b/i.test(value);
}

/** Header phần 1 ở đầu caption: "PART 1", "PART 1:", "CHAPTER 1: Tên" */
function isPartOneHeader(value, seen, started) {
  if (started || seen > 2 || !value || value.length > 120) return false;

  return /^(PART|CHAPTER)\s*1\s*([:\-–—].*)?$/i.test(value);
}

/**
 * Dòng bắt đầu nội dung phần 2 -> cắt từ đây.
 * Lưu ý: dòng hook "🔥 PART 2 IS READY…" KHÔNG tính là mốc cắt (có IS READY).
 */
function isPartTwoStart(value) {
  if (!value) return false;

  const isHeading = /^[^\p{L}\p{N}]{0,3}\s*(PART|CHAPTER)\s*(2|TWO)\b/iu.test(value);
  const isHook = /\b(PART|CHAPTER)\s*(2|TWO)\s*(IS\s+)?(READY|HERE|OUT)\b/i.test(value);

  if (isHeading && !isHook) return true;

  const fallback = [
    /^[^\p{L}\p{N}]{0,3}\s*NEXT\s+PART\s+(IN|ON|BELOW)\b/iu,
    /\b(FULL|WHOLE)\s+STORY\s+(IS\s+)?(IN|BELOW|HERE)\b/i,
    /\bLINK\s+(IS\s+)?IN\s+(THE\s+|MY\s+)?(FIRST\s+)?COMMENT/i
  ];

  return fallback.some(function (pattern) { return pattern.test(value); });
}

/**
 * Danh sách page kèm trạng thái đăng (cho popup Đăng bài).
 * Queue lưu PAGE_ID = ID nội bộ trong tab Page (1,2,3…) — KHÔNG phải id Facebook.
 */
function postPageList() {
  const videoFolder = folderByName('video');
  const reupFolder = findChildFolder(videoFolder, 'reup');

  const originals = listFiles(videoFolder);
  const reups = reupFolder ? listFiles(reupFolder) : [];
  const byStory = {};

  // bản gốc: "<ID>.mp4"
  originals.forEach(function (file) {
    const found = String(file.name).match(/^(\d+)\.mp4$/i);

    if (found) byStory[String(Number(found[1]))] = Object.assign({ reup: false }, file);
  });

  // bản reup ưu tiên: "<ID>-reup.mp4"
  reups.forEach(function (file) {
    const found = String(file.name).match(/^(\d+)-reup\.mp4$/i);

    if (found) byStory[String(Number(found[1]))] = Object.assign({ reup: true }, file);
  });

  const config = getConfig();
  const tz = config.TZ || 'Asia/Saigon';
  const queue = readObjects('Queue');
  const postedAt = {};
  const waiting = {};

  queue.forEach(function (row) {
    if (String(row.job || '').toUpperCase() !== 'POST') return;

    const pageId = String(row.page_id || '').trim();
    const status = String(row.status || '').toUpperCase();

    if (status === 'PENDING' || status === 'RUNNING') {
      waiting[pageId] = true;
      return;
    }

    if (status !== 'DONE' || !row.finished_at) return;

    const at = new Date(row.finished_at);

    if (isNaN(at.getTime())) return;

    const text = Utilities.formatDate(at, tz, 'HH:mm dd/MM');

    postedAt[pageId] = text;
  });

  const rows = [];

  pageRows(true).forEach(function (page) {
    const pageId = String(page.id || '').trim();
    const storyId = String(page.story_id || page.id || '').trim();
    const file = byStory[storyId];

    // mốc đăng lấy từ tab Page trước (bền), Queue chỉ là dự phòng
    const ownPost = timeText(page.posted_at);

    let status = 'ready';
    let note = '';

    if (ownPost || postedAt[pageId]) status = 'posted';
    else if (waiting[pageId]) {
      status = 'pending';
      note = 'đang chờ trong Queue';
    } else if (!file) {
      status = 'nofile';
      note = 'chưa có video ' + storyId + '.mp4';
    } else if (file.reup) {
      note = 'bản reup';
    }

    rows.push({
      pageId: page.id,
      name: String(page.name || page.id),
      storyId: storyId,
      file: file ? file.name : '',
      refId: file ? file.id : '',
      mb: file ? Math.round((Number(file.size) || 0) / 1048576) : 0,
      reup: !!(file && file.reup),
      status: status,
      postedAt: shortTimeText(ownPost || postedAt[pageId]),
      note: note
    });
  });

  return { rows: rows, videos: originals.length + reups.length };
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

/** POST: đăng reel đã cắt sẵn, tuần tự (mỗi lượt 1 cái do jobProcessQueue giới hạn) */
function runPostJobs(jobs, config, deadline, counts) {
  for (let index = 0; index < jobs.length; index++) {
    const row = jobs[index];

    if (Date.now() > deadline) break;

    markQueueRows([row], 'RUNNING');

    try {
      const videoId = publishQueuedReel(row, config);

      row.__status = 'DONE';
      row.__error = '';
      row.__finishedAt = nowText();
      counts.processed++;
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

/** Dữ liệu cho popup chọn page để đăng */
function postPickerData() {
  const list = withScriptLock(function () { return postPageList(); });

  if (!list) return { rows: [], videos: 0, error: 'Đang bận, thử lại sau.' };

  return {
    rows: list.rows,
    videos: list.videos,
    error: list.videos ? '' : 'Thư mục video/ trống hoặc tên file không phải <ID>.mp4'
  };
}

/** Nhận danh sách page đã tick trong popup -> xếp Queue */
function enqueuePostSelection(items) {
  const picked = (items || []).filter(function (item) { return item && item.pageId && item.refId; });

  if (!picked.length) throw new Error('Chưa chọn page nào');

  const queued = enqueueJob('POST', picked.map(function (item) {
    return { pageId: item.pageId, refId: item.refId };
  }));

  writeLog('POST', '', 'chọn tay trên popup', 'OK', 'chon=' + picked.length + ' · xep=' + queued);

  return { queued: queued, picked: picked.length };
}
