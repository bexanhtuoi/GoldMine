#!/usr/bin/env node
/**
 * run-post-new-batch.js — Chạy đăng bài mới (job POST) cho nhiều page bằng UI (via `via-post-new.js`),
 * kiểm chứng bằng `via-verify.js`, cập nhật Queue POST = DONE + NOTE và Page.STATUS = ACTIVE.
 *
 * Chạy: node scripts/run-post-new-batch.js --pages 22-30 --port 53241 --publish [--gap 25] [--stop-on-error] [--force]
 *   --port bỏ trống → tự tìm: Huy Hoàng = 9333; Võ Thanh Yến / Chiêm Quốc Trường = lấy cdp_port từ MateLogin Local API
 *   --publish: đăng thật (mặc định chạy khô tới tab Chia sẻ)
 *   --stop-on-error: dừng lô ngay khi có page lỗi (không sang page kế)
 *   --force: bỏ qua kiểm tra đã đăng hôm nay (data/via/post-done-<id>.json)
 */
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const SA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "gcp-sa.json"), "utf8"));
const b64 = (i) => Buffer.from(i).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
}
const PUBLISH = process.argv.includes("--publish");
const FORCE = process.argv.includes("--force");
const STOP_ON_ERROR = process.argv.includes("--stop-on-error");
const GAP = Number(arg("gap", "25"));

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

function vnNow() { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 19).replace("T", " "); }
function todayVn() { return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); }

const VIA_MATE = { "Võ Thanh Yến": "2. Võ Thanh Yến", "Chiêm Quốc Trường": "3. Chiêm Quốc Trường", "Hoàn Vi Đái": "1. Hoàn Vi Đái", "Jonathan Rivera": "4. Jonathan Rivera" };

async function matePort(viaName) {
  const conf = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".matelogin", "local-api.json"), "utf8"));
  const base = "http://127.0.0.1:" + conf.port;
  const r = await fetch(base + "/v1/profiles?page=1&page_size=100", { headers: { authorization: "Bearer " + conf.token } });
  const j = await r.json();
  const items = (j.data && j.data.items) || [];
  const want = VIA_MATE[viaName] || viaName;
  const p = items.find((it) => it.name === want || it.name === viaName);
  if (!p) throw new Error("Không thấy profile MateLogin '" + want + "'");
  if (String(p.status) !== "running" || !p.cdp_port) throw new Error("Profile '" + want + "' chưa chạy (status " + p.status + ") — nhờ anh/main mở profile trước");
  return Number(p.cdp_port);
}

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}

(async () => {
  const tok = await token();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
  const auth = { authorization: "Bearer " + tok, "content-type": "application/json" };
  const getVals = async (r, opt) => (await (await fetch(`${base}/values/${encodeURIComponent(r)}?valueRenderOption=${opt || "UNFORMATTED_VALUE"}`, { headers: auth })).json()).values || [];
  const putVals = async (r, values, opt) => {
    const res = await fetch(`${base}/values/${encodeURIComponent(r)}?valueInputOption=${opt || "RAW"}`, { method: "PUT", headers: auth, body: JSON.stringify({ values }) });
    if (!res.ok) throw new Error("PUT " + r + " " + res.status + " " + (await res.text()).slice(0, 200));
  };

  const ids = parseIds(arg("pages", ""));
  if (!ids.length) throw new Error("Thiếu --pages (vd 22-30)");

  const pageRows = await getVals("Page!A2:G200");
  const pageById = {};
  pageRows.forEach((r, i) => { const id = String(r[0] || "").trim(); if (id) pageById[id] = { row: i + 2, id, storyId: String(r[1] || "").trim() || id, name: String(r[2] || ""), asset: String(r[3] || ""), link: String(r[4] || ""), status: String(r[5] || "").toUpperCase(), via: String(r[6] || "").trim() }; });

  let port = Number(arg("port", 0)) || 0;
  const results = [];

  for (let idx = 0; idx < ids.length; idx++) {
    const pid = ids[idx];
    const p = pageById[pid];
    if (!p) { console.log("BỎ #" + pid + " — không có trong Page"); results.push({ pageId: pid, ok: false, error: "no page" }); if (STOP_ON_ERROR) break; continue; }

    if (!port) {
      port = p.via === "Huy Hoàng" ? 9333 : await matePort(p.via);
      console.log("Cổng CDP cho via '" + p.via + "': " + port);
    }

    const storyId = p.storyId;
    const videoPath = path.join("C:\\Users\\PC\\Downloads\\story-video-2", storyId + ".mp4");
    const capPath = path.join(ROOT, "data", "via", "cap-" + pid + ".txt");
    if (!fs.existsSync(videoPath)) { const e = "thiếu video " + videoPath; console.log("BỎ #" + pid + " — " + e); results.push({ pageId: pid, ok: false, error: e }); if (STOP_ON_ERROR) break; continue; }
    if (!fs.existsSync(capPath)) { const e = "thiếu caption " + capPath; console.log("BỎ #" + pid + " — " + e); results.push({ pageId: pid, ok: false, error: e }); if (STOP_ON_ERROR) break; continue; }

    // đã đăng hôm nay chưa?
    const doneFile = path.join(ROOT, "data", "via", "post-done-" + pid + ".json");
    try {
      const dj = JSON.parse(fs.readFileSync(doneFile, "utf8"));
      const day = new Date(Date.parse(dj.at || 0) + 7 * 3600 * 1000).toISOString().slice(0, 10);
      if (day === todayVn() && !FORCE) {
        console.log("BỎ #" + pid + " — đã đăng hôm nay (" + dj.at + ")");
        results.push({ pageId: pid, name: p.name, ok: true, skipped: true, reason: "đã đăng hôm nay" });
        continue;
      }
    } catch (e) {}

    console.log("\n===== POST #" + pid + " " + p.name + " (story " + storyId + " · via " + p.via + " · cổng " + port + ") =====");
    const started = Date.now();
    const args = ["scripts/via-post-new.js", "--page", pid, "--story", storyId, "--asset", p.asset, "--port", String(port), "--video", videoPath];
    if (PUBLISH) args.push("--publish");
    const res = spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf8", timeout: 360000, env: Object.assign({}, process.env, { NODE_NO_WARNINGS: "1" }) });
    const out = ((res.stdout || "") + "\n" + (res.stderr || "")).trim();
    console.log(out.split("\n").slice(-10).join("\n"));

    const postOk = res.status === 0 && (PUBLISH ? /DA DANG POST/.test(out) : /\[CHUA DANG\]/.test(out));
    let err = "";
    if (!postOk) {
      const m = out.match(/DỪNG: ([^\n]+)/) || out.match(/LOI: ([^\n]+)/);
      err = m ? m[0].slice(0, 220) : ("exit " + res.status + " " + out.split("\n").slice(-3).join(" ")).slice(0, 220);
    }

    // tìm job Queue POST PENDING của page (đọc lại mỗi lượt vì trigger có thể chèn job khác)
    const findQueueJob = async () => {
      const q = await getVals("Queue!A1:J500");
      let best = null;
      q.forEach((r, i) => {
        if (i === 0) return;
        if (String(r[1] || "").toUpperCase() !== "POST") return;
        if (String(r[2] || "").trim() !== String(pid)) return;
        const st = String(r[3] || "").toUpperCase();
        const id = Number(r[0]) || 0;
        if (st === "PENDING" && (!best || id > best.id)) best = { rowNum: i + 1, id, status: st, raw: r };
      });
      return best;
    };

    let verified = false;
    let vout = "";
    let durText = "";
    let sec = 0;

    if (postOk && PUBLISH) {
      for (let attempt = 0; attempt < 3 && !verified; attempt++) {
        if (attempt) await wait(45000);
        const v = spawnSync(process.execPath, ["scripts/via-verify.js", "--stt", storyId, "--asset", p.asset, "--port", String(port)], { cwd: ROOT, encoding: "utf8", timeout: 240000, env: Object.assign({}, process.env, { NODE_NO_WARNINGS: "1" }) });
        vout = ((v.stdout || "") + "\n" + (v.stderr || "")).trim();
        verified = v.status === 0 && /BAI MOI DA LEN/.test(vout);
      }
      console.log(vout.split("\n").slice(-3).join("\n"));
      try {
        const rows = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "via", "verify-" + storyId + ".json"), "utf8"));
        if (rows && rows[0] && rows[0].dur) {
          durText = rows[0].dur;
          const mm = durText.match(/(\d+):(\d{2})/);
          if (mm) sec = Number(mm[1]) * 60 + Number(mm[2]);
        }
      } catch (e) {}
    }

    const allOk = PUBLISH ? (postOk && verified) : postOk;
    if (PUBLISH && postOk && !verified) err = "verify (sau 3 lan): " + (vout.split("\n").slice(-2).join(" ")).slice(0, 150);

    if (PUBLISH && allOk) {
      const q = await findQueueJob();
      const storyNum = Number(storyId);
      if (q) {
        const stt = 496 + (storyNum - 21);
        const note = JSON.stringify({ stt, storyId: storyNum, sec: sec || 0, link: p.link || ("https://www.facebook.com/" + p.asset), note: "Story #" + storyNum + " · video " + storyNum + ".mp4 · " + (durText || sec + "s") + " · verify " + vnNow().slice(11, 16) + " " + vnNow().slice(8, 10) + "/" + vnNow().slice(5, 7) });
        await putVals("Queue!D" + q.rowNum, [["DONE"]], "RAW");
        await putVals("Queue!H" + q.rowNum, [[vnNow()]], "USER_ENTERED");
        await putVals("Queue!I" + q.rowNum + ":J" + q.rowNum, [["", note]], "RAW");
        console.log("   Queue #" + q.id + " → DONE · NOTE " + note);
      } else {
        console.log("   CẢNH BÁO: không thấy job POST PENDING cho page " + pid + " để đánh DONE");
      }
      // Page → ACTIVE (đăng xong chuyển active luôn — anh chốt 16/12)
      if (p.status !== "ACTIVE") {
        await putVals("Page!F" + p.row, [["ACTIVE"]], "RAW");
        console.log("   Page #" + pid + " → ACTIVE (đã đăng xong)");
      }
      fs.writeFileSync(doneFile, JSON.stringify({ page: pid, storyId: storyNum, asset: p.asset, dur: durText, sec, at: new Date().toISOString() }, null, 1), "utf8");
    } else if (!allOk) {
      const q = await findQueueJob();
      if (q) await putVals("Queue!I" + q.rowNum, [[err.slice(0, 200)]], "RAW");
    }

    results.push({ pageId: pid, name: p.name, storyId, ok: allOk, publish: PUBLISH, dur: durText, sec, tookSec: Math.round((Date.now() - started) / 1000), error: err });
    if (!allOk && STOP_ON_ERROR) { console.log("DỪNG LÔ do lỗi page " + pid + ": " + err); break; }
    if (GAP && idx < ids.length - 1 && allOk) await wait(GAP * 1000);
  }

  console.log("\nBATCH_RESULT " + JSON.stringify(results));
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
