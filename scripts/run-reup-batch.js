#!/usr/bin/env node
/**
 * run-reup-batch.js — Chạy reup UI cho nhiều page (gọi via-reup.js + via-verify.js) và cập nhật Queue REUP.
 * Dùng: node scripts/run-reup-batch.js --pages 3-6 --publish
 *       node scripts/run-reup-batch.js --pages 3,4,5 --gap 25
 * Tự chọn cổng theo Page.VIA_NAME: Huy Hoàng -> 9333, Hoàn Vi Đái -> 49351/49331...
 * Cập nhật Queue (JOB=REUP, REF_ID=Page.ID): STATUS=DONE, FINISHED_AT=now (trigger báo Telegram); lỗi giữ PENDING + ERROR.
 */
const fs = require("fs");
const path = require("path");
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
// --no-queue: KHÔNG ghi Queue (rule Notify 18/12/2026: subagent chỉ chạy + kiểm chứng + trả kết quả; main chốt DONE đồng loạt cuối lượt)
const NO_QUEUE = process.argv.includes("--no-queue");
// Mặc định dùng via-reup-manual.js (kéo tay về hết thanh gốc + cắt 0,7s/1,4s — 16/12/2026: an toàn cho MỌI video, không bỏ page vì gợi ý Meta ngắn).
// Thêm --standard nếu muốn chạy bản cũ (chọn dropdown gợi ý cho video >22s).
const MANUAL = !process.argv.includes("--standard");
const GAP = Number(arg("gap", "20"));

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

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}

function vnNow() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 19).replace("T", " ");
}

(async () => {
  const tok = await token();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
  const auth = { authorization: "Bearer " + tok, "content-type": "application/json" };
  const getVals = async (r) => (await (await fetch(`${base}/values/${encodeURIComponent(r)}?valueRenderOption=UNFORMATTED_VALUE`, { headers: auth })).json()).values || [];

  const pages = (await getVals("Page!A2:G100")).filter((r) => String(r[0] || "").trim());
  const byId = {};
  pages.forEach((r) => { byId[String(r[0]).trim()] = { id: String(r[0]).trim(), name: String(r[2] || ""), asset: String(r[3] || ""), link: String(r[4] || ""), via: String(r[6] || "").trim(), status: String(r[5] || "").toUpperCase() }; });

  const ids = parseIds(arg("pages", ""));
  const queue = (await getVals("Queue!A2:I300")).filter((r) => String(r[0] || "").trim() !== "");
  // Chọn đúng job REUP của hôm nay: ưu tiên STATUS=PENDING, cùng hạng thì ID lớn hơn (tránh đụng job DONE cũ hôm qua)
  const qByPage = {};
  const qRank = {};
  queue.forEach((r, i) => {
    if (String(r[1]).toUpperCase() !== "REUP") return;
    const ref = String(r[2]).trim();
    const status = String(r[3] || "").toUpperCase();
    const id = Number(r[0]) || 0;
    const rank = (status === "PENDING" ? 1000000 : 0) + id;
    if (!qByPage[ref] || rank > qRank[ref]) {
      qByPage[ref] = { rowNum: i + 2, id: r[0], status: status };
      qRank[ref] = rank;
    }
  });

  const results = [];
  for (const id of ids) {
    const p = byId[String(id)];
    if (!p) { console.log("BỎ #" + id + " — không có trong Page"); results.push({ id, ok: false, error: "no page" }); continue; }
    if (p.status !== "ACTIVE") { console.log("BỎ #" + id + " — page " + p.status); results.push({ id, name: p.name, ok: false, error: "not ACTIVE" }); continue; }

    // Reup hằng ngày: mỗi page tối đa 1 video/ngày → bỏ qua nếu done-<id>.json đã có của hôm nay (trừ --force)
    try {
      const dj = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "via", "done-" + p.id + ".json"), "utf8"));
      const day = new Date(Date.parse(dj.at || 0) + 7 * 3600 * 1000).toISOString().slice(0, 10);
      const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
      if (day === today && !FORCE) {
        console.log("BỎ #" + id + " — đã reup hôm nay (" + dj.at + ")");
        results.push({ id: id, name: p.name, ok: true, skipped: true, reason: "đã reup hôm nay" });
        continue;
      }
    } catch (e) {}

    // Page hôm nay đã đăng bài mới (POST) → không reup nữa (anh chốt 16/12/2026; trừ --force)
    try {
      const pj = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "via", "post-done-" + p.id + ".json"), "utf8"));
      const pday = new Date(Date.parse(pj.at || 0) + 7 * 3600 * 1000).toISOString().slice(0, 10);
      const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
      if (pday === today && !FORCE) {
        console.log("BỎ #" + id + " — đã đăng bài mới hôm nay (" + pj.at + ") → không reup");
        results.push({ id: id, name: p.name, ok: true, skipped: true, reason: "đã đăng bài mới hôm nay" });
        continue;
      }
    } catch (e) {}

    const port = Number(arg("port", p.via === "Hoàn Vi Đái" ? "49331" : "9333"));
    console.log("\n===== REUP #" + id + " " + p.name + " (via " + p.via + " · cổng " + port + ") =====");
    const started = Date.now();
    const args = [MANUAL ? "scripts/via-reup-manual.js" : "scripts/via-reup.js", "--stt", p.id, "--asset", p.asset, "--port", String(port)];
    if (PUBLISH) args.push("--publish");
    const res = spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf8", timeout: 180000, env: Object.assign({}, process.env, { NODE_NO_WARNINGS: "1" }) });
    const out = ((res.stdout || "") + "\n" + (res.stderr || "")).trim();
    console.log(out.split("\n").slice(-8).join("\n"));

    let ok = res.status === 0 && /DA DANG STT|CHUA DANG/.test(out);
    let err = "";
    if (!ok) {
      const m = out.match(/"err":"([A-Z_]+)"/) || out.match(/DUNG: ([^\n]+)/);
      err = m ? m[0].slice(0, 160) : ("exit " + res.status);
    }

    if (ok && PUBLISH) {
      // Meta hiển thị bài mới trễ 1–2 phút → verify lần 1 có thể chỉ ra "ghi nhan"; thử lại tối đa 2 lần
      let vok = false; let vout = "";
      for (let attempt = 0; attempt < 3 && !vok; attempt++) {
        if (attempt) await wait(45000);
        const v = spawnSync(process.execPath, ["scripts/via-verify.js", "--stt", p.id, "--asset", p.asset, "--port", String(port)], { cwd: ROOT, encoding: "utf8", timeout: 180000, env: Object.assign({}, process.env, { NODE_NO_WARNINGS: "1" }) });
        vout = ((v.stdout || "") + "\n" + (v.stderr || "")).trim();
        vok = v.status === 0 && /BAI MOI DA LEN/.test(vout);
      }
      console.log(vout.split("\n").slice(-5).join("\n"));
      ok = vok;
      if (!ok) err = "verify (sau 3 lan): " + (vout.split("\n").slice(-3).join(" ")).slice(0, 130);
    }

    // cập nhật Queue: DONE + NOTE JSON {sec, src, link, note} (bỏ khi --no-queue)
    const q = qByPage[p.id];
    if (NO_QUEUE) {
      console.log("NO_QUEUE: khong ghi Queue cho #" + id + " (" + (ok && PUBLISH ? "OK" : "FAIL " + err) + ")");
    } else if (q) {
      if (ok && PUBLISH) {
        let note = { sec: 0, src: 0, link: p.link || ("https://www.facebook.com/" + p.asset), note: "" };
        try {
          const j = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "via", "done-" + p.id + ".json"), "utf8"));
          const trim = j.trim || {};
          note.sec = Number(trim.outSec || trim.pickedDur || 0) || 0;
          note.src = Number((j.source || {}).dur || 0) || 0;
          note.note = String(trim.note || "");
        } catch (e) {}
        await fetch(`${base}/values/${encodeURIComponent("Queue!D" + q.rowNum)}?valueInputOption=RAW`, { method: "PUT", headers: auth, body: JSON.stringify({ values: [["DONE"]] }) });
        await fetch(`${base}/values/${encodeURIComponent("Queue!H" + q.rowNum)}?valueInputOption=USER_ENTERED`, { method: "PUT", headers: auth, body: JSON.stringify({ values: [[vnNow()]] }) });
        await fetch(`${base}/values/${encodeURIComponent("Queue!I" + q.rowNum + ":J" + q.rowNum)}?valueInputOption=RAW`, { method: "PUT", headers: auth, body: JSON.stringify({ values: [["", JSON.stringify(note)]] }) });
      } else if (!ok) {
        await fetch(`${base}/values/${encodeURIComponent("Queue!I" + q.rowNum)}?valueInputOption=RAW`, { method: "PUT", headers: auth, body: JSON.stringify({ values: [[err.slice(0, 200)]] }) });
      }
    }

    results.push({ id: id, name: p.name, ok: ok, publish: PUBLISH, sec: Math.round((Date.now() - started) / 1000), error: err });
    if (GAP && id !== ids[ids.length - 1]) await wait(GAP * 1000);
  }

  console.log("\nBATCH_RESULT " + JSON.stringify(results));
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
