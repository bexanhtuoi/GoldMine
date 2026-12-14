/**
 * SheetStore — truy cập dữ liệu Sheet: đọc objects, ghi block, sửa 1 ô, chuẩn hoá
 * định dạng ô, hàm giờ dùng chung. Chỉ nói chuyện với tab, không biết nghiệp vụ.
 */

function ss() {
  const active = SpreadsheetApp.getActiveSpreadsheet();

  if (active) return active;

  // web app không có "bảng tính đang mở" -> mở lại bằng id đã nhớ
  const id = PropertiesService.getScriptProperties().getProperty('BOUND_SHEET_ID');

  if (id) return SpreadsheetApp.openById(id);

  throw new Error('Không mở được bảng tính — bấm 1 mục trong menu Job rồi thử lại');
}

/** Nhớ id bảng tính gắn với script (để web app mở được khi không có sheet active) */
function rememberBoundSheetId() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();

    if (!active) return;

    const props = PropertiesService.getScriptProperties();

    if (props.getProperty('BOUND_SHEET_ID') !== active.getId()) {
      props.setProperty('BOUND_SHEET_ID', active.getId());
    }
  } catch (error) {
    // chỉ là bản dự phòng cho web app
  }
}

function sheetByName(name) {
  const sheet = ss().getSheetByName(name);

  if (!sheet) {
    if (TAB_HEADERS[name]) {
      ensureSheet(name);
      return ss().getSheetByName(name);
    }
    throw new Error('Thiếu tab ' + name + ' — chạy "SETUP" trong menu Job');
  }

  return sheet;
}

function readObjects(name) {
  const sheet = sheetByName(name);
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) return [];

  const headers = values[0].map(function (header) { return String(header).trim(); });
  const rows = [];

  for (let index = 1; index < values.length; index++) {
    const row = values[index];
    let hasValue = false;
    const obj = {};

    headers.forEach(function (header, column) {
      const value = row[column];
      obj[header] = value;

      const lower = header.toLowerCase();
      if (obj[lower] === undefined) obj[lower] = value;

      // Ô checkbox trống đọc ra FALSE — không tính là "có dữ liệu"
      if (value === false) return;

      if (String(value === undefined || value === null ? '' : value).trim() !== '') hasValue = true;
    });

    if (hasValue) {
      obj.__row = index + 1;
      rows.push(obj);
    }
  }

  return rows;
}

function appendObject(name, object) {
  const headers = TAB_HEADERS[name];

  const row = headers.map(function (header) {
    if (object[header] !== undefined && object[header] !== null) return object[header];

    const lower = header.toLowerCase();
    if (object[lower] !== undefined && object[lower] !== null) return object[lower];

    return '';
  });

  const sheet = sheetByName(name);

  // lastDataRow() trả SỐ DÒNG có dữ liệu (không phải số dòng cuối) -> dòng mới = số dòng + 2
  // (dòng 1 là header). Cộng 1 như trước sẽ ghi đè đúng dòng cuối cùng.
  writeBlock(name, lastDataRow(sheet, sheet.getMaxRows()) + 2, [row]);
}

function updateCell(name, rowNumber, columnName, value) {
  const headers = TAB_HEADERS[name];
  const wanted = String(columnName).toLowerCase();

  let column = 0;
  let headerName = '';

  for (let index = 0; index < headers.length; index++) {
    if (headers[index].toLowerCase() === wanted) {
      column = index + 1;
      headerName = headers[index];
      break;
    }
  }

  if (column <= 0) throw new Error('Không có cột ' + columnName + ' trong ' + name);

  const sheet = sheetByName(name);

  ensureCapacity(sheet, rowNumber, column);

  const range = sheet.getRange(rowNumber, column);

  // cột id dài phải là text, nếu không Google đổi sang 1,58E+15
  if (textColumns(name).indexOf(headerName) >= 0) range.setNumberFormat('@');

  range.setValue(stripLeadingApostrophe(value));
}

/** Không ghi dấu ' ở đầu ô (dán tay hay code đều không) */
function stripLeadingApostrophe(value) {
  return typeof value === 'string' && value.charAt(0) === "'" ? value.replace(/^'+/, '') : value;
}

/** Ép định dạng TEXT cho các cột id trước khi ghi (tránh mất chữ số) */
function forceTextColumns(sheet, name, startRow, rowCount) {
  const headers = TAB_HEADERS[name];
  const wanted = textColumns(name);

  wanted.forEach(function (columnName) {
    const index = headers.indexOf(columnName);

    if (index < 0) return;

    sheet.getRange(startRow, index + 1, rowCount, 1).setNumberFormat('@');
  });
}

/** Ghi 1 khối dữ liệu vào vị trí bắt đầu (1 lần gọi API) */
function writeBlock(name, startRow, values) {
  if (!values || !values.length) return;

  const sheet = sheetByName(name);

  // tab có thể bị co dòng -> nới đủ chỗ trước khi ghi
  ensureCapacity(sheet, startRow + values.length - 1, values[0].length);

  forceTextColumns(sheet, name, startRow, values.length);

  const clean = values.map(function (row) {
    return row.map(stripLeadingApostrophe);
  });

  sheet.getRange(startRow, 1, clean.length, clean[0].length).setValues(clean);
}

/** Ghi công thức cho 1 cột (1 lần gọi API) */
function writeFormulas(name, startRow, columnIndex, formulas) {
  if (!formulas || !formulas.length) return;
  sheetByName(name).getRange(startRow, columnIndex, formulas.length, 1).setFormulas(formulas);
}

/** Xoá dữ liệu 1 tab (giữ header) */
function clearSheetData(name) {
  const sheet = sheetByName(name);
  const last = sheet.getLastRow();
  if (last < 2) return;

  sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).clearContent();
}

function nextId(name, column) {
  const key = column || 'id';
  const rows = readObjects(name);
  const max = rows.reduce(function (top, row) { return Math.max(top, Number(row[key]) || 0); }, 0);
  return max + 1;
}

/**
 * Làm sạch cột số: bỏ dấu ' ở đầu (do dán tay) và ghi lại đúng kiểu số/text.
 * Chỉ đụng các cột khai báo trong NUM_FORMATS.
 */
function cleanNumberCells(name) {
  const sheet = ss().getSheetByName(name);
  if (!sheet) return 0;

  const headers = TAB_HEADERS[name];
  const formats = NUM_FORMATS[name] || {};
  const total = rowsFor(name);
  let fixed = 0;

  headers.forEach(function (header, index) {
    const format = formats[header];
    if (!format) return;

    const range = sheet.getRange(2, index + 1, total - 1, 1);
    const values = range.getValues();
    const next = values.map(function (row) {
      const raw = row[0];

      if (raw === '' || raw === null || raw === undefined) return [''];

      if (typeof raw === 'string') {
        const trimmed = raw.trim().replace(/^'+/, '');

        if (format === '@') return [trimmed];

        const number = Number(trimmed);
        return [isNaN(number) ? trimmed : number];
      }

      if (format === '@') return [String(raw)];

      return [raw];
    });

    const changed = next.some(function (row, rowIndex) {
      return String(row[0]) !== String(values[rowIndex][0]);
    });

    if (!changed) return;

    range.setNumberFormat(format).setValues(next);
    fixed++;
  });

  return fixed;
}

function nowText() {
  return Utilities.formatDate(new Date(), getConfig().TZ || 'Asia/Saigon', 'yyyy-MM-dd HH:mm:ss');
}

/** Email tài khoản đang thực thi (trigger -> người tạo trigger) */
function timeText(value) {
  if (!value) return '';

  if (value instanceof Date) return Utilities.formatDate(value, getConfig().TZ || 'Asia/Saigon', 'yyyy-MM-dd HH:mm:ss');

  const date = new Date(value);

  if (isNaN(date.getTime())) return String(value).trim();

  return Utilities.formatDate(date, getConfig().TZ || 'Asia/Saigon', 'yyyy-MM-dd HH:mm:ss');
}

/** 'yyyy-MM-dd HH:mm:ss' -> 'HH:mm dd/MM' (để hiển thị trong popup) */
function shortTimeText(value) {
  const text = timeText(value);

  if (!text || text.length < 16) return text;

  return text.slice(11, 16) + ' ' + text.slice(8, 10) + '/' + text.slice(5, 7);
}
