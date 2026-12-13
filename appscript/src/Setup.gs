/**
 * SEED: tạo tab + header + dữ liệu mẫu.
 * ID là số thứ tự; Page.PAGE_ID là id Facebook (điền bằng ADD PAGE hoặc HEALTH).
 */

const TEST_PAGES = [
  { NAME: 'Wade Hawthorne', STATUS: 'ACTIVE' },
  { NAME: 'Vincent Livingston', STATUS: 'ACTIVE' },
  { NAME: 'Roy Beckett', STATUS: 'PAUSED' }
];

const ENV_KEYS = ['IMAGE_API_KEY', 'CMS_TOKEN', 'FB_APP_ID', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'];

function seedAll() {
  const created = ensureAllTabs();
  const configRows = seedConfigTab();

  const envRows = readObjects('ENV').map(function (row) { return String(row.key).trim(); });
  ENV_KEYS.forEach(function (key) {
    if (envRows.indexOf(key) >= 0) return;
    appendObject('ENV', { KEY: key, VALUE: '' });
  });

  if (!readObjects('Via').length) {
    appendObject('Via', {
      ID: 1,
      NAME: 'Duy Hoàng',
      TOKEN: '',
      PROXY: '',
      TYPE: 'MAIN',
      STATUS: 'ACTIVE',
      PAGES_COUNT: 0
    });
  }

  if (!readObjects('Page').length) {
    TEST_PAGES.forEach(function (page, index) {
      appendObject('Page', {
        ID: index + 1,
        NAME: page.NAME,
        PAGE_ID: '',
        FOLLOW: '',
        LINK: '',
        STATUS: page.STATUS,
        VIA_NAME: 'Duy Hoàng',
        BUSSINESS_NAME: 'Philip Walter'
      });
    });
  }

  writeLog('SEED', '', 'tạo tab + dữ liệu mẫu', 'OK', 'tab=' + created.join(',') + ' · config=' + configRows);
  return { tabs: created, config: configRows };
}

/** Xoá dữ liệu test (giữ header, giữ ENV) */
function clearTestData() {
  ['Page', 'Story', 'Reel', 'Stats', 'Queue', 'Log'].forEach(function (name) {
    const sheet = sheetByName(name);
    const last = sheet.getLastRow();
    if (last > 1) sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).clearContent();
  });

  writeLog('SEED', '', 'xoá dữ liệu test', 'OK', 'giữ ENV + header');
}
