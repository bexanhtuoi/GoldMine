/**
 * PageService — truy vấn page: danh sách page (lọc ACTIVE), tìm theo Page.ID.
 */

function pageRows(onlyActive) {
  return readObjects('Page').filter(function (row) {
    if (!String(row.page_id || '').trim()) return false;
    if (!onlyActive) return true;

    return String(row.status).trim().toUpperCase() === 'ACTIVE';
  });
}

function pageById(id) {
  return readObjects('Page').filter(function (row) { return String(row.id) === String(id); })[0] || null;
}
