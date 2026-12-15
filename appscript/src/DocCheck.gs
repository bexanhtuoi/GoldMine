/**
 * DocCheck — kiểm tra FULL_STORY_LINK (Google Doc) của tab Story:
 *   - doc tách được đúng CMS_EXPECT_PARTS chương chưa (theo đúng logic tạo truyện CmsClient);
 *   - mỗi chương bao nhiêu từ (đếm thân bài, không tính dòng tiêu đề).
 * Kết quả ghi gọn vào cột DOC_CHECK (F) để biết dữ liệu đã sẵn sàng tạo truyện hay chưa.
 * Trigger 1 giờ/lần: chỉ kiểm tra dòng có FULL_STORY_LINK mà DOC_CHECK còn trống (hoặc đang ❌ lỗi tạm).
 */

const DOC_CHECK_COLUMN = 'DOC_CHECK';
const DOC_CHECK_MAX_PARTS_SHOWN = 12;
const DOC_CHECK_BATCH_MAX = 40;
const DOC_CHECK_TIME_BUDGET = 240;

/** Đọc gọn tab Story (chỉ các cột ID, FULL_STORY_LINK, DOC_CHECK) — không đọc caption/prompt nặng */
function storyDocBriefRows() {
  const sheet = sheetByName('Story');
  const headers = TAB_HEADERS.Story;
  const idColumn = headers.indexOf('ID') + 1;
  const linkColumn = headers.indexOf('FULL_STORY_LINK') + 1;
  const checkColumn = headers.indexOf(DOC_CHECK_COLUMN) + 1;
  const total = Math.min(sheet.getMaxRows(), 5000);
  const last = lastDataRow(sheet, total);

  if (last < 1) return [];

  const ids = sheet.getRange(2, idColumn, last, 1).getValues();
  const links = sheet.getRange(2, linkColumn, last, 1).getValues();
  const checks = sheet.getRange(2, checkColumn, last, 1).getValues();
  const rows = [];

  for (let index = 0; index < last; index++) {
    const link = String(links[index][0] || '').trim();

    if (!link) continue;

    rows.push({
      row: index + 2,
      id: String(ids[index][0] || '').trim(),
      link: link,
      check: String(checks[index][0] || '').trim()
    });
  }

  return rows;
}

/** Dòng cần kiểm tra: DOC_CHECK đang trống hoặc là ❌ lỗi tạm (bỏ qua dòng đã có kết quả ✅/⚠) */
function docRowNeedsCheck(row, recheckAll) {
  if (recheckAll) return true;

  return row.check === '' || row.check.indexOf('❌') === 0;
}

/** Số kiểu Việt Nam: 2023 -> 2.023 */
function docNumText(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Nội dung ô DOC_CHECK: x/5 chương + số từ từng chương + tổng */
function docCheckText(parts, expect) {
  const marks = parts.slice(0, DOC_CHECK_MAX_PARTS_SHOWN).map(function (part, index) {
    return 'C' + (index + 1) + ' ' + docNumText(part.words) + ' từ';
  });
  const total = parts.reduce(function (sum, part) { return sum + (Number(part.words) || 0); }, 0);
  const enough = parts.length === expect;

  if (!parts.length) return (enough ? '✅ ' : '⚠ ') + '0/' + expect + ' chương';

  if (parts.length > DOC_CHECK_MAX_PARTS_SHOWN) marks.push('…');

  return (enough ? '✅ ' : '⚠ ') + parts.length + '/' + expect + ' chương · ' +
    marks.join(' · ') + ' · tổng ' + docNumText(total) + ' từ';
}

/**
 * Kiểm tra doc Story và ghi DOC_CHECK.
 * options: { all: true để kiểm lại tất cả; maxDocs; budgetSec }
 */
function checkStoryDocs(options) {
  const opts = options || {};
  const expect = Number(getConfig().CMS_EXPECT_PARTS || 5);
  const rows = storyDocBriefRows().filter(function (row) { return docRowNeedsCheck(row, opts.all); });
  const maxDocs = Number(opts.maxDocs || DOC_CHECK_BATCH_MAX);
  const deadline = Date.now() + Number(opts.budgetSec || DOC_CHECK_TIME_BUDGET) * 1000;
  const result = { total: rows.length, checked: 0, ok: 0, warn: 0, error: 0, remaining: 0 };

  for (let index = 0; index < rows.length; index++) {
    if (result.checked >= maxDocs || Date.now() > deadline) break;

    const row = rows[index];
    let text = '';

    try {
      const built = buildStoryFromDoc(fetchDocText(row.link));
      text = docCheckText(built.parts, expect);

      if (built.parts.length === expect) result.ok++;
      else result.warn++;
    } catch (error) {
      text = '❌ Lỗi: ' + String(error && error.message ? error.message : error).replace(/\s+/g, ' ').slice(0, 150);
      result.error++;
    }

    updateCell('Story', row.row, DOC_CHECK_COLUMN, text);
    result.checked++;
  }

  result.remaining = Math.max(0, rows.length - result.checked);

  return result;
}

/** Có dòng nào cần kiểm tra không (đọc gọn, để trigger thoát nhanh khi đã xong) */
function docCheckHasWork() {
  try {
    return storyDocBriefRows().some(function (row) { return docRowNeedsCheck(row, false); });
  } catch (error) {
    return false;
  }
}

/** Trigger-safe: chạy 1 giờ/lần — chỉ làm khi còn dòng DOC_CHECK trống/lỗi tạm */
function runDocCheckTrigger() {
  if (!docCheckHasWork()) return;

  withScriptLock(function () {
    try {
      checkStoryDocs({});
    } catch (error) {
      console.error('doc check: ' + String(error && error.message ? error.message : error).slice(0, 200));
    }
  });
}

/** Menu: kiểm tra lại TOÀN BỘ doc Story (ghi đè kết quả cũ) */
function menuCheckStoryDocs() {
  const result = runWithLock('DOC CHECK', function () {
    return checkStoryDocs({ all: true });
  });

  if (!result) return;

  showResult('Kiểm tra doc Story', [
    'Cần kiểm tra: ' + result.total + ' doc',
    'Đã kiểm tra: ' + result.checked + ' doc',
    'Đủ chương: ' + result.ok,
    'Thiếu/thừa chương: ' + result.warn,
    'Lỗi: ' + result.error,
    result.remaining ? 'Còn ' + result.remaining + ' doc — bấm lại để kiểm tiếp.' : 'Đã xong toàn bộ.'
  ], result.error ? 'warn' : 'info');
}
