/**
 * MenuSetup — lệnh Khởi tạo / Cập nhật Sheet: tạo tab, format lại, điền STORY_ID,
 * chuẩn hoá định dạng số. Gọi Setup/SheetStore, không gọi API ngoài.
 */

function menuSetup() {
  const result = runWithLock('SETUP', function () {
    seedAll();
    ensureFolders();
    resetLayoutAll();

    return { ok: true };
  });

  if (!result) return;

  showResult('Khởi tạo Sheet', [
    'Đã tạo 7 tab: ENV, Config, Page, Story, Reel, Stats, Queue + thư mục Drive + format chuẩn.',
    'Bí mật (IMAGE_API_KEY, TELEGRAM_*, CMS_TOKEN) nhập ở tab ENV.',
    'Cấu hình ảnh/truyện/threshold sửa ở tab Config.',
    'Reel.VIEW / LAST_STATIS_AT là công thức lấy từ Stats — xem README.'
  ]);
}

/** Cập nhật: thêm tab thiếu, map lại cột theo tên, format lại toàn bộ */
function menuUpdate() {
  const result = runWithLock('SETUP', function () {
    const created = ensureAllTabs();

    ensureFolders();
    resetLayoutAll();
    seedConfigTab();
    reloadConfig();

    const migrated = migrateStoryIds();
    const commentFixed = migrateStoryCommentFormulas();
    const cleaned = Object.keys(TAB_HEADERS).map(function (name) {
      return name + ':' + cleanNumberCells(name);
    }).filter(function (item) { return !/:0$/.test(item); });

    return { created: created, info: layoutInfo(), migrated: migrated, commentFixed: commentFixed, cleaned: cleaned };
  });

  if (!result) return;

  showResult('Cập nhật', [
    'Đã đồng bộ ' + Object.keys(TAB_HEADERS).length + ' tab: thêm tab thiếu · map cột theo tên · format lại toàn bộ.',
    result.created.length ? 'Tab mới tạo: ' + result.created.join(', ') : 'Không có tab nào cần tạo mới.',
    result.info,
    'STORY_ID đã điền: ' + result.migrated + ' page',
    result.commentFixed ? 'Đã sửa tham chiếu công thức COMMENT: ' + result.commentFixed + ' dòng' : 'Công thức COMMENT đã đúng cột LINK.',
    result.cleaned.length ? 'Chuẩn hoá định dạng: ' + result.cleaned.join(' · ') : 'Định dạng số/text đã chuẩn.'
  ]);
}

/** Điền STORY_ID = ID cho các page cũ chưa có */
function migrateStoryIds() {
  let count = 0;

  readObjects('Page').forEach(function (page) {
    if (String(page.story_id || '').trim()) return;

    updateCell('Page', page.__row, 'STORY_ID', Number(page.id) || '');
    count++;
  });

  return count;
}

/** Số liệu layout thật để đối chiếu với những gì đang thấy trên màn hình */
function layoutInfo() {
  try {
    const sheet = ss().getSheetByName('Story');
    if (!sheet) return 'Chưa có tab Story';

    const maxRows = sheet.getMaxRows();
    const dataRows = lastDataRow(sheet, maxRows);

    return 'Story: ' + maxRows + ' dòng · ' + dataRows + ' dòng có dữ liệu · dòng 2 = ' + sheet.getRowHeight(2) + 'px';
  } catch (error) {
    return 'Không đọc được chiều cao: ' + error.message;
  }
}
