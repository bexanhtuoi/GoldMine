#!/usr/bin/env node
/**
 * make-post-captions.js — Sinh caption đăng bài mới từ HOANGSHEET (Story.CAPTION_FACEBOOK) → data/via/cap-<Page.ID>.txt
 * Lược giống reup: bỏ header PART 1 (2 dòng đầu), cắt từ dòng PART 2 đứng riêng / tiêu đề PART 2:, CHAPTER 2: (giữ dòng hook PART 2 IS READY).
 * Chạy: node scripts/make-post-captions.js [--pages 21-49]
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const SA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "gcp-sa.json"), "utf8"));
const b64 = (i) => Buffer.from(i).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
}
function parseIds(spec) {
  const ids = [];
  String(spec || "").split(",").forEach((part) => {
    const m = part.trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) { for (let i = Number(m[1]); i <= Number(m[2]); i++) ids.push(String(i)); return; }
    const n = Number(part.trim());
    if (n) ids.push(String(n));
  });
  return ids;
}

/**
 * Lược caption: bỏ header PART 1 (2 dòng đầu), cắt từ dòng PART 2 đứng riêng hoặc tiêu đề PART 2:/CHAPTER 2:
 * - KHÔNG cắt dòng hook PART 2 IS READY (hook thường nằm trước PART 2).
 * - Nếu caption gốc đặt hook/CTA ở CUỐI (sau phần PART 2 — vd Story 46, 47) → giữ lại khối hook + CTA ở cuối caption.
 */
function trimCaption(raw) {
  const text = String(raw || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  const lines = text.split("\n");
  let start = 0;
  for (let i = 0; i < Math.min(2, lines.length); i++) {
    if (/^\s*part\s*1\s*[:\-]?\s*$/i.test(lines[i])) { start = i + 1; break; }
    if (/^\s*part\s*1\s*[:\-]\s*\S/i.test(lines[i])) { start = i + 1; break; }
  }
  const hookIdx = lines.findIndex((l) => /PART\s*2\s*IS\s*READY/i.test(l));
  const out = [];
  let cutIdx = -1;
  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*part\s*2\s*$/i.test(line)) { cutIdx = i; break; }
    if (/^\s*(part|chapter)\s*2\s*[:\-]/i.test(line)) { cutIdx = i; break; }
    out.push(line);
  }
  let result = out.join("\n").trim();
  if (cutIdx >= 0 && hookIdx > cutIdx && !/PART\s*2\s*IS\s*READY/i.test(result)) {
    result += "\n\n" + lines.slice(hookIdx).join("\n").trim();
  }
  return result;
}

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}

module.exports = { trimCaption };

if (require.main === module) {
  (async () => {
    const tok = await token();
    const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
    const getVals = async (r) => (await (await fetch(`${base}/values/${encodeURIComponent(r)}?valueRenderOption=UNFORMATTED_VALUE`, { headers: { authorization: `Bearer ${tok}` } })).json()).values || [];

    const pages = (await getVals("Page!A2:G100")).filter((r) => String(r[0] || "").trim());
    const ids = parseIds(arg("pages", "21-49"));
    const storyRows = await getVals("Story!A1:L400");
    const head = (storyRows[0] || []).map((x) => String(x).trim().toUpperCase());
    const idCol = head.indexOf("ID");
    const capCol = head.indexOf("CAPTION_FACEBOOK");
    const capById = {};
    storyRows.slice(1).forEach((r) => { const id = String(r[idCol] || "").trim(); if (id) capById[id] = String(r[capCol] || ""); });
    const byId = {};
    pages.forEach((r) => { byId[String(r[0]).trim()] = r; });

    const dir = path.join(ROOT, "data", "via");
    fs.mkdirSync(dir, { recursive: true });
    let missing = 0;
    for (const pid of ids) {
      const p = byId[pid];
      if (!p) { console.log("BỎ #" + pid + " — không có trong Page"); missing++; continue; }
      const storyId = String(p[1] || "").trim() || pid;
      const raw = capById[storyId] || "";
      const cap = trimCaption(raw);
      fs.writeFileSync(path.join(dir, "cap-" + pid + ".txt"), cap, "utf8");
      const hook = /PART 2 IS READY/i.test(cap);
      const bad1 = /^\s*part\s*1\s*[:\-]?\s*$/im.test(cap.split("\n").slice(0, 2).join("\n"));
      const bad2 = /^\s*part\s*2\s*$/im.test(cap) || /^\s*(part|chapter)\s*2\s*[:\-]/im.test(cap);
      console.log(`#${pid} ${String(p[2] || "").padEnd(20)} story=${storyId} cap ${raw.length}→${cap.length} hook=${hook} bad1=${bad1} bad2=${bad2}`);
      if (!cap.length) missing++;
    }
    console.log("Tổng:", ids.length, "| thiếu caption:", missing);
  })().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
}
