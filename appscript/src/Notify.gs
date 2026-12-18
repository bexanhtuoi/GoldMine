/**
 * Gửi Telegram. Token/chat id ở Script Properties: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.
 * Không log token. Tự lùi về text thuần nếu HTML bị Telegram từ chối (400).
 */

const TELEGRAM_MAX = 3900;

function telegram(text) {
  if (!getConfig().TELEGRAM_ENABLED) return { skipped: 'disabled' };

  const botToken = getToken('TELEGRAM_BOT_TOKEN');
  const chatId = getToken('TELEGRAM_CHAT_ID');

  if (!botToken || !chatId) return { skipped: 'missing Script Properties' };

  const safe = String(text === undefined || text === null ? '' : text).slice(0, TELEGRAM_MAX);

  const first = sendTelegram(botToken, chatId, safe, 'HTML');

  if (first.status === 400) {
    // HTML lỗi (thẻ không hợp lệ / ký tự đặc biệt) -> gửi lại dạng text thuần
    const plain = safe.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    return sendTelegram(botToken, chatId, plain, null);
  }

  return first;
}

function sendTelegram(botToken, chatId, text, parseMode) {
  const payload = { chat_id: chatId, text: text, disable_web_page_preview: true };

  if (parseMode) payload.parse_mode = parseMode;

  try {
    const response = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const code = response.getResponseCode();

    if (code !== 200) {
      console.warn('telegram HTTP ' + code + ': ' + String(response.getContentText() || '').replace(/\s+/g, ' ').slice(0, 120));
    }

    return { status: code };
  } catch (error) {
    console.warn('telegram lỗi: ' + error.message);
    return { error: error.message };
  }
}

/**
 * Gửi danh sách mục (đã là HTML) dạng 1 list: tự chia tin (< 3.400 ký tự/tin), giữ thứ tự.
 * Dùng cho thông báo nhiều page (reup/post/link) — anh chốt 18/12/2026: gộp 1 list theo ID thay vì xé lẻ.
 */
function telegramListChunks(title, items) {
  const chunks = [];
  let cur = '';
  let size = 0;

  (items || []).forEach(function (piece) {
    const text = String(piece || '');
    if (cur && size + text.length > 3400) { chunks.push(cur); cur = ''; size = 0; }
    cur += text;
    size += text.length;
  });

  if (cur) chunks.push(cur);

  const total = chunks.length;

  chunks.forEach(function (chunk, index) {
    const head = index === 0 ? title : (title + ' (tiếp ' + (index + 1) + '/' + total + ')');
    telegram(head + chunk);
  });

  return total;
}

/** Gộp nhiều dòng thành 1 tin gọn */
function telegramLines(title, lines) {
  const body = lines.filter(Boolean).join('\n');
  return telegram('<b>' + title + '</b>\n' + body);
}

/** Tin nhắn dạng báo cáo trợ lí: mở đầu + tiêu đề + gạch đầu dòng */
function notifyReport(title, lines) {
  const body = (lines || [])
    .filter(function (line) { return line !== undefined && line !== null && String(line).trim() !== ''; })
    .map(function (line) { return '• ' + escapeHtml(String(line)).slice(0, 300); })
    .join('\n');

  return telegram('Dạ em báo cáo anh:\n\n<b>' + escapeHtml(title) + '</b>\n' + (body || '• (không có gì mới)'));
}

/**
 * Báo cáo dài: tự chia thành nhiều tin (mỗi tin < 3.300 ký tự) để không bị cắt.
 * footerHtml (đã là HTML) chèn ở cuối tin cuối cùng — dùng cho link Dashboard.
 */
function telegramLong(title, lines, footerHtml) {
  const chunks = [];
  let current = [];
  let size = 0;

  (lines || []).forEach(function (line) {
    const text = String(line === undefined || line === null ? '' : line);
    const add = text.length + 1;

    if (size + add > 3300 && current.length) {
      chunks.push(current);
      current = [];
      size = 0;
    }

    current.push(text);
    size += add;
  });

  if (current.length) chunks.push(current);

  chunks.forEach(function (part, index) {
    const head = index === 0
      ? 'Dạ em báo cáo anh:\n\n<b>' + escapeHtml(title) + '</b>\n\n'
      : '… <b>(tiếp theo)</b>\n\n';

    const tail = footerHtml && index === chunks.length - 1 ? '\n\n' + footerHtml : '';

    telegram(head + escapeHtml(part.join('\n')) + tail);
  });

  return chunks.length;
}

/** Số kiểu Việt Nam: 1499 -> 1.499 */
function numText(value) {
  return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}
