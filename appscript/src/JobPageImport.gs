/**
 * ADD PAGE: gộp page từ mọi via, chọn trong popup, ghi vào tab Page.
 * Một page có thể do nhiều via cùng nắm -> cho chọn via giữ page.
 */

function getPageCandidates() {
  const config = getConfig();
  const existingRows = readObjects('Page');
  const existingByPageId = {};

  existingRows.forEach(function (row) {
    const key = String(row.page_id || '').trim();

    if (key) existingByPageId[key] = row;
  });

  const merged = {};

  readObjects('Via').forEach(function (via) {
    const token = viaToken(via);

    if (!token) return;

    try {
      fbListAccounts(config, token).forEach(function (page) {
        const pageId = String(page.id);

        if (!merged[pageId]) {
          merged[pageId] = {
            pageId: pageId,
            name: page.name,
            follow: page.fan_count === undefined ? '' : page.fan_count,
            business: page.business && page.business.name ? page.business.name : '',
            tasks: (page.tasks || []).join(','),
            vias: [],
            existing: !!existingByPageId[pageId],
            currentVia: existingByPageId[pageId] ? String(existingByPageId[pageId].via_name || '') : ''
          };
        }

        merged[pageId].vias.push({ id: String(via.id), name: String(via.name) });
      });
    } catch (error) {
      Logger.log('getPageCandidates loi via ' + via.id + ': ' + error.message);
      writeLog('SETUP', via.id, 'lấy page từ via lỗi', 'ERROR', String(error.message).slice(0, 200));
    }
  });

  return Object.keys(merged).map(function (key) { return merged[key]; }).sort(function (a, b) {
    return String(a.name).localeCompare(String(b.name));
  });
}

function addSelectedPages(payload) {
  const items = typeof payload === 'string' ? JSON.parse(payload) : payload;

  if (!items || !items.length) return { added: 0, updated: 0 };

  const existing = readObjects('Page');
  const byPageId = {};

  existing.forEach(function (row) { byPageId[String(row.page_id || '').trim()] = row; });

  let next = existing.reduce(function (top, row) { return Math.max(top, Number(row.id) || 0); }, 0) + 1;
  let added = 0;
  let updated = 0;

  items.forEach(function (item) {
    const pageId = String(item.pageId || '').trim();
    if (!pageId) return;

    const found = byPageId[pageId];

    if (found) {
      if (item.viaName && String(found.via_name || '') !== String(item.viaName)) {
        updateCell('Page', found.__row, 'VIA_NAME', item.viaName);
        updated++;
      }

      if (!String(found.story_id || '').trim()) {
        updateCell('Page', found.__row, 'STORY_ID', Number(found.id) || '');
      }

      return;
    }

    const id = next++;

    appendObject('Page', {
      ID: id,
      STORY_ID: id,
      NAME: item.name,
      PAGE_ID: pageId,
      FOLLOW: item.follow === undefined ? '' : item.follow,
      LINK: 'https://www.facebook.com/' + pageId,
      STATUS: 'ACTIVE',
      VIA_NAME: item.viaName,
      BUSSINESS_NAME: item.business || ''
    });

    added++;
  });

  refreshPagesCount();
  writeLog('SETUP', '', 'add page', 'OK', 'thêm ' + added + ' · cập nhật via ' + updated);

  return { added: added, updated: updated };
}

/** Đếm lại số page mỗi via */
function refreshPagesCount() {
  const pages = readObjects('Page');

  readObjects('Via').forEach(function (via) {
    const count = pages.filter(function (page) {
      return String(page.via_name).trim().toLowerCase() === String(via.name).trim().toLowerCase();
    }).length;

    updateCell('Via', via.__row, 'PAGES_COUNT', count);
  });
}
