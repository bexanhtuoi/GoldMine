/** Đối soát reup: điền NOTE + DONE cho page đã publish (done-*.json), retry các page thiếu. */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const SA = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "gcp-sa.json"), "utf8"));
const b64 = (i) => Buffer.from(i).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function token() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const c = b64(JSON.stringify({ iss: SA.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const s = crypto.createSign("RSA-SHA256").update(h + "." + c).sign(SA.private_key);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: h + "." + c + "." + b64(s) }) });
  return (await r.json()).access_token;
}

function vnTimeFromIso(iso) {
  const t = Date.parse(iso || "");
  if (!t) return "";
  return new Date(t + 7 * 3600 * 1000).toISOString().slice(0, 19).replace("T", " ");
}

(async () => {
  const tok = await token();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}`;
  const auth = { authorization: "Bearer " + tok, "content-type": "application/json" };
  const getVals = async (r) => (await (await fetch(`${base}/values/${encodeURIComponent(r)}?valueRenderOption=UNFORMATTED_VALUE`, { headers: auth })).json()).values || [];
  const put = async (range, values) => fetch(`${base}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, { method: "PUT", headers: auth, body: JSON.stringify({ values }) });

  const pages = (await getVals("Page!A2:G100")).filter((r) => String(r[0] || "").trim());
  const pageById = {};
  pages.forEach((r) => { pageById[String(r[0]).trim()] = { id: String(r[0]).trim(), name: String(r[2] || ""), asset: String(r[3] || ""), link: String(r[4] || ""), via: String(r[6] || "").trim() }; });

  const queue = (await getVals("Queue!A2:J300")).filter((r) => String(r[0] || "").trim() !== "");
  const qRow = {};
  queue.forEach((r, i) => { if (String(r[1]).toUpperCase() === "REUP") qRow[String(r[2]).trim()] = { rowNum: i + 2, status: String(r[3] || "").toUpperCase() }; });

  const doneDir = path.join(ROOT, "data", "via");
  const doneInfo = {};
  fs.readdirSync(doneDir).filter((f) => /^done-\d+\.json$/.test(f)).forEach((f) => {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(doneDir, f), "utf8"));
      doneInfo[String(j.stt)] = j;
    } catch (e) {}
  });

  const missing = [];
  let updated = 0;

  for (const id of Object.keys(qRow)) {
    const page = pageById[id];
    if (!page) continue;
    const done = doneInfo[id];
    if (done && String(done.at || "").slice(0, 10) === new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)) {
      const trim = done.trim || {};
      const note = { sec: Number(trim.outSec || trim.pickedDur || 0) || 0, src: Number((done.source || {}).dur || 0) || 0, link: page.link || ("https://www.facebook.com/" + page.asset), note: String(trim.note || "") };
      const row = qRow[id].rowNum;
      await put(`Queue!D${row}:J${row}`, [["DONE", 0, "", "", vnTimeFromIso(done.at), "", JSON.stringify(note)]]);
      updated++;
      console.log("DONE #" + id + " " + page.name + " | " + note.sec + "s (nguồn " + note.src + "s)");
    } else if (!done) {
      missing.push(id);
    } else {
      console.log("BỎ qua #" + id + " — done file cũ (" + done.at + ")");
    }
  }
  console.log("Đã cập nhật DONE+NOTE:", updated, "| thiếu done file:", missing.join(",") || "(không)");

  // Retry các page thiếu (1 lần mỗi page)
  for (const id of missing) {
    const page = pageById[id];
    if (!page) continue;
    const port = page.via === "Hoàn Vi Đái" ? "49331" : "9333";
    console.log("\n--- RETRY #" + id + " " + page.name + " (cổng " + port + ") ---");
    const res = spawnSync(process.execPath, ["scripts/via-reup.js", "--stt", id, "--asset", page.asset, "--port", port, "--publish"], { cwd: ROOT, encoding: "utf8", timeout: 200000, env: Object.assign({}, process.env, { NODE_NO_WARNINGS: "1" }) });
    const out = ((res.stdout || "") + "\n" + (res.stderr || "")).trim();
    console.log(out.split("\n").slice(-4).join("\n"));
    const ok = res.status === 0 && /DA DANG STT/.test(out);
    if (ok) {
      await wait(1200);
      const j = JSON.parse(fs.readFileSync(path.join(doneDir, "done-" + id + ".json"), "utf8"));
      const trim = j.trim || {};
      const note = { sec: Number(trim.outSec || trim.pickedDur || 0) || 0, src: Number((j.source || {}).dur || 0) || 0, link: page.link || ("https://www.facebook.com/" + page.asset), note: "" };
      const row = qRow[id].rowNum;
      await put(`Queue!D${row}:J${row}`, [["DONE", 0, "", "", vnTimeFromIso(j.at), "", JSON.stringify(note)]]);
      console.log("→ DONE #" + id + " | " + note.sec + "s");
    } else {
      const row = qRow[id].rowNum;
      const m = out.match(/"err":"([A-Z_]+)"/);
      await put(`Queue!I${row}`, [[("retry fail: " + (m ? m[1] : "exit " + res.status)).slice(0, 180)]]);
      console.log("→ vẫn lỗi #" + id + ":", m ? m[1] : "exit " + res.status);
    }
    await wait(15000);
  }

  await wait(1500);
  const back = await getVals("Queue!A2:J30");
  console.log("\n=== Queue sau đối soát ===");
  back.forEach((r) => { if (String(r[1]).toUpperCase() === "REUP") console.log(r[2] + " | " + r[3] + " | " + (r[9] || "")); });
})().catch((e) => { console.error("LOI:", e.message); process.exitCode = 1; });
