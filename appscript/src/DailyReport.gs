/**
 * DailyReport — báo cáo tổng quan 07:00 hằng ngày: khung giờ, thống kê từng sheet,
 * chi tiết reel đã gắn link 24h, hạn mức theo tài khoản. Chỉ đọc, không ghi dữ liệu.
 */

/** Trigger-safe: báo cáo tổng quan 07:00 hằng ngày — chi tiết từng sheet + hạn mức */
function runDailyReport() {
  withScriptLock(function () {
    try {
      const config = getConfig();
      const tz = config.TZ || 'Asia/Saigon';
      const dateText = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');
      const since = Date.now() - 86400000;
      const threshold = config.thresholdYellow;

      const vias = readObjects('Via');
      const pages = readObjects('Page');
      const stories = readObjects('Story').filter(function (row) { return String(row.id || '').trim(); });
      const reels = readObjects('Reel').filter(function (row) { return String(row.link || '').trim(); });
      const queue = readObjects('Queue');
      const logs = readObjects('Log');

      const activePages = pages.filter(function (row) { return String(row.status || '').toUpperCase() === 'ACTIVE'; });
      const activeVias = vias.filter(function (row) { return String(row.status || '').toUpperCase() === 'ACTIVE'; });

      const isLinked = function (row) { return row.linked === true || String(row.linked).toLowerCase() === 'true'; };
      const linkedReels = reels.filter(isLinked);
      const yellow = reels.filter(function (row) { return !isLinked(row) && Number(row.view || 0) > threshold; });
      const storiesWithLink = stories.filter(function (row) { return String(row.link || '').trim(); });

      const pending = queue.filter(function (row) { return String(row.status || '').toUpperCase() === 'PENDING'; });
      const pendingByJob = {};
      pending.forEach(function (row) {
        const job = String(row.job || '').toUpperCase();
        pendingByJob[job] = (pendingByJob[job] || 0) + 1;
      });

      const done24 = queue.filter(function (row) {
        return String(row.status || '').toUpperCase() === 'DONE' && new Date(row.finished_at || 0).getTime() > since;
      });

      const doneByJob = {};
      done24.forEach(function (row) {
        const job = String(row.job || '').toUpperCase();
        doneByJob[job] = (doneByJob[job] || 0) + 1;
      });

      const err24 = queue.filter(function (row) {
        return String(row.status || '').toUpperCase() === 'ERROR' && new Date(row.finished_at || 0).getTime() > since;
      });

      const logErr = logs.filter(function (row) {
        return String(row.status || '').toUpperCase() === 'ERROR' && new Date(row.timestamps || 0).getTime() > since;
      });

      const viaCount = {};
      const viaActive = {};

      pages.forEach(function (page) {
        const name = String(page.via_name || '—');
        viaCount[name] = (viaCount[name] || 0) + 1;

        if (String(page.status || '').toUpperCase() === 'ACTIVE') viaActive[name] = (viaActive[name] || 0) + 1;
      });

      const bizCount = {};

      pages.forEach(function (page) {
        const name = String(page.bussiness_name || '—');
        bizCount[name] = (bizCount[name] || 0) + 1;
      });

      const windowStart = new Date(Date.now() - 86400000);
      const windowText = Utilities.formatDate(windowStart, tz, 'HH:mm dd/MM') + ' → ' + Utilities.formatDate(new Date(), tz, 'HH:mm dd/MM');

      const lines = [
        '🕒 Khung báo cáo: ' + windowText,
        '',
        '📋 Sheet Via',
        '• Tổng: ' + vias.length + ' · ACTIVE: ' + activeVias.length
      ];

      vias.slice(0, 8).forEach(function (via) {
        const name = String(via.name);
        const total = viaCount[name] || 0;
        const active = viaActive[name] || 0;

        lines.push('   – ' + name + ': ' + total + ' page (' + active + ' ACTIVE)');
      });

      lines.push('');
      lines.push('📋 Sheet Page');
      lines.push('• Tổng: ' + pages.length + ' · ACTIVE: ' + activePages.length);
      lines.push('• Via nắm page: ' + (Object.keys(viaCount).map(function (key) { return key + ' ' + viaCount[key]; }).join(' · ') || '—'));
      lines.push('• Business: ' + (Object.keys(bizCount).map(function (key) { return key + ' ' + bizCount[key]; }).join(' · ') || '—'));

      lines.push('');
      lines.push('📋 Sheet Story');
      lines.push('• Tổng: ' + stories.length + ' · đã có link truyện: ' + storiesWithLink.length + ' · chưa có: ' + (stories.length - storiesWithLink.length));

      lines.push('');
      lines.push('📋 Sheet Reel');
      lines.push('• Tổng: ' + reels.length + ' · đã gắn link: ' + linkedReels.length + ' · chưa gắn: ' + (reels.length - linkedReels.length));
      lines.push('• Reel vàng chưa gắn: ' + yellow.length);

      lines.push('');
      lines.push('📋 Sheet Queue');
      lines.push('• PENDING: ' + pending.length + (Object.keys(pendingByJob).length
        ? ' (' + Object.keys(pendingByJob).map(function (job) { return jobLabel(job) + ' ' + pendingByJob[job]; }).join(' · ') + ')'
        : ''));
      lines.push('• Đã chạy 24h: ' + (Object.keys(doneByJob).map(function (job) {
        return jobLabel(job) + ' ×' + doneByJob[job];
      }).join(' · ') || '—') + ' (tổng ' + done24.length + ' việc)');
      lines.push('• Xong 24h: ' + done24.length + ' · Lỗi 24h: ' + err24.length);

      // Chi tiết reel đã gắn link trong 24h
      const linkedJobs = done24.filter(function (row) {
        return String(row.job || '').toUpperCase() === 'LINK';
      });

      if (linkedJobs.length) {
        const reelById = {};
        reels.forEach(function (reel) { reelById[reelFbId(reel)] = reel; });

        const pageById = {};
        pages.forEach(function (page) { pageById[String(page.id)] = page; });

        lines.push('');
        lines.push('💬 Reel đã gắn link 24h (' + linkedJobs.length + ')');

        linkedJobs.forEach(function (job, index) {
          const reelId = String(job.ref_id || '');
          const reel = reelById[reelId] || {};
          const page = pageById[String(job.page_id)] || {};
          const at = job.finished_at ? new Date(job.finished_at) : null;
          const atText = at && !isNaN(at.getTime()) ? Utilities.formatDate(at, tz, 'HH:mm dd/MM') : '—';

          lines.push('');
          lines.push((index + 1) + ') Page ' + job.page_id + ' · ' + (page.name || '?'));
          lines.push('   🔗 https://www.facebook.com/reel/' + reelId);
          lines.push('   👁 ' + numText(reel.view || 0) + ' view · 🕒 ' + atText);
        });
      }

      lines.push('');
      lines.push('📋 Sheet Log');
      lines.push('• Dòng lỗi 24h: ' + logErr.length);

      lines.push('');
      lines.push('⏱ Hạn mức: ' + Math.round(todayRuntimeSeconds() / 60) + '/90 phút · khung ' + quotaWindowText() + ' (giờ VN, reset 00:00 PT)');

      const dashUrl = dashboardUrl();
      const dashFooter = dashUrl ? '📊 <a href="' + escapeHtml(dashUrl) + '">Mở Dashboard</a>' : '';

      telegramLong('🌅 Báo cáo ngày ' + dateText, lines, dashFooter);
    } catch (error) {
      writeLog('STATS', '', 'báo cáo ngày', 'ERROR', String(error.message).slice(0, 200));
    }
  });
}
