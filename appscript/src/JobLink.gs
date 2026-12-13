/**
 * JobLink — chạy việc JOB=LINK: với mỗi reel, chuẩn bị truyện (ảnh + CMS + cột J
 * nếu chưa có) rồi comment dưới tên page; lỗi tạm thời thì trả PENDING để chạy lại.
 */

/** Cộng dồn reel của 1 page vào sổ dùng chung (dữ liệu view đã đo sẵn) */
function runLinkJobs(jobs, config, deadline, ledger, counts) {
  for (let index = 0; index < jobs.length; index++) {
    const row = jobs[index];

    if (Date.now() > deadline) break;

    markQueueRows([row], 'RUNNING');

    try {
      const result = commentStoryOnReel(row, config);
      const reel = reelByFbId(row.ref_id) || {};

      row.__status = 'DONE';
      row.__error = '';
      row.__finishedAt = nowText();
      counts.processed++;
      markReelLinked(ledger, row.ref_id);
      writeLog('LINK', row.page_id, 'comment', 'OK', 'reel=' + row.ref_id + ' · comment=' + result.id);

      notifyReport('💬 Đã gắn link truyện', [
        'Page ' + row.page_id + ' · ' + (result.pageName || ''),
        'Reel: https://www.facebook.com/reel/' + row.ref_id,
        'View hiện tại: ' + numText(reel.view || 0),
        'Comment ID: ' + result.id,
        'Link truyện: ' + result.storyLink
      ]);
    } catch (error) {
      const message = String(error.message);

      row.__status = 'ERROR';
      row.__error = message.slice(0, 300);
      row.__attempts = (Number(row.attempts) || 0) + 1;
      row.__finishedAt = nowText();
      counts.errors++;
      writeLog('LINK', row.page_id, 'comment', 'ERROR', message.slice(0, 200));
    }

    saveQueueRows([row]);
    Utilities.sleep(1000);
  }
}
