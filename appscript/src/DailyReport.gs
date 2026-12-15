/**
 * DailyReport — báo cáo tổng quan 07:00 hằng ngày: Page, Story, Reel, Stats, Queue + link Dashboard.
 * Chỉ đọc, không ghi dữ liệu.
 */

function runDailyReport() {
  withScriptLock(function () {
    try {
      sendDailyReport();
    } catch (error) {
      console.error('daily report: ' + String(error && error.message ? error.message : error).slice(0, 200));
    }
  });
}

/** Nội dung báo cáo ngày (gọi trong lock — dùng chung cho trigger 07:00 và job REPORT trong Queue) */
function sendDailyReport() {
      const config = getConfig();
      const tz = config.TZ || 'Asia/Saigon';
      const dateText = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');
      const threshold = config.thresholdYellow;

      const pages = readObjects('Page').filter(hasIdRow);
      const stories = readObjects('Story').filter(hasIdRow);
      const reels = readObjects('Reel').filter(function (row) { return String(row.link || '').trim() !== ''; });
      const stats = readObjects('Stats').filter(function (row) { return String(row.reel_id || '').trim() !== ''; });
      const queue = readObjects('Queue').filter(hasIdRow);

      const activePages = pages.filter(function (page) { return String(page.status || '').toUpperCase() === 'ACTIVE'; }).length;

      const vias = {};
      pages.forEach(function (page) {
        const name = String(page.via_name || '—').trim() || '—';
        vias[name] = (vias[name] || 0) + 1;
      });

      const isLinked = function (row) { return row.linked === true || String(row.linked).toLowerCase() === 'true'; };
      const linkedReels = reels.filter(isLinked);
      const yellowReels = reels.filter(function (row) { return !isLinked(row) && Number(row.view || 0) > threshold; });
      const totalView = reels.reduce(function (sum, row) { return sum + (Number(row.view) || 0); }, 0);

      const storiesLinked = stories.filter(function (row) { return String(row.link || '').trim() !== ''; }).length;
      const storiesReady = stories.filter(function (row) {
        return String(row.full_story_link || '').trim() !== '' &&
          String(row.caption_facebook || '').trim() !== '' &&
          String(row.image_prompt || '').trim() !== '';
      }).length;

      const pending = queue.filter(function (row) { return String(row.status || '').toUpperCase() === 'PENDING'; });
      const pendingByJob = {};
      pending.forEach(function (row) {
        const job = String(row.job || '').toUpperCase();
        pendingByJob[job] = (pendingByJob[job] || 0) + 1;
      });

      const since = Date.now() - 86400000;
      const done24 = queue.filter(function (row) {
        return String(row.status || '').toUpperCase() === 'DONE' && new Date(row.finished_at || 0).getTime() > since;
      }).length;
      const err24 = queue.filter(function (row) {
        return String(row.status || '').toUpperCase() === 'ERROR' && new Date(row.finished_at || 0).getTime() > since;
      }).length;

      const statTimes = stats.map(function (row) { return timeText(row.statis_at); }).filter(Boolean).sort();
      const latestStatsAt = statTimes.length ? statTimes[statTimes.length - 1] : '';

      const lines = [
        '🕒 Cập nhật: ' + Utilities.formatDate(new Date(), tz, 'HH:mm dd/MM/yyyy'),
        '',
        '📄 Page: ' + pages.length + ' · ACTIVE ' + activePages + ' · ' + (Object.keys(vias).map(function (key) { return key + ' ' + vias[key]; }).join(' · ') || '—'),
        '📚 Story: ' + stories.length + ' · có link ' + storiesLinked + ' · đủ dữ liệu ' + storiesReady,
        '🎬 Reel: ' + reels.length + ' · đã gắn link ' + linkedReels.length + ' · vàng ' + yellowReels.length + ' · tổng view ' + numText(totalView),
        '📈 Stats: ' + stats.length + ' dòng' + (latestStatsAt ? ' · mới nhất ' + shortTimeText(latestStatsAt) : ''),
        '',
        '⚙️ Queue: PENDING ' + pending.length + (Object.keys(pendingByJob).length
          ? ' (' + Object.keys(pendingByJob).map(function (job) { return job + ' ' + pendingByJob[job]; }).join(' · ') + ')'
          : '') + ' · DONE 24h ' + done24 + ' · ERROR 24h ' + err24
      ];

      if (yellowReels.length) {
        lines.push('');
        lines.push('🟡 Reel vàng chưa gắn link: ' + yellowReels.length);
        yellowReels.slice(0, 8).forEach(function (row) {
          lines.push('   – ' + String(row.link));
        });
      }

      if (pending.length) {
        lines.push('');
        lines.push('📋 Việc đang chờ:');
        pending.slice(0, 8).forEach(function (row) {
          const job = String(row.job || '').toUpperCase();
          const who = row.ref_id ? 'Story ' + row.ref_id : '';

          lines.push('   – #' + row.id + ' ' + job + (who ? ' · ' + who : ''));
        });
        if (pending.length > 8) lines.push('   … và ' + (pending.length - 8) + ' việc nữa');
      }

      lines.push('');
      lines.push('⏱ Hạn mức: ' + Math.round(todayRuntimeSeconds() / 60) + '/90 phút · khung ' + quotaWindowText() + ' (giờ VN, reset 00:00 PT)');

      const dashUrl = dashboardUrl();
      const footer = dashUrl ? '📊 <a href="' + escapeHtml(dashUrl) + '">Mở Dashboard</a>' : '';

      telegramLong('🌅 Báo cáo ngày ' + dateText, lines, footer);
}

function hasIdRow(row) {
  return String(row.id === undefined || row.id === null ? '' : row.id).trim() !== '';
}
