/**
 * SheetLog — ghi log vào tab Log, dòng mới nhất nằm trên cùng.
 * Gom theo lô 10 dòng rồi chèn 1 lần để đỡ số lần gọi API.
 */

function flushLogs() {
  return flushLogBuffer();
}


let LOG_BUFFER = [];

/** Ghi log: gom theo lô rồi chèn LÊN ĐẦU tab Log (mới nhất ở trên) */
function writeLog(job, pageRef, action, result, evidence) {
  try {
    const step = (pageRef ? action + ' · page ' + pageRef : action) + (evidence ? ' → ' + evidence : '');

    LOG_BUFFER.push([
      nowText(),
      String(result || '').toUpperCase() === 'ERROR' ? 'ERROR' : 'OK',
      String(job || '').toUpperCase(),
      step
    ]);

    if (LOG_BUFFER.length >= 10) flushLogBuffer();
  } catch (error) {
    Logger.log('writeLog lỗi: ' + error.message);
  }
}

/** Đẩy các dòng log đang gom vào đầu tab Log */
function flushLogBuffer() {
  if (!LOG_BUFFER.length) return 0;

  const rows = LOG_BUFFER.slice().reverse(); // đảo lại: dòng ghi sau (mới hơn) nằm trên
  LOG_BUFFER = [];

  const sheet = ss().getSheetByName('Log');
  if (!sheet) return 0;

  sheet.insertRowsBefore(2, rows.length);
  sheet.getRange(2, 1, rows.length, 4).setValues(rows);

  const oldRow = 2 + rows.length;

  if (sheet.getMaxRows() >= oldRow) {
    try {
      sheet.getRange(oldRow, 1, 1, 4).copyTo(
        sheet.getRange(2, 1, rows.length, 4),
        SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
        false
      );
    } catch (error) {
      Logger.log('copy format log loi: ' + error.message);
    }
  }

  return rows.length;
}
