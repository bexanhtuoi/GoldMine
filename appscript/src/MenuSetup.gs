/**
 * MenuSetup — lệnh Khởi tạo / Cập nhật Sheet: tạo tab, format lại, điền STORY_ID,
 * chuẩn hoá định dạng số. Gọi Setup/SheetStore, không gọi API ngoài.
 */

/** Đặt tên tài khoản cho bộ đếm hạn mức (dùng khi Google không trả email) */
function menuAccountName() {
  const ui = SpreadsheetApp.getUi();
  const answer = ui.prompt(
    'Đặt tên tài khoản',
    'Tên hiển thị trong bảng hạn mức (VD: Duy Hoàng):',
    ui.ButtonSet.OK_CANCEL
  );

  if (answer.getSelectedButton() !== ui.Button.OK) return;

  const saved = setAccountLabel(answer.getResponseText());

  showResult('Đã đặt tên tài khoản', [
    'Tên: ' + saved.label,
    'Bộ đếm hạn mức hôm nay sẽ hiện tên này thay cho email.',
    'Mỗi tài khoản Google tự đặt tên riêng — không ảnh hưởng người khác.'
  ]);
}

function menuSetup() {
  const result = runWithLock('SETUP', function () {
    seedAll();
    ensureFolders();
    resetLayoutAll();

    return { ok: true };
  });

  if (!result) return;

  showResult('Khởi tạo Sheet', [
    'Đã tạo 9 tab + thư mục Drive + format chuẩn.',
    'Tiếp theo: nhập Via (cột TOKEN = tên key trong ENV).',
    'Rồi bấm Thêm Page.'
  ]);
}

/** Cập nhật: thêm tab thiếu, map lại cột theo tên, format lại toàn bộ (gộp cả Format cũ) */
function menuUpdate() {
  const result = runWithLock('SETUP', function () {
    const created = ensureAllTabs();

    ensureFolders();
    resetLayoutAll();
    seedConfigTab();
    reloadConfig();

    const migrated = migrateStoryIds();
    const cleaned = Object.keys(TAB_HEADERS).map(function (name) {
      return name + ':' + cleanNumberCells(name);
    }).filter(function (item) { return !/:0$/.test(item); });

    return { created: created, info: layoutInfo(), migrated: migrated, cleaned: cleaned };
  });

  if (!result) return;

  showResult('Cập nhật', [
    'Đã đồng bộ 9 tab: thêm tab thiếu · map cột theo tên · format lại toàn bộ.',
    result.created.length ? 'Tab mới tạo: ' + result.created.join(', ') : 'Không có tab nào cần tạo mới.',
    result.info,
    'STORY_ID đã điền: ' + result.migrated + ' page',
    result.cleaned.length ? 'Chuẩn hoá định dạng: ' + result.cleaned.join(' · ') : 'Định dạng số/text đã chuẩn.',
    'Cột chữ của Story đã chuyển sang CLIP + dòng về 24px nên không dài nữa.',
    'Nếu màn hình vẫn như cũ: đóng hẳn tab rồi mở lại (Ctrl + R nhiều khi không vẽ lại chiều cao dòng).'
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
