/**
 * JobStory — JOB=STORY: tạo ảnh bìa + truyện 5 phần trên CMS cho 1 Story,
 * ghi link vào Story!LINK (cột J), rồi xếp việc LINK (PENDING) cho agent làm bằng UI.
 * Không gọi Facebook.
 */

function runStoryJobs(jobs, config, deadline, counts) {
  for (let index = 0; index < jobs.length; index++) {
    const row = jobs[index];

    if (Date.now() > deadline) break;

    markQueueRows([row], 'RUNNING');

    try {
      const result = createStoryForJob(row, config);
      const linked = enqueueLinkJobsForStory(result.storyId);

      row.__status = 'DONE';
      row.__error = '';
      row.__finishedAt = nowText();
      counts.processed++;

      notifyReport('📚 Đã tạo truyện Story ' + result.storyId, [
        'Tiêu đề: ' + String(result.title || '').slice(0, 90),
        result.parts + ' phần · published',
        'Ảnh bìa: ' + result.coverName + (result.coverReused ? ' (dùng lại)' : ' (tạo mới)'),
        result.url,
        linked ? 'Đã xếp ' + linked + ' việc LINK (chờ làm UI)' : 'Chưa có page ACTIVE nào dùng story này'
      ]);
    } catch (error) {
      const message = String(error && error.message ? error.message : error);
      const attempts = (Number(row.attempts) || 0) + 1;

      row.__attempts = attempts;
      row.__finishedAt = nowText();

      if (attempts >= QUEUE_MAX_ATTEMPTS) {
        row.__status = 'ERROR';
        row.__error = message.slice(0, 300);
        counts.errors++;
        telegram('<b>STORY lỗi</b>\nStory ' + escapeHtml(String(row.ref_id || '')) + ': ' + escapeHtml(message.slice(0, 250)));
      } else {
        row.__status = 'PENDING';
        row.__error = message.slice(0, 300);
      }
    }

    saveQueueRows([row]);
  }
}

function createStoryForJob(row, config) {
  const storyId = String(row.ref_id || '').trim();

  if (!storyId) throw new Error('Thiếu REF_ID (Story ID)');

  const story = storyById(storyId);

  if (!story) throw new Error('Không có Story ID ' + storyId);

  const currentLink = String(story.link || '').trim();

  if (currentLink) {
    return {
      storyId: storyId,
      url: currentLink,
      title: String(story.story_sample || '').slice(0, 80),
      coverName: '(đã có link)',
      coverReused: true,
      parts: config.CMS_EXPECT_PARTS
    };
  }

  const ready = ensureStoryReady(config, story);

  updateCell('Story', story.__row, 'LINK', ready.url);

  const check = storyById(storyId);

  if (String((check && check.link) || '').trim() !== ready.url) {
    throw new Error('Đã tạo truyện nhưng ghi/đọc lại cột LINK không khớp');
  }

  return {
    storyId: storyId,
    url: ready.url,
    title: ready.title,
    coverName: ready.cover.name,
    coverReused: ready.cover.reused,
    parts: ready.parts
  };
}
