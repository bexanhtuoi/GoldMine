/**
 * QueueNotify — câu chữ cho báo cáo: nhãn job, số có dấu chấm, lỗi thân thiện,
 * và tin Telegram tổng kết một lượt chạy queue.
 */

const JOB_LABELS = {
  ADD_REEL: 'Thêm reel',
  STATS: 'Thống kê',
  LINK: 'Gắn link',
  POST: 'Đăng bài',
  REUP: 'Reup'
};

/** Các reel đang đủ điều kiện vàng mà chưa gắn link */

/** Báo cáo 1 lượt chạy queue qua Telegram */
function notifyQueueRun(rows, remaining, elapsedMs, pendingByJob) {
  const done = rows.filter(function (row) { return row.__status === 'DONE'; });
  const failed = rows.filter(function (row) { return row.__status === 'ERROR'; });

  if (!done.length && !failed.length) return;

  const config = getConfig();
  const dateText = Utilities.formatDate(new Date(), config.TZ || 'Asia/Saigon', 'dd/MM/yyyy HH:mm:ss');
  const seconds = Math.round((elapsedMs || 0) / 1000);

  const ran = [];

  ['ADD_REEL', 'STATS', 'LINK', 'POST', 'REUP'].forEach(function (job) {
    const total = countJob(done, job) + countJob(failed, job);

    if (total) ran.push(jobLabel(job) + ' ×' + total);
  });

  const lines = [
    '🕒 ' + dateText,
    '• Đã chạy: ' + (ran.join(' · ') || '—'),
    '• Thời gian chạy: ' + seconds + ' giây',
    '• Số lượng: ' + (done.length + failed.length) + ' việc',
    '• Đã xong: ' + done.length,
    '• Lỗi: ' + failed.length
  ];

  const yellow = openYellowReels(config);

  lines.push('• Reel vàng chưa gắn (toàn sổ): ' + yellow.length);

  yellow.slice(0, 5).forEach(function (row) {
    lines.push('   – Page ' + row.page_id + ' · ' + reelFbId(row) + ' · ' + numText(row.view) + ' view');
  });

  if (failed.length) {
    lines.push('');
    lines.push('Chi tiết lỗi:');

    failed.slice(0, 5).forEach(function (row) {
      lines.push('• Page ' + row.page_id + ' (' + jobLabel(row.job) + '): ' + friendlyError(row.__error));
    });

    if (failed.length > 5) lines.push('… và ' + (failed.length - 5) + ' việc lỗi khác (xem tab Queue)');
  }

  const pending = [];

  ['ADD_REEL', 'STATS', 'LINK', 'POST', 'REUP'].forEach(function (job) {
    const count = Number((pendingByJob || {})[job] || 0);

    if (count) pending.push(jobLabel(job) + ': ' + count);
  });

  lines.push('');

  if (pending.length) {
    lines.push('Còn PENDING:');
    pending.forEach(function (line) { lines.push('• ' + line + ' việc'); });
  } else {
    lines.push('Không còn việc nào trong hàng đợi.');
  }

  telegram('Dạ em báo cáo anh:\n\n<b>📦 Hàng đợi vừa hoàn thành</b>\n\n' + escapeHtml(lines.join('\n')));
}

function countJob(rows, job) {
  return rows.filter(function (row) { return String(row.job || '').toUpperCase() === job; }).length;
}

function jobLabel(job) {
  return JOB_LABELS[String(job || '').toUpperCase()] || String(job || '');
}

/** Số kiểu Việt Nam: 1499 -> 1.499 */
function numText(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Dịch lỗi kỹ thuật sang câu dễ hiểu cho tin Telegram */
function friendlyError(message) {
  const text = String(message || '');

  if (text.indexOf('API access blocked') >= 0) return 'token/app bị Facebook chặn — cần lấy lại token';
  if (text.indexOf('Cannot call API for app') >= 0) return 'page token cũ, đã tự xoá cache — lượt sau chạy lại';
  if (text.indexOf('quá nhiều lưu lượng') >= 0) return 'Facebook chặn tạm do gọi nhanh, sẽ tự chạy lại';
  if (text.indexOf('Không có PAGE_ID') >= 0) return 'page chưa có PAGE_ID trong tab Page';
  if (text.indexOf('Không lấy được danh sách reel') >= 0) return 'không lấy được danh sách reel';

  return text.slice(0, 120);
}
