/**
 * Setup — seed tab + header chuẩn: ENV (token), Config (cấu hình), Page, Story, Reel, Stats, Queue.
 */

const ENV_KEYS = ['IMAGE_API_KEY', 'CMS_TOKEN', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'];

function seedAll() {
  const created = ensureAllTabs();
  const envKeys = readObjects('ENV').map(function (row) { return String(row.key || '').trim(); });

  ENV_KEYS.forEach(function (key) {
    if (envKeys.indexOf(key) >= 0) return;

    appendObject('ENV', { KEY: key, VALUE: '' });
  });

  const configRows = seedConfigTab();

  return { tabs: created, config: configRows };
}
