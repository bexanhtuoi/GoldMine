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
  const caption = String((story && story.caption_facebook) || '').trim();

  const token = pageToken(page, config);
  const blob = DriveApp.getFileById(fileId).getBlob();
  const result = fbPublishReel(config, page.page_id, token, blob, caption, 'PUBLISHED');

  const status = waitPublishStatus(config, result.videoId, token);

  upsertReel(result.videoId, page, 0);

  writeLog('POST', page.id, 'đăng reel', 'OK', 'reel=' + result.videoId + ' publish=' + status.publishStatus + ' length=' + status.length);

  return result.videoId;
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
