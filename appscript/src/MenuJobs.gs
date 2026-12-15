/**
 * MenuJobs — lệnh chạy tay trên menu + bản trigger-safe.
 * v3: chỉ điều phối JOB=STORY (ảnh + truyện CMS). LINK/MEASURE do agent làm bằng UI.
 */

/** Story đã đủ dữ liệu (doc + image prompt) mà chưa có LINK */
function storyTasksMissingLink() {
  return readObjects('Story').filter(function (story) {
    const id = String(story.id || '').trim();

    if (!id) return false;
    if (String(story.link || '').trim()) return false;
    if (!String(story.full_story_link || '').trim()) return false;
    if (!String(story.image_prompt || '').trim()) return false;

    return true;
  }).map(function (story) {
    return { refId: String(story.id).trim() };
  });
}

/** Menu: xếp STORY vào Queue cho các Story chưa có link */
function menuEnqueueStories() {
  const result = runWithLock('STORY', function () {
    const tasks = storyTasksMissingLink();

    return {
      total: tasks.length,
      queued: tasks.length ? enqueueJob('STORY', tasks) : 0
    };
  });

  if (!result) return;

  showResult('Tạo truyện cho Story thiếu link', [
    'Story đủ dữ liệu nhưng chưa có LINK: ' + result.total,
    'Đã xếp vào Queue: ' + result.queued + ' (JOB=STORY)',
    'Trigger 5 phút sẽ tự chạy (hoặc bấm "Chạy Queue").'
  ]);
}

/** Nút chạy queue ngay (không chờ trigger) */
function menuRunQueue() {
  const result = runWithLock('STORY', jobProcessQueue);

  if (!result) return;

  showResult('Chạy Queue', [
    'Đã xử lý: ' + (result.processed || 0),
    'Lỗi: ' + (result.errors || 0),
    'Còn chờ: ' + (result.remaining || 0),
    result.note || ''
  ]);
}

/** Chạy 1 hàm dưới lock, dùng được cả trong trigger (không mở popup) */
function withScriptLock(fn) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) return null;

  const started = Date.now();

  try {
    ensureAllTabs();
    return fn();
  } finally {
    addRuntime((Date.now() - started) / 1000);
    lock.releaseLock();
  }
}

/**
 * Trigger-safe: chạy Queue 5 phút.
 * Thoát ngay khi không có việc: hết STORY/LINK PENDING, chưa có LINK DONE cần báo Telegram,
 * và không có reel vàng nào cần xếp job (tiết kiệm hạn mức).
 */
function runQueueTrigger() {
  if (!queueColumnsReady()) return;

  let need = false;

  try {
    const state = queueWorkState();
    need = state.storyPending > 0 || state.actionPending > 0 || state.unnotified > 0;

    if (!need) {
      const candidates = collectReelJobCandidates();
      need = candidates.storyIds.length > 0 || candidates.linkIds.length > 0;
    }

    if (!need) need = dailyReupMissingPages().length > 0;
  } catch (error) {
    need = true;
  }

  if (!need) return;

  withScriptLock(function () {
    try {
      jobProcessQueue({ config: getConfig() });
    } catch (error) {
      console.error('queue trigger: ' + String(error && error.message ? error.message : error).slice(0, 200));
    }
  });
}

/** Trigger-safe: dọn dữ liệu cũ hằng ngày (Queue 3 ngày, Stats 30 ngày) */
function runCleanupTrigger() {
  withScriptLock(function () {
    try {
      pruneOldData();
    } catch (error) {
      console.error('cleanup: ' + String(error && error.message ? error.message : error).slice(0, 200));
    }
  });
}
