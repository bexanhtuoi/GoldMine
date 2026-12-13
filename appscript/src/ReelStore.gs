/**
 * ReelStore — sổ reel ở tầng dữ liệu: tìm theo id Facebook, thêm/cập nhật 1 reel,
 * đếm reel đã đăng trong 24h. Không chứa luồng nghiệp vụ.
 */

function reelRows() {
  return readObjects('Reel');
}

/** Tìm reel theo id Facebook (id nằm trong LINK) */
function reelByFbId(fbId) {
  const needle = String(fbId);

  return reelRows().filter(function (row) {
    return String(row.link || '').indexOf(needle) >= 0;
  })[0] || null;
}

function nextRowId(name) {
  return readObjects(name).reduce(function (top, row) {
    return Math.max(top, Number(row.id) || 0);
  }, 0) + 1;
}

/** Lấy id Facebook từ LINK của reel */
function reelFbId(row) {
  const match = String((row && row.link) || '').match(/(\d{6,})/);
  return match ? match[1] : '';
}

/** Đếm reel đã đăng trong 24h của 1 page (Page.ID) — dựa vào Queue */
function countReels24h(pageId) {
  const since = Date.now() - 24 * 3600 * 1000;

  return readObjects('Queue').filter(function (row) {
    if (String(row.page_id) !== String(pageId)) return false;
    if (String(row.job || '').toUpperCase() !== 'POST') return false;
    if (String(row.status || '').toUpperCase() !== 'DONE') return false;

    const finished = row.finished_at ? new Date(row.finished_at).getTime() : 0;

    return finished > since;
  }).length;
}

/** Upsert 1 reel theo id Facebook. Trả về ID (số thứ tự) của dòng Reel. */
function upsertReel(fbId, page, view, preferredId, postedAt) {
  const found = reelByFbId(fbId);

  if (found) {
    updateCell('Reel', found.__row, 'VIEW', view);
    updateCell('Reel', found.__row, 'LAST_STATIS_AT', nowText());

    if (postedAt) updateCell('Reel', found.__row, 'POSTED_AT', timeText(postedAt));

    return Number(found.id);
  }

  const id = preferredId || nextRowId('Reel');
  const dataCount = reelRows().filter(function (row) { return String(row.link || '').trim(); }).length;
  const rowNumber = dataCount + 2;
  const link = 'https://www.facebook.com/reel/' + fbId;

  sheetByName('Reel').getRange(rowNumber, 1, 1, 7).setValues([[
    id,
    page.id,
    link,
    view,
    false,
    timeText(postedAt),
    nowText()
  ]]);

  writeFormulas('Reel', rowNumber, 8, [[reelStatusFormula(rowNumber)]]);

  return id;
}
