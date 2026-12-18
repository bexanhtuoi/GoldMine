/**
 * apply-measure.js — Ghi kết quả đo view (JSON từ measure-reels.js) vào HOANGSHEET:
 *   - thêm reel mới vào tab Reel (kèm công thức D VIEW / F LAST_STATIS_AT / G STATUS);
 *   - append lịch sử vào tab Stats (USER_ENTERED, giờ VN);
 *   - đọc lại kiểm chứng.
 *
 * Chạy: node scripts/apply-measure.js --files tempt/measure-1-5.json,tempt/measure-6-10.json
 * Cờ:
 *   --dry         chỉ in sẽ làm gì, không ghi
 *   --ts <text>   mốc giờ ghi vào Stats (mặc định: giờ VN hiện tại yyyy-MM-dd HH:mm:ss)
 *   --skip-same   không append Stats cho reel cũ có view không đổi so với lần ghi trước (tiết kiệm dòng)
 *   --fix-formulas  đặt lại công thức D/F/G cho TOÀN BỘ dòng Reel (mặc định chỉ đặt cho reel mới)
 *
 * Reel cũ KHÔNG bị xoá/sửa: chỉ nằm nguyên dòng, VIEW/LAST_STATIS_AT tự cập nhật nhờ công thức khi có dòng Stats mới.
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

const DRY = process.argv.includes("--dry");
const SKIP_SAME = process.argv.includes("--skip-same");
const FIX_FORMULAS = process.argv.includes("--fix-formulas");

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }),
  });
  return (await r.json()).access_token;
}

function nowVN() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 19).replace("T", " ");
}

const VIEW_F = (r) => `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$100000=REGEXEXTRACT($C${r};"/reel/([0-9]+)"));Stats!$D$2:$D$100000));"")`;
const LAST_F = (r) => `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$100000=REGEXEXTRACT($C${r};"/reel/([0-9]+)"));Stats!$E$2:$E$100000));"")`;
const STATUS_F = (r) => `=IF($E${r}=TRUE;"✅";IF(N($D${r})>5000;"🟡";""))`;

(async () => {
  const tok = await token();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
  const auth = { authorization: `Bearer ${tok}`, "content-type": "application/json" };
  const get = async (range, opt) => (await (await fetch(`${base}/values/${encodeURIComponent(range)}?valueRenderOption=${opt || "UNFORMATTED_VALUE"}`, { headers: { authorization: `Bearer ${tok}` } })).json()).values || [];
  const put = async (range, values, opt) => {
    const r = await fetch(`${base}/values/${encodeURIComponent(range)}?valueInputOption=${opt || "USER_ENTERED"}`, { method: "PUT", headers: auth, body: JSON.stringify({ values }) });
    return { status: r.status, text: r.ok ? "" : (await r.text()).slice(0, 200) };
  };

  // 1. Đọc dữ liệu hiện tại
  const reelRows = await get("Reel!A2:G3000");
  const reelByFbId = {};
  let maxReelId = 0;
  let lastReelRow = 1;
  reelRows.forEach((r, i) => {
    if (String(r[0] || "").trim() === "") return;
    maxReelId = Math.max(maxReelId, Number(r[0]) || 0);
    lastReelRow = i + 2;
    const m = String(r[2] || "").match(/reel\/(\d+)/);
    if (m) reelByFbId[m[1]] = { id: Number(r[0]), row: i + 2, linked: r[4] === true || String(r[4]).toUpperCase() === "TRUE", view: r[3] };
  });

  const statsRows = await get("Stats!A2:E");
  let maxStatsId = 0;
  let lastStatsRow = 1;
  const lastViewByReel = {};
  statsRows.forEach((r, i) => {
    if (String(r[0] || "").trim() === "") return;
    maxStatsId = Math.max(maxStatsId, Number(r[0]) || 0);
    lastStatsRow = i + 2;
    const fbId = String(r[2] || "").trim();
    if (fbId) lastViewByReel[fbId] = Number(r[3]) || 0;
  });

  // 2. Gom kết quả đo
  const files = String(arg("files", "")).split(",").map((s) => s.trim()).filter(Boolean);
  if (!files.length) throw new Error("Thiếu --files");
  const measured = [];
  const seen = new Set();
  const errors = [];
  for (const f of files) {
    const full = path.isAbsolute(f) ? f : path.join(ROOT, f);
    const arr = JSON.parse(fs.readFileSync(full, "utf8"));
    for (const p of arr) {
      if (p.error || !p.reels || !p.reels.length) {
        errors.push({ pageId: p.pageId, name: p.name, error: p.error || "0 reel" });
        continue;
      }
      for (const rl of p.reels) {
        const fbId = String(rl.id);
        if (seen.has(fbId)) {
          console.log("TRÙNG reel " + fbId + " — bỏ lần sau");
          continue;
        }
        seen.add(fbId);
        measured.push({ pageInternal: Number(p.pageId), pageName: p.name, fbId: fbId, view: Number(rl.view) });
      }
    }
  }
  console.log("Files:", files.join(", "));
  console.log("Đo được: " + measured.length + " reel | page lỗi: " + JSON.stringify(errors));

  // 3. Thêm reel mới nếu có
  const newReels = [];
  const newFbIds = new Set();
  for (const m of measured) {
    if (reelByFbId[m.fbId]) continue;
    maxReelId++;
    newReels.push([maxReelId, m.pageInternal, "https://www.facebook.com/reel/" + m.fbId, "", false, "", ""]);
    reelByFbId[m.fbId] = { id: maxReelId, row: lastReelRow + newReels.length, linked: false };
    newFbIds.add(m.fbId);
    console.log("REEL MỚI #" + maxReelId + " page " + m.pageInternal + " " + m.pageName + " → " + m.fbId);
  }

  // 4. Chuẩn bị dòng Stats (bỏ reel cũ không đổi view nếu --skip-same)
  const statsOut = [];
  let skippedSame = 0;
  const ts = arg("ts", nowVN());
  for (const m of measured) {
    if (SKIP_SAME && !newFbIds.has(m.fbId) && lastViewByReel[m.fbId] === m.view) {
      skippedSame++;
      continue;
    }
    maxStatsId++;
    statsOut.push([maxStatsId, m.pageInternal, String(m.fbId), m.view, ts]);
  }

  if (DRY) {
    console.log("DRY RUN — không ghi gì. Reel mới: " + newReels.length + " | sẽ append " + statsOut.length + " dòng Stats từ ID " + (statsOut.length ? statsOut[0][0] : maxStatsId) + " (dòng " + (lastStatsRow + 1) + ")" + (skippedSame ? " | bỏ qua " + skippedSame + " reel không đổi view" : ""));
    return;
  }

  // 5. Ghi reel mới + công thức
  let reelLastRow = lastReelRow;
  if (newReels.length) {
    const start = lastReelRow + 1;
    const end = lastReelRow + newReels.length;
    const res = await put(`Reel!A${start}:G${end}`, newReels, "USER_ENTERED");
    console.log(`Ghi Reel!A${start}:G${end} (${newReels.length} reel mới) →`, res.status, res.text);
    reelLastRow = end;
  }

  const formulaStart = FIX_FORMULAS ? 2 : (lastReelRow + 1);
  const formulaEnd = FIX_FORMULAS ? reelLastRow : reelLastRow;
  if (formulaEnd >= formulaStart) {
    const colD = [];
    const colF = [];
    const colG = [];
    for (let r = formulaStart; r <= formulaEnd; r++) {
      colD.push([VIEW_F(r)]);
      colF.push([LAST_F(r)]);
      colG.push([STATUS_F(r)]);
    }
    for (const [col, values] of [["D", colD], ["F", colF], ["G", colG]]) {
      const res = await put(`Reel!${col}${formulaStart}:${col}${formulaEnd}`, values, "USER_ENTERED");
      console.log(`Công thức Reel!${col}${formulaStart}:${col}${formulaEnd} →`, res.status, res.text);
    }
  }

  // 6. Append Stats (USER_ENTERED)
  if (statsOut.length) {
    const startRow = lastStatsRow + 1;
    const endRow = lastStatsRow + statsOut.length;
    const resS = await put(`Stats!A${startRow}:E${endRow}`, statsOut, "USER_ENTERED");
    console.log(`Ghi Stats!A${startRow}:E${endRow} (${statsOut.length} dòng, ts=${ts}) →`, resS.status, resS.text);
  } else {
    console.log("Không có dòng Stats nào để ghi" + (skippedSame ? " (bỏ qua " + skippedSame + " reel không đổi view)" : "") + ".");
  }

  // 7. Đọc lại kiểm chứng
  await new Promise((r) => setTimeout(r, 4000));
  if (statsOut.length) {
    const startRow = lastStatsRow + 1;
    const endRow = lastStatsRow + statsOut.length;
    const statsAfter = await get(`Stats!A${startRow}:E${endRow}`);
    console.log("Đọc lại Stats:", statsAfter.length, "/", statsOut.length, "dòng");
    let mismatch = 0;
    statsAfter.forEach((row, i) => {
      const exp = statsOut[i];
      if (!exp || String(row[0]) !== String(exp[0]) || String(row[1]) !== String(exp[1]) || String(row[2]) !== String(exp[2]) || Number(row[3]) !== Number(exp[3]) || String(row[4]) !== String(exp[4])) {
        mismatch++;
        console.log("  LỆCH dòng " + (startRow + i) + ":", JSON.stringify(row), "≠", JSON.stringify(exp));
      }
    });
    console.log("Stats khớp:", (statsAfter.length - mismatch) + "/" + statsOut.length, "| ngày giờ kiểu:", statsAfter.length ? typeof statsAfter[0][4] + " (" + statsAfter[0][4] + ")" : "?");
  }

  const reelAfter = await get(`Reel!A2:G${reelLastRow}`);
  let emptyView = 0;
  const yellow = [];
  reelAfter.forEach((r) => {
    if (r[3] === undefined || r[3] === "") emptyView++;
    const st = String(r[6] || "");
    if (st.indexOf("🟡") >= 0) yellow.push({ id: r[0], link: r[2], view: r[3] });
  });
  console.log("Reel rows:", reelAfter.length, "| VIEW trống:", emptyView, "| 🟡:", JSON.stringify(yellow));
  if (skippedSame) console.log("Đã bỏ qua " + skippedSame + " reel cũ không đổi view (--skip-same).");
})().catch((e) => {
  console.error("LOI:", e.message);
  process.exitCode = 1;
});
