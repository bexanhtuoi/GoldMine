#!/usr/bin/env node
/**
 * measure-reels.js — Đo view 5 reel mới nhất của các page ACTIVE bằng Chrome CDP (profile đã đăng nhập via Huy Hoàng).
 * Chạy: node scripts/measure-reels.js --port 9333 --pages 1-10
 *       node scripts/measure-reels.js --port 9333 --pages 1,3,5 --out tempt/measure-batch.json
 * Yêu cầu: Chrome đang mở cổng `port` (mặc định 9333, MMO data/chrome-auto Profile 1 "Work").
 * Kết quả: JSON [{ pageId (Page.ID), name, fbUrl, reels: [{ id, view }] , error?}]
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const b64 = (i) => Buffer.from(i).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

async function sheetToken() {
  const sa = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "gcp-sa.json"), "utf8"));
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(sa.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}

async function readPages() {
  const tok = await sheetToken();
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent("Page!A2:G200")}?valueRenderOption=UNFORMATTED_VALUE`, { headers: { authorization: "Bearer " + tok } });
  const rows = (await r.json()).values || [];
  return rows.filter((row) => String(row[0] || "").trim() !== "").map((row) => ({
    id: Number(row[0]), storyId: Number(row[1] || 0), name: String(row[2] || ""), pageId: String(row[3] || ""), status: String(row[5] || "").toUpperCase(), via: String(row[6] || ""),
  }));
}

function parseSelector(spec) {
  const ids = new Set();
  String(spec || "").split(",").forEach((part) => {
    const m = part.trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) { for (let i = Number(m[1]); i <= Number(m[2]); i++) ids.add(i); return; }
    const n = Number(part.trim());
    if (n) ids.add(n);
  });
  return ids;
}

function parseView(text) {
  const t = String(text || "").replace(/\u00a0/g, " ").trim();
  const m = t.match(/(\d+(?:[.,]\d+)?)\s*(K|M|N|nghìn|triệu)?/i);
  if (!m) return null;
  let n = Number(String(m[1]).replace(",", "."));
  const unit = String(m[2] || "").toLowerCase();
  if (unit === "k" || unit === "n" || unit === "nghìn") n *= 1000;
  if (unit === "m" || unit === "triệu") n *= 1000000;
  return Math.round(n);
}

async function newTab(port, url) {
  const r = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" });
  const tab = await r.json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
  let seq = 0; const pending = new Map();
  ws.addEventListener("message", (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const send = (method, params) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Page.navigate", { url });
  return {
    send,
    close: async () => { try { ws.close(); } catch {} try { await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`); } catch {} },
  };
}

const EXTRACT = `(function(){
  var main = document.querySelector('[role="main"]') || document.body;
  var links = Array.from(main.querySelectorAll('a[href*="/reel/"]')).map(function(a){return a.getAttribute('href');});
  var ids = Array.from(new Set(links.map(function(h){var m=(h||'').match(/reel\\/(\\d+)/);return m?m[1]:null;}).filter(Boolean)));
  var cards = [];
  ids.slice(0, 8).forEach(function(id){
    var a = main.querySelector('a[href*="/reel/' + id + '"]');
    var el = a, texts = [];
    for (var i = 0; i < 7 && el; i++, el = el.parentElement) {
      var t = (el.innerText || '').replace(/\\u00a0/g, ' ').replace(/\\n+/g, ' | ').trim();
      if (t && texts.indexOf(t) < 0 && t.length < 500) texts.push(t);
    }
    cards.push({ id: id, texts: texts });
  });
  return JSON.stringify({ url: location.href, ids: ids.slice(0, 8), cards: cards });
})()`;

async function measurePage(port, page) {
  const url = `https://www.facebook.com/profile.php?id=${page.pageId}&sk=reels_tab`;
  const tab = await newTab(port, url);
  try {
    let data = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      await wait(2500);
      if (attempt === 2) await tab.send("Runtime.evaluate", { expression: "window.scrollBy(0, 500)" });
      const res = await tab.send("Runtime.evaluate", { expression: EXTRACT, returnByValue: true });
      const val = res.result && res.result.result && res.result.result.value;
      if (!val) continue;
      try { data = JSON.parse(val); } catch { continue; }
      if (data.url && data.url.indexOf("login") >= 0) throw new Error("bị đẩy ra trang login");
      if (data.ids && data.ids.length) break;
    }
    if (!data || !data.ids) throw new Error("không thấy reel nào");
    const reels = [];
    for (const card of data.cards.slice(0, 5)) {
      let view = null;
      for (const t of card.texts) {
        if (/^[\d.,]+\s*(K|M|N|nghìn|triệu)?$/i.test(t)) { view = parseView(t); break; }
      }
      if (view === null) {
        const best = card.texts.find((t) => t.length <= 120 && /\d/.test(t)) || card.texts[0] || "";
        view = parseView(best);
      }
      reels.push({ id: card.id, view: view === null ? 0 : view, raw: card.texts.slice(0, 2) });
    }
    return { pageId: page.id, name: page.name, fbUrl: data.url, reels };
  } finally {
    await tab.close();
  }
}

(async () => {
  const port = Number(arg("port", "9333"));
  const wanted = parseSelector(arg("pages", ""));
  const pages = (await readPages()).filter((p) => p.status === "ACTIVE" && (wanted.size === 0 || wanted.has(p.id)));
  if (!pages.length) { console.error("Không có page nào khớp --pages " + arg("pages", "")); process.exitCode = 1; return; }
  console.log("Đo " + pages.length + " page qua cổng " + port + " …");
  const out = [];
  for (const page of pages) {
    const started = Date.now();
    try {
      const r = await measurePage(port, page);
      out.push(r);
      console.log("OK " + page.id + " " + page.name + " → " + r.reels.map((x) => x.id.slice(-6) + "=" + x.view).join(", ") + " (" + Math.round((Date.now() - started) / 1000) + "s)");
    } catch (e) {
      out.push({ pageId: page.id, name: page.name, reels: [], error: String(e.message).slice(0, 120) });
      console.log("LỖI " + page.id + " " + page.name + " → " + e.message);
    }
  }
  const outFile = arg("out", "");
  if (outFile) { fs.writeFileSync(outFile, JSON.stringify(out, null, 2)); console.log("Đã ghi " + outFile); }
  console.log("JSON_RESULT " + JSON.stringify(out));
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
