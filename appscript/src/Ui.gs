/**
 * Popup kết quả dùng chung: HTML gọn, dễ đọc, có màu trạng thái.
 */

function showResult(title, lines, tone) {
  const color = tone === 'error' ? '#C0392B' : (tone === 'warn' ? '#B9770E' : '#1F4E79');

  const body = (lines || [])
    .map(function (line) {
      const text = String(line === undefined || line === null ? '' : line);
      const cls = text.indexOf('Lỗi') === 0 ? 'err' : '';
      return '<div class="row ' + cls + '">' + escapeHtml(text) + '</div>';
    })
    .join('');

  const html = HtmlService.createHtmlOutput(
    '<style>' +
      'body{font-family:Arial,sans-serif;font-size:13px;margin:0;padding:16px;color:#222}' +
      'h2{margin:0 0 12px;font-size:15px;color:' + color + ';border-bottom:2px solid ' + color + ';padding-bottom:8px}' +
      '.row{padding:6px 8px;border-bottom:1px solid #eee}' +
      '.row.err{color:#C0392B}' +
      '.foot{margin-top:12px;color:#888;font-size:11px}' +
    '</style>' +
    '<h2>' + escapeHtml(title) + '</h2>' + body +
    '<div class="foot">Chi tiết trong tab Log</div>'
  ).setWidth(520).setHeight(400);

  SpreadsheetApp.getUi().showModalDialog(html, title);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
