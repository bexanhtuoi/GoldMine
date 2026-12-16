/** Sinh caption reup từ HOANGSHEET (Story.CAPTION_FACEBOOK) → data/via/cap-<Page.ID>.txt (đã lược PART 1/PART 2) */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const SA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "gcp-sa.json"), "utf8"));
const b64 = (i) => Buffer.from(i).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}

/**
 * Lược caption: bỏ header PART 1 (2 dòng đầu), cắt từ dòng PART 2 đứng riêng hoặc tiêu đề PART 2:/CHAPTER 2:
 * - KHÔNG cắt dòng hook PART 2 IS READY (hook thường nằm trước PART 2).
 * - Nếu caption gốc đặt hook/CTA ở CUỐI (sau phần PART 2 — vd Story 46, 47) → giữ lại khối hook + CTA ở cuối caption.
 */
function trimCaption(raw) {
  let text = String(raw || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  const lines = text.split("\n");

  // bỏ header PART 1 đứng riêng trong 2 dòng đầu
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

(async () => {
  const tok = await token();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
  const auth = { authorization: "Bearer " + tok };
  const getVals = async (r) => (await (await fetch(`${base}/values/${encodeURIComponent(r)}?valueRenderOption=UNFORMATTED_VALUE`, { headers: auth })).json()).values || [];

  const pages = (await getVals("Page!A2:G100")).filter((r) => String(r[0] || "").trim() && String(r[5] || "").toUpperCase() === "ACTIVE");
  const storyRows = await getVals("Story!A1:M400");
  const storyHead = (storyRows[0] || []).map((h) => String(h).trim().toUpperCase());
  const idCol = storyHead.indexOf("ID");
  const capCol = storyHead.indexOf("CAPTION_FACEBOOK");
  if (idCol < 0 || capCol < 0) throw new Error("Story thiếu cột ID/CAPTION_FACEBOOK — kiểm tra lại header");
  const capById = {};
  storyRows.slice(1).forEach((r) => { const id = String(r[idCol] || "").trim(); if (id) capById[id] = String(r[capCol] || ""); });

  const dir = path.join(ROOT, "data", "via");
  fs.mkdirSync(dir, { recursive: true });

  const rows = [];
  for (const p of pages) {
    const pid = String(p[0]).trim();
    const storyId = String(p[1] || "").trim() || pid;
    const raw = capById[storyId] || "";
    const cap = trimCaption(raw);
    const hasHook = /PART 2 IS READY/i.test(cap);
    const hasPart1 = /^\s*part\s*1\s*[:\-]?\s*$/im.test(cap.split("\n").slice(0, 2).join("\n"));
    const hasPart2 = /^\s*part\s*2\s*$/im.test(cap) || /^\s*(part|chapter)\s*2\s*[:\-]/im.test(cap);
    fs.writeFileSync(path.join(dir, "cap-" + pid + ".txt"), cap, "utf8");
    rows.push({ pageId: pid, name: String(p[2] || ""), asset: String(p[3] || ""), storyId, rawLen: raw.length, len: cap.length, hook: hasHook, badPart1: hasPart1, badPart2: hasPart2 });
  }
  rows.forEach((r) => console.log(`#${r.pageId} ${r.name.padEnd(20)} asset=${r.asset} cap ${r.rawLen}→${r.len} hook=${r.hook} bad1=${r.badPart1} bad2=${r.badPart2}`));
  console.log("Tổng:", rows.length, "| thiếu caption:", rows.filter((r) => !r.len).length, "| còn Part2:", rows.filter((r) => r.badPart2).length);
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
