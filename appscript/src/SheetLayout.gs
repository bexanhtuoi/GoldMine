/**
 * SheetLayout — "hình dạng" tab ở tầng thi hành: tạo tab, độ rộng cột, chiều cao
 * dòng, header, màu, dropdown, map lại cột theo tên. Đọc khai báo từ SheetSchema.
 */

function rowsFor(name) {
  return TAB_ROWS[name] || DEFAULT_ROWS;
}

/** Dòng cuối cùng có dữ liệu ở cột A (dùng để canh chiều cao dòng) */
function lastDataRow(sheet, total) {
  if (total < 2) return 0;

  const values = sheet.getRange(2, 1, total - 1, 1).getValues();
  let last = 0;

  values.forEach(function (row, index) {
    const value = row[0];

    if (String(value === undefined || value === null ? '' : value).trim() !== '') last = index + 1;
  });

  return last;
}

/**
 * Canh chiều cao dòng theo số dòng CÓ dữ liệu (dòng trống luôn để 24).
 * Chỉ ghi khi số dòng thay đổi -> không làm sheet "dãn ra" mỗi lượt.
 */
function syncRowHeights(sheet, name, force) {
  const total = rowsFor(name);
  const height = ROW_HEIGHTS[name] || DEFAULT_ROW_HEIGHT;
  const dataRows = ROW_HEIGHTS[name] ? lastDataRow(sheet, total) : total - 1;

  const props = PropertiesService.getScriptProperties();
  const key = 'HEIGHT_' + name;
  const stamp = dataRows + '@' + total + '@' + height;

  if (!force && props.getProperty(key) === stamp) return;

  if (dataRows > 0) sheet.setRowHeights(2, dataRows, height);

  const emptyRows = total - 1 - dataRows;

  if (emptyRows > 0) sheet.setRowHeights(2 + dataRows, emptyRows, DEFAULT_ROW_HEIGHT);

  props.setProperty(key, stamp);
}

function styleHeader(sheet, width) {
  sheet.getRange(1, 1, 1, width)
    .setFontWeight('bold')
    .setFontSize(10)
    .setFontColor('#FFFFFF')
    .setBackground(HEADER_BACKGROUND)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 32);
}

function writeHeaders(sheet, headers) {
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  styleHeader(sheet, headers.length);
}

/**
 * Bảo đảm tab đủ số dòng/cột theo schema.
 * Tab có thể bị "co" lại (Google tự fit khi xoá dòng) → mọi getRange vượt quá sẽ báo
 * "Những hàng đó nằm ngoài giới hạn".
 */
function ensureCapacity(sheet, totalRows, totalColumns) {
  const rows = sheet.getMaxRows();

  if (rows < totalRows) sheet.insertRowsAfter(rows, totalRows - rows);

  const columns = sheet.getMaxColumns();

  if (columns < totalColumns) sheet.insertColumnsAfter(columns, totalColumns - columns);
}

function applyLayout(sheet, headers, name) {
  ensureCapacity(sheet, rowsFor(name), headers.length);

  const total = rowsFor(name);

  headers.forEach(function (header, index) {
    sheet.setColumnWidth(index + 1, COLUMN_WIDTHS[header] || 110);
  });

  sheet.getRange(1, 1, total, headers.length)
    .setBorder(true, true, true, true, true, true, '#D9D9D9', SpreadsheetApp.BorderStyle.SOLID);

  const body = sheet.getRange(2, 1, total - 1, headers.length);
  body.setVerticalAlignment('top');
  body.setFontSize(10);
  body.setFontColor('#000000');
  body.setBackground(BANDING_TABS[name] ? null : '#FFFFFF');

  // Chiều cao dòng: chỉ dòng CÓ dữ liệu mới cao (dòng trống để 24 cho dễ cuộn)
  syncRowHeights(sheet, name, true);

  const clipCols = CLIP_COLUMNS[name] || [];

  headers.forEach(function (header, index) {
    const range = sheet.getRange(2, index + 1, total - 1, 1);

    if (clipCols.indexOf(header) >= 0) {
      range.setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
      return;
    }

    if (!COLUMN_WIDTHS[header] || COLUMN_WIDTHS[header] < 200) return;
    range.setWrap(true);
  });

  // định dạng số/text cho từng cột
  const formats = NUM_FORMATS[name] || {};
  headers.forEach(function (header, index) {
    const format = formats[header];
    if (!format) return;
    sheet.getRange(2, index + 1, total - 1, 1).setNumberFormat(format);
  });

  // Banding cũ -> xoá hết rồi áp lại theo cấu hình
  sheet.getBandings().forEach(function (banding) { banding.remove(); });

  if (BANDING_TABS[name]) {
    body.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
  }
}

/** Bỏ hết dropdown/checkbox cũ khi tab đổi cấu trúc cột (tránh sót danh sách của layout trước) */
function clearValidations(sheet, columns, total) {
  if (total < 2) return;

  sheet.getRange(2, 1, total - 1, columns).clearDataValidations();
}

function applyValidation(sheet, name) {
  const rules = TAB_VALIDATION[name];
  if (!rules) return;

  const headers = TAB_HEADERS[name];
  const total = rowsFor(name);

  Object.keys(rules).forEach(function (columnName) {
    const index = headers.indexOf(columnName);
    if (index < 0) return;

    const range = sheet.getRange(2, index + 1, total - 1, 1);
    const rule = rules[columnName] === 'CHECKBOX'
      ? SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build()
      : SpreadsheetApp.newDataValidation().requireValueInList(rules[columnName], true).setAllowInvalid(false).build();

    range.setDataValidation(rule);
  });
}

function applyColors(sheet, name) {
  const colors = TAB_COLORS[name];
  if (!colors) return;

  const headers = TAB_HEADERS[name];
  const total = rowsFor(name);
  const rules = [];

  Object.keys(colors).forEach(function (columnName) {
    const index = headers.indexOf(columnName);
    if (index < 0) return;

    const range = sheet.getRange(2, index + 1, total - 1, 1);

    Object.keys(colors[columnName]).forEach(function (value) {
      rules.push(
        SpreadsheetApp.newConditionalFormatRule()
          .whenTextEqualTo(value)
          .setBackground(colors[columnName][value])
          .setRanges([range])
          .build()
      );
    });
  });

  sheet.setConditionalFormatRules(rules);
}

function ensureSheet(name) {
  const headers = TAB_HEADERS[name];
  if (!headers) throw new Error('Không biết header của tab ' + name);

  const props = PropertiesService.getScriptProperties();
  const layoutKey = 'LAYOUT_' + name;
  const signature = LAYOUT_VERSION + '|' + headers.join('|') + '@' + rowsFor(name);
  const cached = props.getProperty(layoutKey) === signature;

  let sheet = ss().getSheetByName(name);

  if (!sheet) {
    sheet = ss().insertSheet(name);
    writeHeaders(sheet, headers);
    applyLayout(sheet, headers, name);
    applyValidation(sheet, name);
    applyColors(sheet, name);
    props.setProperty(layoutKey, signature);
    return name;
  }

  const lastColumn = sheet.getLastColumn();
  const current = lastColumn >= 1
    ? sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map(function (value) { return String(value).trim(); })
    : [];

  // tab bị Google tự co dòng/cột -> nới lại trước khi format/áp validation
  ensureCapacity(sheet, rowsFor(name), headers.length);

  const same = current.length === headers.length && current.every(function (value, index) { return value === headers[index]; });

  // Đổi cấu trúc cột (thêm/bớt/đổi tên) -> map lại dữ liệu theo TÊN cột, không xoá trắng
  if (!same) remapColumns(name, current);

  if (!same || !cached) {
    // Tab đổi cấu trúc / nâng version layout -> bỏ dropdown cũ rồi áp lại theo header hiện tại
    clearValidations(sheet, headers.length, rowsFor(name));
    applyLayout(sheet, headers, name);
    applyColors(sheet, name);
    props.setProperty(layoutKey, signature);
  }

  // LUÔN áp validation (checkbox/dropdown) — vì ghi dữ liệu bằng API có thể làm mất validation
  applyValidation(sheet, name);

  // Tab có chiều cao riêng: tự canh lại khi số dòng dữ liệu thay đổi
  if (ROW_HEIGHTS[name]) syncRowHeights(sheet, name, false);

  return null;
}

/**
 * Đồng bộ cột của 1 tab theo TAB_HEADERS: giữ dữ liệu/công thức theo TÊN cột,
 * cột mới thì để trống, cột đã bỏ thì không ghi lại.
 */
function remapColumns(name, currentHeaders) {
  const expected = TAB_HEADERS[name];
  const sheet = ss().getSheetByName(name);

  if (!sheet) return false;

  const lastRow = sheet.getLastRow();
  const width = Math.max(currentHeaders.length, expected.length);

  if (lastRow < 2) {
    if (width > 0) sheet.getRange(1, 1, 1, width).clearContent();

    writeHeaders(sheet, expected);
    return true;
  }

  const range = sheet.getRange(2, 1, lastRow - 1, width);
  const values = range.getValues();
  const formulas = range.getFormulas();
  const indexOf = {};

  currentHeaders.forEach(function (header, index) {
    if (header) indexOf[header] = index;
  });

  const mapped = values.map(function (row, rowIndex) {
    return expected.map(function (header) {
      const index = indexOf[header];

      if (index === undefined) return '';

      const formula = formulas[rowIndex][index];

      return formula ? formula : row[index];
    });
  });

  sheet.getRange(1, 1, lastRow, width).clearContent();
  writeHeaders(sheet, expected);

  if (mapped.length) sheet.getRange(2, 1, mapped.length, expected.length).setValues(mapped);

  return true;
}

/** Đảm bảo mọi tab cần thiết đã có (gọi ở cuối mỗi entry point) */
function ensureAllTabs() {
  const created = [];
  Object.keys(TAB_HEADERS).forEach(function (name) {
    if (ensureSheet(name)) created.push(name);
  });
  return created;
}

/**
 * Sửa công thức COMMENT của tab Story sau khi chèn cột DOC_CHECK (LINK dời J -> K).
 * Công thức cũ dạng ...&J2&... → đổi tham chiếu sang cột LINK hiện tại. Idempotent.
 */
function migrateStoryCommentFormulas() {
  const sheet = sheetByName('Story');
  const headers = TAB_HEADERS.Story;
  const commentColumn = headers.indexOf('COMMENT') + 1;
  const linkColumn = headers.indexOf('LINK') + 1;

  if (commentColumn <= 0 || linkColumn <= 0) return 0;

  const last = lastDataRow(sheet, sheet.getMaxRows());

  if (last < 1) return 0;

  const linkLetter = columnLetter(linkColumn);
  const range = sheet.getRange(2, commentColumn, last, 1);
  const formulas = range.getFormulas();
  let fixed = 0;

  const next = formulas.map(function (row) {
    const formula = row[0];

    if (!formula) return [formula];

    const replaced = formula.replace(/&(\$?)J(\d+)&/g, function (match, dollar, line) {
      return '&' + dollar + linkLetter + line + '&';
    });

    if (replaced !== formula) fixed++;

    return [replaced];
  });

  if (fixed) range.setFormulas(next);

  return fixed;
}

/** Số cột (1-based) -> chữ cột A1 (1 -> A, 27 -> AA) */
function columnLetter(column) {
  let n = Number(column);
  let text = '';

  while (n > 0) {
    const mod = (n - 1) % 26;
    text = String.fromCharCode(65 + mod) + text;
    n = Math.floor((n - 1) / 26);
  }

  return text;
}

/** Xoá dữ liệu 1 tab (giữ header) */

function repairValidations() {
  Object.keys(TAB_HEADERS).forEach(function (name) {
    applyValidation(sheetByName(name), name);
  });
}

function resetLayoutAll() {
  const props = PropertiesService.getScriptProperties();
  Object.keys(TAB_HEADERS).forEach(function (name) { props.deleteProperty('LAYOUT_' + name); });
  ensureAllTabs();
}
