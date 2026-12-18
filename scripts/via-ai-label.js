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
  const acc = document.querySelector('[aria-label="Tài khoản, trang cá nhân của bạn"]');
  if (!acc) return JSON.stringify({ err: 'NO_ACC' });
  acc.click();
  let cands = [];
  for (let k = 0; k < 7 && !cands.length; k++) { await sleep(600); cands = [...document.querySelectorAll('[role="button"], [role="menuitem"], a')].filter((e) => e.getBoundingClientRect().width > 20 && norm(e.innerText).length < 40).sort((a, b) => norm(a.innerText).length - norm(b.innerText).length); }
  const direct = cands.find((e) => norm(e.innerText) === ('Chuyển sang ' + target));
  if (direct) { window.__swMark = 1; direct.click(); return JSON.stringify({ clicked: 'direct' }); }
  const seeAll = cands.find((e) => norm(e.innerText) === 'Xem tất cả trang cá nhân');
  if (!seeAll) return JSON.stringify({ err: 'NO_SEEALL', menu: norm(document.body.innerText).slice(0, 160) });
  seeAll.click();
  await sleep(1600);
  const dlg = [...document.querySelectorAll('[role="dialog"]')].sort((a, b) => norm(b.innerText).length - norm(a.innerText).length)[0];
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

/** Toàn bộ thao tác 1 reel trong page-context: dot → Chỉnh sửa thước phim → bật nhãn AI → Lưu → mở lại verify. */
const REEL_JS = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const visibleDots = () => [...document.querySelectorAll('[role="button"]')].filter((e) => e.getAttribute('aria-label') === 'Lựa chọn khác' && e.getBoundingClientRect().top >= 0 && e.getBoundingClientRect().top < window.innerHeight && e.getBoundingClientRect().width > 0);
  const openEdit = async () => {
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
    return { err: 'NO_SWITCH' };
  };

  let st = await openEdit();
  if (st.err) return JSON.stringify({ err: st.err, items: st.items || [] });
  if (st.sw.getAttribute('aria-checked') === 'true') return JSON.stringify({ skipped: true });

  st.sw.click();
  await sleep(900);
  const chk = st.sw.getAttribute('aria-checked');
  if (chk !== 'true') return JSON.stringify({ err: 'SWITCH_NOT_ON', chk });

  const save = [...document.querySelectorAll('[role="button"], button')].filter((e) => norm(e.innerText) === 'Lưu' && e.getBoundingClientRect().width > 0 && e.getAttribute('aria-disabled') !== 'true' && !e.disabled).pop();
  if (!save) return JSON.stringify({ err: 'NO_SAVE' });
  save.click();
  await sleep(3000);

  const st2 = await openEdit();
  if (st2.err) return JSON.stringify({ labeled: true, verified: false, verr: st2.err });
  return JSON.stringify({ labeled: true, verified: st2.sw.getAttribute('aria-checked') === 'true' });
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

    for (const reel of reels) {
      let rr = null;
      try {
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

        if (rr.skipped) { log("  reel " + reel.rid + " -> da co nhan AI (skip)"); already++; results.push({ pageId: id, reel: reel.rid, ok: true, skipped: true }); }
        else if (rr.labeled && rr.verified) { log("  reel " + reel.rid + " -> ĐÃ BẬT + LƯU + verify OK"); labeled++; results.push({ pageId: id, reel: reel.rid, ok: true, labeled: true }); }
        else {
          log("  reel " + reel.rid + " -> FAIL " + JSON.stringify(rr).slice(0, 120));
          failed++;
          results.push({ pageId: id, reel: reel.rid, ok: false, error: JSON.stringify(rr).slice(0, 120) });
        }
      } catch (e) {
        log("  reel " + reel.rid + " EXC " + e.message);
        failed++;
        results.push({ pageId: id, reel: reel.rid, ok: false, error: e.message });
      }
      try { fs.writeFileSync(PROGRESS_FILE, JSON.stringify({ updatedAt: new Date().toISOString(), labeled, already, failed, results }, null, 1), "utf8"); } catch (e) {}
    }
  }

  try { await conn.closeTab(); } catch (e) {}
  try { conn.close(); } catch (e) {}
  log("XONG: labeled=" + labeled + " already=" + already + " failed=" + failed);
  console.log("AI_LABEL_RESULT " + JSON.stringify({ labeled, already, failed }).slice(0, 400));
  await G.sleep(500);
  process.exit(0);
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
