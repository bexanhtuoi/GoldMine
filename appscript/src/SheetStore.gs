/**
 * SheetStore — truy cập dữ liệu Sheet: đọc objects, ghi block, sửa 1 ô, chuẩn hoá
 * định dạng ô, hàm giờ dùng chung. Chỉ nói chuyện với tab, không biết nghiệp vụ.
 */

function ss() {
  return SpreadsheetApp.getActiveSpreadsheet();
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

  sheetByName(name).appendRow(row);
}

function updateCell(name, rowNumber, columnName, value) {
  const headers = TAB_HEADERS[name];
  const wanted = String(columnName).toLowerCase();

  let column = 0;
  for (let index = 0; index < headers.length; index++) {
    if (headers[index].toLowerCase() === wanted) { column = index + 1; break; }
  }

  if (column <= 0) throw new Error('Không có cột ' + columnName + ' trong ' + name);

  sheetByName(name).getRange(rowNumber, column).setValue(value);
}

/** Ghi 1 khối dữ liệu vào vị trí bắt đầu (1 lần gọi API) */
function writeBlock(name, startRow, values) {
  if (!values || !values.length) return;
  sheetByName(name).getRange(startRow, 1, values.length, values[0].length).setValues(values);
}

/** Ghi công thức cho 1 cột (1 lần gọi API) */
function writeFormulas(name, startRow, columnIndex, formulas) {
  if (!formulas || !formulas.length) return;
  sheetByName(name).getRange(startRow, columnIndex, formulas.length, 1).setFormulas(formulas);
}

/** Ghi 1 khối dữ liệu vào vị trí bắt đầu (1 lần gọi API) */

/** Xoá dữ liệu 1 tab (giữ header) */
function clearSheetData(name) {
  const sheet = sheetByName(name);
  const last = sheet.getLastRow();
  if (last < 2) return;

  sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).clearContent();
}

/** Ghi công thức cho 1 cột (1 lần gọi API) */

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
