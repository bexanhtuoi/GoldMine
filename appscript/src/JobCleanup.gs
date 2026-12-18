/**
 * Dọn dữ liệu cũ để sheet không phình: Queue 3 ngày (giữ PENDING/RUNNING), Stats 5 ngày.
 * Số ngày giữ nằm ở config CLEANUP_KEEP_DAYS_QUEUE / CLEANUP_KEEP_DAYS_STATS.
 * Chạy bằng trigger 03:00 hằng ngày (runCleanupTrigger) hoặc job CLEAN.
 */

function pruneOldData() {
  const config = getConfig();
  const queueDays = Number(config.CLEANUP_KEEP_DAYS_QUEUE || 3);
  const statsDays = Number(config.CLEANUP_KEEP_DAYS_STATS || 5);

  return {
    Queue: pruneTab('Queue', 'FINISHED_AT', queueDays, ['PENDING', 'RUNNING']),
    Stats: pruneTab('Stats', 'STATIS_AT', statsDays, [])
  };
}

/**
 * Xoá các dòng có mốc thời gian cũ hơn `days` ngày.
 * keepStatuses: trạng thái luôn được giữ (việc còn chờ / đang chạy).
 */
function pruneTab(name, timeColumn, days, keepStatuses) {
  const headers = TAB_HEADERS[name];
  const timeIndex = headers.indexOf(timeColumn);

  if (timeIndex < 0) return 0;

  const rows = readObjects(name);

  if (!rows.length) return 0;

  const cutoff = Date.now() - Number(days) * 86400000;
  const keep = rows.filter(function (row) {
    if (keepStatuses.indexOf(String(row.status || '').toUpperCase()) >= 0) return true;

    const at = row[timeColumn.toLowerCase()];
    const stamp = at ? new Date(at).getTime() : 0;

    return stamp >= cutoff;
  });

  const removed = rows.length - keep.length;

  if (removed <= 0) return 0;

  const sheet = sheetByName(name);
  const last = sheet.getLastRow();

  if (last > 1) sheet.getRange(2, 1, last - 1, headers.length).clearContent();

  if (keep.length) writeBlock(name, 2, keep.map(function (row) { return rowValues(name, row); }));

  return removed;
}

/** Lấy dòng dữ liệu theo đúng thứ tự cột của tab */
function rowValues(name, row) {
  return TAB_HEADERS[name].map(function (header) {
    const value = row[header.toLowerCase()];

    return value === undefined || value === null ? '' : value;
  });
}
