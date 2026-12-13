/**
 * HEALTH: kiểm token từng via + đồng bộ PAGE_ID/FOLLOW vào tab Page.
 */

function jobHealth(ctx) {
  const config = ctx.config;
  const vias = readObjects('Via');
  const report = [];

  // Xoá cache page token: token cũ (app/user khác) gây lỗi "Cannot call API for app ..."
  clearAllPageTokens();

  vias.forEach(function (via) {
    const row = { via: via.id, status: 'OK', pages: 0 };

    try {
      const token = viaToken(via);
      if (!token) throw new Error('Via.TOKEN phải là tên key trong ENV (đang là "' + String(via.token || '') + '")');

      const pages = fbListAccounts(config, token);
      row.pages = pages.length;

      if (!ctx.dryRun) {
        updateCell('Via', via.__row, 'STATUS', 'ACTIVE');
        updateCell('Via', via.__row, 'PAGES_COUNT', pages.length);
        syncPages(pages);
        refreshPagesCount();
      }
    } catch (error) {
      row.status = 'ERROR';
      row.error = error.message;

      if (!ctx.dryRun) updateCell('Via', via.__row, 'STATUS', 'STOPPED');
    }

    report.push(row);
  });

  const summary = report.map(function (row) {
    return row.via + '=' + row.status + '(' + row.pages + ')' + (row.error ? ' ' + row.error : '');
  }).join(' · ');

  writeLog('HEALTH', '', 'kiểm token + đồng bộ page', report.every(function (r) { return r.status === 'OK'; }) ? 'OK' : 'ERROR', summary);
  return { done: true, report: report };
}

/** Đồng bộ PAGE_ID/FOLLOW/BUSINESS_NAME: ưu tiên khớp theo PAGE_ID, chưa có thì khớp theo tên */
function syncPages(pages) {
  const byId = {};

  pages.forEach(function (page) { byId[String(page.id)] = page; });

  readObjects('Page').forEach(function (row) {
    const currentId = String(row.page_id || '').trim();
    const name = String(row.name || '').trim();

    let match = currentId && byId[currentId] ? byId[currentId] : null;

    if (!match && name) {
      const wanted = name.toLowerCase();

      match = pages.filter(function (page) {
        return String(page.name).trim().toLowerCase() === wanted;
      })[0] || null;
    }

    if (!match) return;

    if (currentId !== String(match.id)) updateCell('Page', row.__row, 'PAGE_ID', match.id);
    if (match.fan_count !== undefined) updateCell('Page', row.__row, 'FOLLOW', match.fan_count);
    if (match.business && match.business.name) updateCell('Page', row.__row, 'BUSSINESS_NAME', match.business.name);
  });
}

/** Gán PAGE_ID thủ công theo Page.ID */
function setPageId(pageId, fbPageId) {
  const page = pageById(pageId);
  if (!page) throw new Error('Không có Page.ID ' + pageId);

  updateCell('Page', page.__row, 'PAGE_ID', String(fbPageId));
  writeLog('HEALTH', pageId, 'gán PAGE_ID thủ công', 'OK', 'page_id=' + fbPageId);
}
