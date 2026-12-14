/**
 * ReelLedger — sổ Reel/Stats dùng chung 1 lượt chạy: cộng dồn reel đo được,
 * ghi 1 lần cuối lượt, đánh lại ID theo thứ tự hiển thị, gắn công thức STATUS.
 */

function applyPageReels(entry, stats, ledger) {
  const row = entry.row;
  const now = nowText();
  const mode = row.__mode;
  let added = 0;
  let failed = 0;
  let lastError = '';

  entry.reels.forEach(function (reel) {
    const fbId = String(reel.id);
    const metrics = stats[fbId] || {};
    const hasView = typeof metrics.view === 'number' && isFinite(metrics.view);

    // Insights lỗi/không trả view -> KHÔNG ghi đè số cũ, không tạo dòng Stats rỗng
    if (metrics.failed || !hasView) {
      failed++;
      lastError = metrics.error || lastError;
      return;
    }

    const view = metrics.view;
    const old = ledger.byFbId[fbId];
    let isNew = false;

    if (old) {
      old.view = view;
      old.last_statis_at = now;

      if (reel.created_time) old.posted_at = timeText(reel.created_time);

      ledger.dirty = true;
      ledger.updated++;
    } else {
      const created = {
        page_id: row.page_id,
        link: 'https://www.facebook.com/reel/' + fbId,
        view: view,
        linked: false,
        posted_at: timeText(reel.created_time),
        last_statis_at: now
      };

      ledger.reels.push(created);
      ledger.byFbId[fbId] = created;
      ledger.dirty = true;
      added++;
      isNew = true;
      ledger.added++;
    }

    if (mode !== 'STATS' && !isNew) return;

    ledger.statsRows.push([
      ledger.nextStatsId++,
      row.page_id,
      fbId,
      view,
      metrics.like === null || metrics.like === undefined ? '' : metrics.like,
      metrics.comment === null || metrics.comment === undefined ? '' : metrics.comment,
      '',
      now
    ]);
  });

  return { reels: entry.reels.length, added: added, failed: failed, error: lastError };
}

/** LINK: comment link truyện vào từng reel, tuần tự để giãn cách */
function markReelLinked(ledger, fbId) {
  const reel = ledger.byFbId[String(fbId)];

  if (!reel) return;

  reel.linked = true;
  ledger.dirty = true;
}

/** Sổ Reel/Stats dùng chung cho cả lượt chạy: đọc 1 lần, ghi 1 lần */
function createReelLedger() {
  const reels = readObjects('Reel').filter(function (row) { return String(row.link || '').trim(); });
  const byFbId = {};

  reels.forEach(function (row) {
    const fbId = reelFbId(row);

    if (fbId) byFbId[fbId] = row;
  });

  return {
    reels: reels,
    existingCount: reels.length,
    byFbId: byFbId,
    nextStatsId: maxIdOf(readObjects('Stats')) + 1,
    statsRows: [],
    added: 0,
    updated: 0,
    dirty: false
  };
}

function maxIdOf(rows) {
  return rows.reduce(function (top, row) { return Math.max(top, Number(row.id) || 0); }, 0);
}

/** Ghi Stats mới + ghi lại bảng Reel (giữ ID cũ để Stats không lệch) */
function flushReelLedger(ledger) {
  if (ledger.statsRows.length) {
    writeBlock('Stats', sheetByName('Stats').getLastRow() + 1, ledger.statsRows);
  }

  if (!ledger.dirty) return;

  const sorted = ledger.reels.slice().sort(compareReelRows);

  const values = sorted.map(function (row, index) {
    return [
      index + 1,
      row.page_id,
      row.link,
      row.view,
      row.linked === true || String(row.linked).toLowerCase() === 'true',
      timeText(row.posted_at),
      timeText(row.last_statis_at)
    ];
  });

  const sheet = sheetByName('Reel');

  if (ledger.existingCount > 0) sheet.getRange(2, 1, ledger.existingCount, 8).clearContent();

  writeBlock('Reel', 2, values);
  writeFormulas('Reel', 2, 8, reelStatusFormulas(values.length));
  applyValidation(sheet, 'Reel');

  writeLog('STATS', '', 'ghi reel', 'OK', 'tong=' + values.length + ' · them=' + ledger.added + ' · capnhat=' + ledger.updated);
}

/** Thứ tự hiển thị: PAGE_ID tăng dần, trong page thì mới nhất trước */
function compareReelRows(a, b) {
  const pageA = Number(a.page_id) || 0;
  const pageB = Number(b.page_id) || 0;

  if (pageA !== pageB) return pageA - pageB;

  return timeOf(b.posted_at) - timeOf(a.posted_at);
}

function timeOf(value) {
  return value ? new Date(value).getTime() || 0 : 0;
}

/** Công thức cột STATUS cho dòng Reel (ngưỡng vàng là > 5000) */
function reelStatusFormula(rowNumber) {
  return '=IF($E' + rowNumber + '=TRUE;"✅";IF(N($D' + rowNumber + ')>5000;"🟡";""))';
}

/** Ngưỡng vàng là > 5000 (đúng 5000 vẫn là chưa lên xu hướng) */
function reelStatusFormulas(count) {
  const rows = [];

  for (let index = 0; index < count; index++) {
    rows.push([reelStatusFormula(index + 2)]);
  }

  return rows;
}
