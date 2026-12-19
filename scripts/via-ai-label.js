/**
 * via-ai-label.js — Gắn nhãn AI cho reel mới nhất của page (UI thật, CHỈ Chrome Huy Hoàng 9333).
 * Toàn bộ thao tác bằng JS .click() trong page-context (kiểm chứng 18/12/2026):
 *   1) facebook.com → menu tài khoản → "Xem tất cả trang cá nhân" → "<Tên>, N thông báo" → chờ "Đang chuyển sang <Tên>..."
 *   2) facebook.com/reel/<id> → "Lựa chọn khác" → "Chỉnh sửa thước phim"
 *   3) switch "Thêm nhãn AI" (false → true) → "Lưu"
 *   4) mở lại "Chỉnh sửa thước phim" → switch aria-checked=true (verify)
 *
 * Dùng: node scripts/via-ai-label.js --port 9333 [--pages 1-10,11-20] [--limit N] [--top 5] [--dry]
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const G = require("./gpm-cdp");

const arg = (n, d) => { const i = process.argv.indexOf("--" + n); if (i < 0) return d; const v = process.argv[i + 1]; return v && !v.startsWith("--") ? v : true; };
const PORT = Number(arg("port", 9333));
const TOP = Number(arg("top", 5));
const LIMIT = Number(arg("limit", 0));
const DRY = process.argv.includes("--dry");
const CHECK = process.argv.includes("--check");
const SAVE_ON = process.argv.includes("--save-on");
const PAGES_ARG = String(arg("pages", ""));
const ONLY_REELS = String(arg("reels", "")).split(",").map((s) => s.trim()).filter(Boolean);
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const ROOT = path.join(__dirname, "..");
const LOGFILE = path.join(ROOT, "tempt", "ai-label-" + new Date().toISOString().slice(0, 10) + ".log");
const PROGRESS_FILE = path.join(ROOT, "tempt", "ai-label-progress.json");
const SA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "gcp-sa.json"), "utf8"));

const b64 = (i) => Buffer.from(i).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
function log(line) {
  const ts = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(11, 19);
  const s = "[+" + ts + "] " + line;
  console.log(s);
  try { fs.appendFileSync(LOGFILE, s + "\n", "utf8"); } catch (e) {}
}
async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}
function parseIds(spec) {
  const ids = [];
  String(spec || "").split(",").forEach((part) => {
    const m = part.trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) { for (let i = Number(m[1]); i <= Number(m[2]); i++) ids.push(i); return; }
    const n = Number(part.trim());
    if (n) ids.push(n);
  });
  return ids;
}

/** Pha 1 (page-context): mở menu tài khoản → chọn page → click; trả về ngay (không chờ navigation). */
const SWITCH_PREP_JS = (name) => `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const target = ${JSON.stringify(name)};
  for (let i = 0; i < 40; i++) { if (document.querySelector('[aria-label="Tài khoản, trang cá nhân của bạn"]')) break; await sleep(500); }
  await sleep(800);
  const cd0 = [...document.querySelectorAll('[role="dialog"]')].find((d) => /cookie/i.test(d.innerText || ''));
  if (cd0) { const b0 = [...cd0.querySelectorAll('[role="button"]')].find((e) => /Từ chối cookie không bắt buộc|Cho phép tất cả cookie/i.test(norm(e.innerText))); if (b0) { b0.click(); await sleep(800); } }
  if (norm(document.body.innerText).indexOf('Menu trên Facebook ' + target + ' ') >= 0) return JSON.stringify({ same: true });
  const grab = () => [...document.querySelectorAll('[role="button"], [role="menuitem"], a')].filter((e) => e.getBoundingClientRect().width > 20).sort((a, b) => norm(a.innerText).length - norm(b.innerText).length);
  const hasMenu = () => cands.some((e) => { const t = norm(e.innerText); return t === 'Xem tất cả trang cá nhân' || t === ('Chuyển sang ' + target); });
  let cands = [];
  for (let attempt = 0; attempt < 3 && !hasMenu(); attempt++) {
    const acc = document.querySelector('[aria-label="Tài khoản, trang cá nhân của bạn"]');
    if (!acc) return JSON.stringify({ err: 'NO_ACC' });
    acc.click();
    for (let k = 0; k < 16 && !hasMenu(); k++) { await sleep(450); cands = grab(); }
  }
  const direct = cands.find((e) => norm(e.innerText) === ('Chuyển sang ' + target));
  if (direct) { window.__swMark = 1; direct.click(); return JSON.stringify({ clicked: 'direct' }); }
  const seeAll = cands.find((e) => norm(e.innerText) === 'Xem tất cả trang cá nhân');
  if (!seeAll) return JSON.stringify({ err: 'NO_SEEALL', menu: norm(document.body.innerText).slice(0, 160) });
  seeAll.click();
  let dlg = null;
  for (let k = 0; k < 24 && !dlg; k++) {
    await sleep(500);
    dlg = [...document.querySelectorAll('[role="dialog"]')].find((d) => { const i = d.querySelector('input'); return i && /Tìm kiếm trang cá nhân/i.test(i.getAttribute('placeholder') || ''); }) || null;
  }
  if (!dlg) dlg = [...document.querySelectorAll('[role="dialog"]')].sort((a, b) => norm(b.innerText).length - norm(a.innerText).length)[0];
  if (!dlg) return JSON.stringify({ err: 'NO_SWITCH_DLG' });
  const findItem = () => [...dlg.querySelectorAll('[role="button"], [role="option"], a')].filter((e) => { const t = norm(e.innerText); return (t === target || t.startsWith(target + ',') || t.startsWith(target + ' ')) && e.getBoundingClientRect().width > 30; }).sort((a, b) => norm(a.innerText).length - norm(b.innerText).length)[0];
  const inp = [...dlg.querySelectorAll('input')].find((e) => /Tìm kiếm/i.test(e.getAttribute('placeholder') || '') || e.getAttribute('type') === 'text');
  if (inp) {
    try {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      inp.focus(); setter.call(inp, target); inp.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) {}
    await sleep(1400);
  }
  let item = findItem();
  for (let k = 0; k < 25 && !item; k++) { await sleep(500); item = findItem(); }
  if (!item) return JSON.stringify({ err: 'NO_PAGE_ITEM', searched: !!inp, sample: norm(dlg.innerText).slice(0, 160) });
  window.__swMark = 1; item.click();
  return JSON.stringify({ clicked: 'dialog-item' });
})()`;

const SWITCH_STATE_JS = `(() => { const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim(); const t = norm(document.body.innerText); return JSON.stringify({ fresh: typeof window.__swMark === 'undefined', acc: !!document.querySelector('[aria-label="Tài khoản, trang cá nhân của bạn"]'), sw: t.indexOf('Đang chuyển sang') >= 0, len: t.length }); })()`;

/** Node: chuyển page (pha 1 + chờ load). Giả định đang ở facebook.com. */
async function switchToPage(conn, name) {
  let prep;
  try { prep = await conn.evalJson(SWITCH_PREP_JS(name)); } catch (e) { prep = { clicked: "maybe-navigated", msg: e.message }; }
  if (prep && prep.err) return prep;
  if (prep && prep.same) return { ok: true, same: true };
  await G.sleep(1500);
  let ok = false;
  for (let k = 0; k < 50; k++) {
    try {
      const st = await conn.evalJson(SWITCH_STATE_JS);
      if (st && st.fresh && st.acc && !st.sw && st.len > 100) { ok = true; break; }
    } catch (e) {}
    await G.sleep(700);
  }
  if (!ok) return { err: "SWITCH_TIMEOUT" };
  await G.sleep(1000);
  return { ok: true };
}

/** Toàn bộ thao tác 1 reel trong page-context: dot → Chỉnh sửa thước phim → bật nhãn AI → Lưu → CHỜ LƯU XONG (dialog đóng, hết "Đang lưu"). Verify làm ở node sau khi tải lại trang. */
const REEL_JS = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const SAVE_ON_MODE = ${JSON.stringify(SAVE_ON)};
  const waitSave = async () => {
    const t0 = Date.now();
    for (let i = 0; i < 120; i++) {
      await sleep(1000);
      const body = norm(document.body.innerText);
      const saving = body.indexOf('Đang lưu') >= 0;
      const open = [...document.querySelectorAll('[role="dialog"]')].some((d) => /Chỉnh sửa (thước phim|bài viết)/.test(d.innerText || ''));
      if (!saving && !open) return { ok: true, sec: Math.round((Date.now() - t0) / 1000) };
    }
    return { ok: false, err: 'SAVE_TIMEOUT' };
  };
  const dismissCookie = async () => {
    const cd = [...document.querySelectorAll('[role="dialog"]')].find((d) => /cookie/i.test(d.innerText || ''));
    if (!cd) return false;
    const b = [...cd.querySelectorAll('[role="button"]')].find((e) => /Từ chối cookie không bắt buộc|Cho phép tất cả cookie/i.test(norm(e.innerText)));
    if (b) b.click();
    else { const x = [...cd.querySelectorAll('[role="button"]')].find((e) => (e.getAttribute('aria-label') || '') === 'Đóng'); if (x) x.click(); }
    await sleep(900);
    return true;
  };
  const visibleDots = () => [...document.querySelectorAll('[role="button"]')].filter((e) => e.getAttribute('aria-label') === 'Lựa chọn khác' && e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().top < window.innerHeight && e.getBoundingClientRect().width > 0);
  const openEdit = async () => {
    await dismissCookie();
    for (let i = 0; i < 40; i++) { if (visibleDots().length) break; await sleep(500); }
    await sleep(900);
    const dots = visibleDots();
    if (!dots.length) return { err: 'NO_DOTS' };
    let it = null;
    let opened = false;
    for (let t = 0; t < 3 && !opened; t++) {
      const ds = visibleDots();
      if (!ds.length) { await sleep(700); continue; }
      ds[0].click();
      for (let w = 0; w < 12; w++) { await sleep(400); if (document.querySelector('[role="menuitem"]')) { opened = true; break; } }
    }
    if (!opened) return { err: 'NO_MENU' };
    it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => norm(e.innerText) === 'Chỉnh sửa thước phim');
    if (!it) return { err: 'NO_EDIT_MENU', items: [...document.querySelectorAll('[role="menuitem"]')].map((e) => norm(e.innerText).slice(0, 24)).slice(0, 12) };
    it.click();
    await sleep(1800);
    for (let i = 0; i < 30; i++) {
      const sw = [...document.querySelectorAll('[role="switch"]')].find((e) => /Thêm nhãn AI/i.test(e.innerText || ''));
      if (sw) return { ok: true, sw };
      await sleep(500);
    }
    const chip = [...document.querySelectorAll('[role="button"]')].find((e) => /^Nhãn AI đang/.test(e.getAttribute('aria-label') || ''));
    if (chip) return { ui2: true, chipAria: chip.getAttribute('aria-label'), chip };
    return { err: 'NO_SWITCH' };
  };

  let st = await openEdit();
  if (st.ui2) {
    if (st.chipAria === 'Nhãn AI đang bật') return JSON.stringify({ skipped: true });
    st.chip.click();
    await sleep(1400);
    let pop = null;
    for (let i = 0; i < 24; i++) {
      const cs = [...document.querySelectorAll('div')].filter((d) => /Thêm nhãn AI/.test(d.innerText || '') && /Đã hiểu/.test(d.innerText || ''));
      pop = cs.sort((a, b) => a.innerText.length - b.innerText.length)[0];
      if (pop) break;
      await sleep(500);
    }
    if (!pop) return JSON.stringify({ err: 'UI2_NO_POP' });
    const leaf = [...pop.querySelectorAll('*')].find((e) => e.childElementCount === 0 && norm(e.textContent) === 'Thêm nhãn AI');
    if (!leaf) return JSON.stringify({ err: 'UI2_NO_LEAF' });
    const lr = leaf.getBoundingClientRect();
    const cands = [...pop.querySelectorAll('*')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((o) => o.r.width >= 24 && o.r.width <= 90 && o.r.height >= 14 && o.r.height <= 44 && o.r.left > lr.left && o.r.top >= lr.top - 40 && o.r.bottom <= lr.bottom + 40).sort((a, b) => Math.abs((a.r.top + a.r.height / 2) - (lr.top + lr.height / 2)) - Math.abs((b.r.top + b.r.height / 2) - (lr.top + lr.height / 2)));
    const dbgC = cands.slice(0, 5).map((o) => [Math.round(o.r.left), Math.round(o.r.top), Math.round(o.r.width), Math.round(o.r.height), o.e.tagName, o.e.getAttribute('role') || '']);
    let toggled = false;
    for (const o of cands) {
      o.e.click();
      await sleep(700);
      const c2 = [...document.querySelectorAll('[role="button"]')].find((e) => /^Nhãn AI đang/.test(e.getAttribute('aria-label') || ''));
      if (c2 && c2.getAttribute('aria-label') === 'Nhãn AI đang bật') { toggled = true; break; }
    }
    const chip2 = [...document.querySelectorAll('[role="button"]')].find((e) => /^Nhãn AI đang/.test(e.getAttribute('aria-label') || ''));
    const chipNow = chip2 ? chip2.getAttribute('aria-label') : '?';
    if (chipNow !== 'Nhãn AI đang bật') return JSON.stringify({ err: 'UI2_CHIP_NOT_ON', chipNow, dbgC });
    const ok = [...pop.querySelectorAll('[role="button"], div, span')].filter((e) => norm(e.innerText) === 'Đã hiểu').sort((a, b) => norm(a.innerText).length - norm(b.innerText).length)[0];
    if (!ok) return JSON.stringify({ err: 'UI2_NO_OK' });
    ok.click();
    await sleep(1500);
    const getLbl = (e) => norm(e.innerText) || norm(e.getAttribute('aria-label'));
    const btns = [...document.querySelectorAll('[role="button"], button')].filter((e) => /^(Tiếp|Lưu|Xong)$/.test(getLbl(e)) && e.getBoundingClientRect().width > 0 && e.getAttribute('aria-disabled') !== 'true');
    if (!btns.length) {
      const dbgB = [...document.querySelectorAll('[role="button"], button')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ t: norm(e.innerText).slice(0, 26), a: (e.getAttribute('aria-label') || '').slice(0, 30), d: e.getAttribute('aria-disabled') || '' })).filter((o) => o.t || o.a).slice(0, 80);
      const dbgD = [...document.querySelectorAll('[role="dialog"]')].map((d) => norm(d.innerText).slice(0, 100)).slice(0, 3);
      return JSON.stringify({ err: 'UI2_NO_SAVE_BTN', chipNow, dbgB, dbgD });
    }
    btns[btns.length - 1].click();
    await sleep(2500);
    const getLbl2 = (e) => norm(e.innerText) || norm(e.getAttribute('aria-label'));
    const more = [...document.querySelectorAll('[role="button"], button')].filter((e) => /^(Lưu|Xong|Đăng|Tiếp)$/.test(getLbl2(e)) && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().top < window.innerHeight && e.getAttribute('aria-disabled') !== 'true');
    if (more.length) { more[more.length - 1].click(); await sleep(1500); }
    const ws2 = await waitSave();
    if (!ws2.ok) return JSON.stringify({ err: 'UI2_' + ws2.err, labeled: true });
    return JSON.stringify({ labeled: true, saved: true, sec: ws2.sec });
  }
  if (st.err) return JSON.stringify({ err: st.err, items: st.items || [] });
  if (st.sw.getAttribute('aria-checked') === 'true') {
    if (!SAVE_ON_MODE) return JSON.stringify({ skipped: true });
    const saveBtns = [...document.querySelectorAll('[role="button"], button')].filter((e) => norm(e.innerText) === 'Lưu' && e.getBoundingClientRect().width > 0);
    const btn = saveBtns.find((e) => e.getAttribute('aria-disabled') !== 'true' && !e.disabled);
    if (!btn) return JSON.stringify({ err: 'SAVE_ON_NO_BTN', info: saveBtns.map((e) => ({ dis: e.getAttribute('aria-disabled') || '', dis2: e.disabled ? '1' : '', w: Math.round(e.getBoundingClientRect().width) })) });
    btn.click();
    const wsOn = await waitSave();
    if (!wsOn.ok) return JSON.stringify({ err: 'SAVE_ON_' + wsOn.err, labeled: true });
    return JSON.stringify({ labeled: true, saved: true, sec: wsOn.sec, saveOn: true });
  }

  st.sw.click();
  await sleep(900);
  const chk = st.sw.getAttribute('aria-checked');
  if (chk !== 'true') return JSON.stringify({ err: 'SWITCH_NOT_ON', chk });

  const save = [...document.querySelectorAll('[role="button"], button')].filter((e) => norm(e.innerText) === 'Lưu' && e.getBoundingClientRect().width > 0 && e.getAttribute('aria-disabled') !== 'true' && !e.disabled).pop();
  if (!save) return JSON.stringify({ err: 'NO_SAVE' });
  save.click();
  const ws = await waitSave();
  if (!ws.ok) return JSON.stringify({ err: ws.err, labeled: true });
  return JSON.stringify({ labeled: true, saved: true, sec: ws.sec });
})()`;

/** Verify sau khi tải lại trang: mở lại "Chỉnh sửa thước phim" — CHỈ ĐỌC trạng thái thật từ server, không bật. */
const VERIFY_JS = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const cdv = [...document.querySelectorAll('[role="dialog"]')].find((d) => /cookie/i.test(d.innerText || ''));
  if (cdv) { const bv = [...cdv.querySelectorAll('[role="button"]')].find((e) => /Từ chối cookie không bắt buộc|Cho phép tất cả cookie/i.test(norm(e.innerText))); if (bv) { bv.click(); await sleep(900); } }
  const visibleDots = () => [...document.querySelectorAll('[role="button"]')].filter((e) => e.getAttribute('aria-label') === 'Lựa chọn khác' && e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().top < window.innerHeight && e.getBoundingClientRect().width > 0);
  for (let i = 0; i < 40; i++) { if (visibleDots().length) break; await sleep(500); }
  await sleep(900);
  if (!visibleDots().length) return JSON.stringify({ err: 'NO_DOTS' });
  const reelChip = norm(document.body.innerText).indexOf('Nội dung AI') >= 0;
  let opened = false;
  for (let t = 0; t < 3 && !opened; t++) {
    const ds = visibleDots();
    if (!ds.length) { await sleep(700); continue; }
    ds[0].click();
    for (let w = 0; w < 12; w++) { await sleep(400); if (document.querySelector('[role="menuitem"]')) { opened = true; break; } }
  }
  if (!opened) return JSON.stringify({ err: 'NO_MENU', reelChip });
  const it = [...document.querySelectorAll('[role="menuitem"]')].find((e) => norm(e.innerText) === 'Chỉnh sửa thước phim');
  if (!it) return JSON.stringify({ err: 'NO_EDIT_MENU', reelChip });
  it.click();
  await sleep(1800);
  for (let i = 0; i < 30; i++) {
    const sw = [...document.querySelectorAll('[role="switch"]')].find((e) => /Thêm nhãn AI/i.test(e.innerText || ''));
    if (sw) return JSON.stringify({ mode: 'ui1', on: sw.getAttribute('aria-checked') === 'true', swDis: sw.getAttribute('aria-disabled') || '', reelChip });
    const chip = [...document.querySelectorAll('[role="button"]')].find((e) => /^Nhãn AI đang/.test(e.getAttribute('aria-label') || ''));
    if (chip) return JSON.stringify({ mode: 'ui2', chip: chip.getAttribute('aria-label'), on: chip.getAttribute('aria-label') === 'Nhãn AI đang bật', reelChip });
    await sleep(500);
  }
  return JSON.stringify({ err: 'NO_SWITCH', reelChip });
})()`;

(async () => {
  const tok = await token();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
  const auth = { authorization: "Bearer " + tok };
  const getVals = async (r) => (await (await fetch(`${base}/values/${encodeURIComponent(r)}?valueRenderOption=FORMATTED_VALUE`, { headers: auth })).json()).values || [];
  const pageRows = (await getVals("Page!A2:G60")).filter((r) => String(r[0] || "").trim());
  const pageById = {};
  pageRows.forEach((r) => { pageById[String(r[0]).trim()] = { id: String(r[0]).trim(), name: String(r[2] || "").trim(), status: String(r[5] || "").toUpperCase() }; });
  const reelRows = (await getVals("Reel!A2:C400"));
  const reelsByPage = {};
  reelRows.forEach((r) => {
    const id = Number(r[0]) || 0;
    const pid = String(r[1] || "").trim();
    const link = String(r[2] || "").trim();
    const m = link.match(/\/reel\/(\d+)/);
    if (!pid || !m) return;
    (reelsByPage[pid] = reelsByPage[pid] || []).push({ id, rid: m[1] });
  });

  let pageIds = parseIds(PAGES_ARG);
  if (!pageIds.length) pageIds = pageRows.filter((r) => String(r[5] || "").toUpperCase() === "ACTIVE").map((r) => Number(r[0]));
  pageIds = pageIds.filter((id) => pageById[String(id)] && pageById[String(id)].status === "ACTIVE");
  if (LIMIT > 0) pageIds = pageIds.slice(0, LIMIT);

  log("BAT DAU via-ai-label (JS click): " + pageIds.length + " page, top " + TOP + "/page, port " + PORT + (DRY ? " [DRY]" : ""));
  const conn = await G.connectNew(PORT, "https://www.facebook.com/");
  await G.sleep(3000);

  const results = [];
  let labeled = 0, already = 0, failed = 0;

  for (const id of pageIds) {
    const pg = pageById[String(id)];
    let reels = (reelsByPage[String(id)] || []).sort((a, b) => b.id - a.id).slice(0, TOP);
    if (ONLY_REELS.length) reels = reels.filter((r) => ONLY_REELS.includes(r.rid));
    log("===== page #" + id + " " + pg.name + " | " + reels.length + " reel: " + reels.map((r) => r.rid).join(","));
    if (!reels.length || DRY) { results.push({ pageId: id, name: pg.name, ok: true, dry: true }); continue; }

    await conn.rpc("Page.navigate", { url: "https://www.facebook.com/" }).catch(() => null);
    await G.sleep(2500);
    let sw = null;
    try { sw = await switchToPage(conn, pg.name); } catch (e) { sw = { err: e.message }; }
    if (!sw || sw.err) {
      log("  LOI chuyen page " + pg.name + ": " + JSON.stringify(sw).slice(0, 150));
      results.push({ pageId: id, name: pg.name, ok: false, error: "switch: " + (sw && sw.err) });
      failed++;
      continue;
    }

    let auditShot = false;
    for (const reel of reels) {
      let rr = null;
      try {
        if (CHECK) {
          await conn.rpc("Page.navigate", { url: "https://www.facebook.com/reel/" + reel.rid }).catch(() => null);
          await G.sleep(2500);
          let vf = null;
          try { vf = await conn.evalJson(VERIFY_JS); } catch (e) { vf = { err: e.message.slice(0, 80) }; }
          const on = !!(vf && vf.on);
          log("  reel " + reel.rid + " CHECK " + (on ? "ON" : "OFF") + " " + JSON.stringify(vf).slice(0, 140));
          if (on) already++; else failed++;
          results.push({ pageId: id, reel: reel.rid, check: true, ok: on, vf });
          if (on && !auditShot && process.argv.includes("--shots")) {
            auditShot = true;
            try { fs.mkdirSync(path.join(ROOT, "tempt", "ai-audit"), { recursive: true }); } catch (e) {}
            await conn.screenshot(path.join(ROOT, "tempt", "ai-audit", "page-" + String(id).padStart(2, "0") + "-" + reel.rid + ".png")).catch(() => null);
          }
          continue;
        }
        await conn.rpc("Page.navigate", { url: "https://www.facebook.com/reel/" + reel.rid }).catch(() => null);
        await G.sleep(2500);
        rr = await conn.evalJson(REEL_JS);

        if (rr.err === "NO_EDIT_MENU" || rr.err === "NO_DOTS") {
          log("  reel " + reel.rid + " " + rr.err + " -> chuyen lai page va thu lai");
          await conn.rpc("Page.navigate", { url: "https://www.facebook.com/" }).catch(() => null);
          await G.sleep(2000);
          const sw2 = await switchToPage(conn, pg.name).catch((e) => ({ err: e.message }));
          if (!sw2 || sw2.err) log("  chuyen lai page fail " + JSON.stringify(sw2).slice(0, 100));
          await conn.rpc("Page.navigate", { url: "https://www.facebook.com/reel/" + reel.rid }).catch(() => null);
          await G.sleep(2500);
          rr = await conn.evalJson(REEL_JS);
        }

        if (rr.ui2) {
          log("  reel " + reel.rid + " UI2 chip=" + rr.chipAria);
          if (process.argv.includes("--debug-ui2")) {
            const info = await conn.evalJson(`(async () => { const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const chip = [...document.querySelectorAll('[role="button"]')].find((e) => /^Nhãn AI đang/.test(e.getAttribute('aria-label') || '')); if (!chip) return 'NO_CHIP'; chip.click(); await sleep(3500); const cands = [...document.querySelectorAll('div')].filter((d) => /Thêm nhãn AI/.test(d.innerText || '') && /Đã hiểu/.test(d.innerText || '')); const small = cands.sort((a, b) => a.innerText.length - b.innerText.length)[0]; if (!small) return 'NO_POP'; return JSON.stringify({ html: small.outerHTML.slice(0, 2700) }); })()`);
            log("  UI2 DEBUG " + JSON.stringify(info).slice(0, 200));
            try { fs.writeFileSync(path.join(ROOT, "tempt", "ui2-dump.json"), typeof info === "string" ? info : JSON.stringify(info, null, 1), "utf8"); } catch (e) {}
            await conn.screenshot(path.join(ROOT, "tempt", "ui2-debug-" + reel.rid + ".png")).catch(() => null);
            process.exit(0);
          }
          if (rr.chipAria === "Nhãn AI đang bật") { log("  reel " + reel.rid + " -> UI2 da bat (skip)"); already++; results.push({ pageId: id, reel: reel.rid, ok: true, skipped: true }); continue; }
          log("  reel " + reel.rid + " -> UI2 chua xu ly (chip tat)");
          failed++;
          results.push({ pageId: id, reel: reel.rid, ok: false, error: "ui2-chip-off" });
          continue;
        }
        if (rr.skipped) { log("  reel " + reel.rid + " -> da co nhan AI (skip)"); already++; results.push({ pageId: id, reel: reel.rid, ok: true, skipped: true }); }
        else if (rr.labeled && rr.saved) {
          await conn.rpc("Page.navigate", { url: "https://www.facebook.com/reel/" + reel.rid }).catch(() => null);
          await G.sleep(4500);
          let vf = null;
          try { vf = await conn.evalJson(VERIFY_JS); } catch (e) { vf = { err: e.message.slice(0, 80) }; }
          if (vf && vf.on) { log("  reel " + reel.rid + " -> ĐÃ BẬT + LƯU (" + rr.sec + "s)" + (rr.saveOn ? "[save-on]" : "") + " + verify OK (tải lại trang) · chữ 'Nội dung AI' trên reel: " + (vf.reelChip ? "CÓ" : "KHONG")); labeled++; results.push({ pageId: id, reel: reel.rid, ok: true, labeled: true, verify: vf.mode, reelChip: !!vf.reelChip }); }
          else { log("  reel " + reel.rid + " -> FAIL verify sau khi tải lại " + JSON.stringify(vf).slice(0, 200)); failed++; results.push({ pageId: id, reel: reel.rid, ok: false, error: "verify-after-reload: " + JSON.stringify(vf).slice(0, 100) }); }
        }
        else {
          log("  reel " + reel.rid + " -> FAIL " + JSON.stringify(rr).slice(0, 9000));
          failed++;
          results.push({ pageId: id, reel: reel.rid, ok: false, error: JSON.stringify(rr).slice(0, 120) });
        }
      } catch (e) {
        log("  reel " + reel.rid + " EXC " + e.message);
        failed++;
        results.push({ pageId: id, reel: reel.rid, ok: false, error: e.message });
      }
      if (!CHECK) try { fs.writeFileSync(PROGRESS_FILE, JSON.stringify({ updatedAt: new Date().toISOString(), labeled, already, failed, results }, null, 1), "utf8"); } catch (e) {}
    }
  }

  try { await conn.closeTab(); } catch (e) {}
  try { conn.close(); } catch (e) {}
  if (CHECK) { try { fs.writeFileSync(path.join(ROOT, "tempt", "ai-check-results.json"), JSON.stringify({ updatedAt: new Date().toISOString(), labeled, already, failed, results }, null, 1), "utf8"); } catch (e) {} }
  log("XONG: labeled=" + labeled + " already=" + already + " failed=" + failed);
  console.log("AI_LABEL_RESULT " + JSON.stringify({ labeled, already, failed }).slice(0, 400));
  await G.sleep(500);
  process.exit(0);
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
