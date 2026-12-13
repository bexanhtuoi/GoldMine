/**
 * Cloudflare Worker — relay cho CMS OnePublish.
 * Mục đích: Apps Script gọi Worker (IP Cloudflare) thay vì gọi thẳng vào CMS
 * để không bị "Managed Challenge / Bot Fight Mode" chặn.
 *
 * Cách dùng (1 lần, ~5 phút):
 * 1. Cloudflare Dashboard → Workers & Pages → Create → Worker → đặt tên: cms-relay
 * 2. Dán toàn bộ file này vào editor → Deploy
 * 3. Settings → Variables and Secrets, thêm:
 *      CMS_BASE      = https://familyechoes.hadu.io.vn
 *      CMS_TOKEN     = <token CMS của bạn>
 *      RELAY_KEY     = <chuỗi bí mật tự đặt, ví dụ 64 ký tự random>
 * 4. Triggers → Custom Domains / Route: gắn vào 1 hostname, ví dụ
 *      relay.hadu.io.vn/*      (thêm DNS record proxied trước)
 * 5. Trong appscript/src/config.gs:
 *      CMS_RELAY: 'https://relay.hadu.io.vn',
 *      CMS_RELAY_KEY: '<đúng RELAY_KEY ở bước 3>',
 *    rồi clasp push.
 *
 * Worker chỉ chuyển tiếp path /api/* (GET/POST/PUT/DELETE) sang CMS,
 * tự gắn Bearer token, và yêu cầu header X-Relay-Key đúng.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (!url.pathname.startsWith('/api/')) {
      return json({ error: 'not_found' }, 404);
    }

    if (request.headers.get('X-Relay-Key') !== env.RELAY_KEY) {
      return json({ error: 'forbidden' }, 403);
    }

    const target = env.CMS_BASE.replace(/\/+$/, '') + url.pathname + url.search;

    const headers = new Headers();
    headers.set('Authorization', 'Bearer ' + env.CMS_TOKEN);
    headers.set('Accept', 'application/json');
    headers.set('User-Agent', 'Mozilla/5.0 (compatible; MMOv2-Relay/1.0)');

    const init = { method: request.method, headers, redirect: 'follow' };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const contentType = request.headers.get('content-type');

      if (contentType) headers.set('content-type', contentType);

      init.body = request.body;
    }

    const response = await fetch(target, init);
    const out = new Response(response.body, response);

    out.headers.set('content-type', response.headers.get('content-type') || 'application/json');

    return out;
  }
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status,
    headers: { 'content-type': 'application/json' }
  });
}
