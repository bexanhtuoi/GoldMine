#!/usr/bin/env node
/**
 * reup.js — Reup video lên fanpage, chạy trên máy (API + ffmpeg), KHÔNG qua Apps Script.
 *
 * Luồng 1 page:
 *   1. Lấy Story của page (Page.STORY_ID) → caption cắt sẵn (rule đăng bài)
 *   2. Cắt video gốc bằng ffmpeg: đầu 0,5–1,0s + đuôi 1,0–2,0s (NGẪU NHIÊN mỗi ngày)
 *   3. Kiểm tra file cắt bằng ffprobe: 27–29s (với gốc 30,04s), ≥540×960, đúng 9:16
 *   4. Đăng reel: start → rupload bytes → finish {PUBLISHED, description, is_ai_generated}
 *   5. Đọc lại trạng thái: publish_status = published, đọc length thật
 *
 * Chạy khô (mặc định):
 *   node scripts/reup.js --pages 1-3
 * Đăng thật:
 *   node scripts/reup.js --pages 1-3 --go
 * Nghỉ giữa các page:
 *   node scripts/reup.js --pages 1-10 --go --gap 20
 *
 * Cờ:
 *   --pages 1-10 | 1,3,5      chọn page theo ID nội bộ (mặc định: mọi page ACTIVE)
 *   --dir <path>              thư mục video gốc (mặc định C:\Users\PC\Downloads\story-video)
 *   --gap <phút>              nghỉ giữa các page (mặc định 0)
 *   --force                   cho đăng lại page đã reup hôm nay
 *   --go                      đăng thật (không có = chạy khô)
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const SHEET_ID = "1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U";
const GRAPH = "https://graph.facebook.com/v27.0";
const SA_PATH = path.join(ROOT, "data", "gcp-sa.json");
const TOKEN_PATH = path.join(ROOT, "data", "fb-token.txt");
const LOG_PATH = path.join(ROOT, "data", "reup-log.jsonl");

const MIN_SECONDS = 15;
const HEAD_MIN = 0.5;
const HEAD_MAX = 1.0;
const TAIL_MIN = 1.0;
const TAIL_MAX = 2.0;

/* ---------- tham số dòng lệnh ---------- */

function parseArgs(argv) {
  const args = {
    pages: "",
    dir: "C:\\Users\\PC\\Downloads\\story-video",
    gap: 0,
    force: false,
    go: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const value = argv[i];

    if (value === "--pages") args.pages = argv[++i] || "";
    else if (value === "--dir") args.dir = argv[++i] || args.dir;
    else if (value === "--gap") args.gap = Number(argv[++i] || 0) || 0;
    else if (value === "--force") args.force = true;
    else if (value === "--go") args.go = true;
    else if (value === "--help" || value === "-h") args.help = true;
  }

  return args;
}

function wantedPages(spec) {
  const text = String(spec || "").trim();

  if (!text) return null;

  const ids = new Set();

  text.split(",").forEach(function (part) {
    const piece = part.trim();
    const range = piece.match(/^(\d+)\s*[-–]\s*(\d+)$/);

    if (range) {
      const from = Number(range[1]);
      const to = Number(range[2]);

      for (let i = Math.min(from, to); i <= Math.max(from, to); i++) ids.add(i);
      return;
    }

    if (/^\d+$/.test(piece)) ids.add(Number(piece));
  });

  return ids;
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function stamp() {
  const now = new Date();
  const pad = function (n) { return String(n).padStart(2, "0"); };

  return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) +
    " " + pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
}

function today() {
  return stamp().slice(0, 10);
}

function logLine(entry) {
  try {
    fs.appendFileSync(LOG_PATH, JSON.stringify(entry) + "\n", "utf8");
  } catch (error) {
    console.log("  ⚠ không ghi được log:", error.message);
  }
}

/* ---------- ffmpeg / ffprobe ---------- */

function probe(file) {
  const out = execFileSync("ffprobe", [
    "-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height,duration",
    "-of", "csv=p=0", file,
  ], { encoding: "utf8" }).trim();

  const parts = out.split(",");

  return {
    width: Number(parts[0]),
    height: Number(parts[1]),
    duration: Number(parts[2]),
  };
}

function cutVideo(source, target, head, tail) {
  const outDuration = Math.max(0, probe(source).duration - head - tail);

  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-ss", String(head.toFixed(2)),
    "-i", source,
    "-t", String(outDuration.toFixed(2)),
    "-c:v", "libx264", "-crf", "20", "-preset", "medium",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart",
    target,
  ]);

  return outDuration;
}

/* ---------- Google Sheets ---------- */

const b64url = (input) =>
  Buffer.from(input).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");

async function sheetToken() {
  const sa = JSON.parse(fs.readFileSync(SA_PATH, "utf8"));
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const signature = crypto.createSign("RSA-SHA256").update(header + "." + claim).sign(sa.private_key);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: header + "." + claim + "." + b64url(signature),
    }),
  });
  const body = await res.json();

  if (!body.access_token) throw new Error("không lấy được token Sheets: " + JSON.stringify(body).slice(0, 200));

  return body.access_token;
}

async function readRange(token, range) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE`,
    { headers: { authorization: `Bearer ${token}` } }
  );
  const body = await res.json();

  if (!body.values) throw new Error("đọc " + range + " lỗi: " + JSON.stringify(body).slice(0, 200));

  return body.values;
}

/* ---------- Facebook ---------- */

async function fbJson(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  let body;

  try { body = JSON.parse(text); } catch (error) { body = { raw: text.slice(0, 300) }; }

  return { status: res.status, ok: res.ok, body: body };
}

async function pageTokens(userToken) {
  const map = {};
  let after = "";

  for (let page = 0; page < 10; page++) {
    const url = GRAPH + "/me/accounts?fields=id,name,access_token&limit=100" +
      (after ? "&after=" + encodeURIComponent(after) : "");
    const res = await fbJson(url, { headers: { authorization: "Bearer " + userToken } });

    if (!res.ok) throw new Error("me/accounts lỗi: " + JSON.stringify(res.body).slice(0, 240));

    (res.body.data || []).forEach(function (item) { map[item.id] = item.access_token; });

    after = res.body.paging && res.body.paging.cursors ? res.body.paging.cursors.after : "";

    if (!after || !(res.body.data || []).length) break;
  }

  return map;
}

async function publishReel(pageId, pageToken, fileBuffer, caption) {
  const start = await fbJson(GRAPH + "/" + pageId + "/video_reels", {
    method: "POST",
    headers: { authorization: "Bearer " + pageToken, "content-type": "application/json" },
    body: JSON.stringify({ upload_phase: "start" }),
  });

  if (!start.ok || !start.body.video_id) {
    throw new Error("start lỗi: " + JSON.stringify(start.body).slice(0, 240));
  }

  const videoId = start.body.video_id;
  const uploadUrl = String(start.body.upload_url || "").replace("/video-upload/", "/video-upload/v27.0/");

  const upload = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      authorization: "OAuth " + pageToken,
      offset: "0",
      file_size: String(fileBuffer.length),
      "content-type": "application/octet-stream",
    },
    body: fileBuffer,
  });

  const uploadBody = await upload.text();

  if (!upload.ok) throw new Error("upload lỗi " + upload.status + ": " + uploadBody.slice(0, 200));

  const finish = await fbJson(GRAPH + "/" + pageId + "/video_reels", {
    method: "POST",
    headers: { authorization: "Bearer " + pageToken, "content-type": "application/json" },
    body: JSON.stringify({
      upload_phase: "finish",
      video_id: videoId,
      video_state: "PUBLISHED",
      description: caption,
      is_ai_generated: true,
    }),
  });

  if (!finish.ok) throw new Error("finish lỗi: " + JSON.stringify(finish.body).slice(0, 260));

  return { videoId: videoId, postId: finish.body.post_id || "" };
}

async function waitPublished(videoId, pageToken) {
  let last = {};

  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fbJson(GRAPH + "/" + videoId + "?fields=id,status,length", {
      headers: { authorization: "Bearer " + pageToken },
    });

    if (!res.ok) throw new Error("đọc trạng thái lỗi: " + JSON.stringify(res.body).slice(0, 200));

    const phase = (res.body.status || {});

    last = {
      videoStatus: phase.video_status || "",
      publishStatus: (phase.publishing_phase || {}).publish_status || "",
      length: Number(res.body.length || 0),
    };

    if (last.publishStatus === "published" || (last.videoStatus === "ready" && last.length > 0)) return last;

    await sleep(3000);
  }

  return last;
}

/* ---------- cắt caption (giống rule đăng bài) ---------- */

function captionForPost(raw) {
  const lines = String(raw || "").split(/\r?\n/);
  const kept = [];
  let started = false;
  let seen = 0;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const value = line.trim();

    if (value) seen++;

    if (isPartOneHeader(value, seen, started)) continue;
    if (isPartTwoStart(value)) break;
    if (!value && !started) continue;

    started = true;
    kept.push(line.replace(/\s+$/, ""));
  }

  while (kept.length && !kept[kept.length - 1].trim()) kept.pop();

  return kept.join("\n");
}

function isPartOneHeader(value, seen, started) {
  if (started || seen > 2 || !value || value.length > 120) return false;

  return /^(PART|CHAPTER)\s*1\s*([:\-–—].*)?$/i.test(value);
}

function isPartTwoStart(value) {
  if (!value) return false;

  const isHeading = /^[^\p{L}\p{N}]{0,3}\s*(PART|CHAPTER)\s*(2|TWO)\b/iu.test(value);
  const isHook = /\b(PART|CHAPTER)\s*(2|TWO)\s*(IS\s+)?(READY|HERE|OUT)\b/i.test(value);

  if (isHeading && !isHook) return true;

  return [
    /^[^\p{L}\p{N}]{0,3}\s*NEXT\s+PART\s+(IN|ON|BELOW)\b/iu,
    /\b(FULL|WHOLE)\s+STORY\s+(IS\s+)?(IN|BELOW|HERE)\b/i,
    /\bLINK\s+(IS\s+)?IN\s+(THE\s+|MY\s+)?(FIRST\s+)?COMMENT/i,
  ].some(function (pattern) { return pattern.test(value); });
}

/* ---------- main ---------- */

(async () => {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.log(fs.readFileSync(__filename, "utf8").split("*/")[0]);
    return;
  }

  console.log("=== REUP ===");
  console.log("Chế độ:", args.go ? "ĐĂNG THẬT (--go)" : "CHẠY KHÔ (thêm --go để đăng)");
  console.log("Thư mục video:", args.dir);
  console.log("Thời gian:", stamp());

  if (!fs.existsSync(SA_PATH)) throw new Error("thiếu data/gcp-sa.json");
  if (!fs.existsSync(args.dir)) throw new Error("không có thư mục video: " + args.dir);

  const sheet = await sheetToken();
  const pageRows = (await readRange(sheet, "Page!A2:J50")).filter(function (row) {
    return String(row[0] || "").trim() && String(row[6] || "").toUpperCase() === "ACTIVE";
  });
  const storyRows = await readRange(sheet, "Story!A2:K200");

  const stories = {};
  storyRows.forEach(function (row) {
    const id = String(row[0] || "").trim();

    if (id) stories[id] = String(row[5] || "");
  });

  const wanted = wantedPages(args.pages);
  const targets = pageRows
    .map(function (row) {
      return {
        id: Number(row[0]),
        storyId: String(row[1] || row[0]).trim(),
        name: String(row[2] || ""),
        pageId: String(row[3] || "").trim(),
      };
    })
    .filter(function (page) {
      if (wanted) return wanted.has(page.id);
      return true;
    });

  if (!targets.length) throw new Error("không có page ACTIVE nào khớp --pages");

  /* token + page tokens (bỏ qua trong chạy khô nếu thiếu file) */
  let userToken = "";
  let tokens = {};

  if (fs.existsSync(TOKEN_PATH)) {
    userToken = fs.readFileSync(TOKEN_PATH, "utf8").trim();
  }

  if (userToken) {
    try {
      tokens = await pageTokens(userToken);
      console.log("Page token:", Object.keys(tokens).length, "page");
    } catch (error) {
      if (args.go) throw error;
      console.log("⚠ token lỗi (chạy khô bỏ qua):", error.message.slice(0, 160));
    }
  } else if (args.go) {
    throw new Error("thiếu " + TOKEN_PATH + " — dán system user token vào file này");
  } else {
    console.log("⚠ chưa có data/fb-token.txt — chạy khô vẫn được, --go thì cần token");
  }

  /* log hôm nay để chặn đăng lại */
  const doneToday = {};
  if (fs.existsSync(LOG_PATH)) {
    fs.readFileSync(LOG_PATH, "utf8").split("\n").filter(Boolean).forEach(function (line) {
      try {
        const item = JSON.parse(line);

        if (String(item.ts || "").slice(0, 10) !== today()) return;
        if (item.publish !== "published" && item.videoStatus !== "ready") return;

        doneToday[String(item.pageId)] = item.videoId;
      } catch (error) {
        // dòng log hỏng thì bỏ qua
      }
    });
  }

  const cacheDir = path.join(args.dir, "reup");
  fs.mkdirSync(cacheDir, { recursive: true });

  const results = [];
  let failed = 0;

  for (let index = 0; index < targets.length; index++) {
    const page = targets[index];
    const prefix = "[" + (index + 1) + "/" + targets.length + "] " + page.name + " (ID " + page.id + ")";

    console.log("\n" + prefix);

    if (!page.pageId) {
      console.log("  ✗ thiếu PAGE_ID");
      failed++;
      results.push({ page: page.name, status: "thiếu PAGE_ID" });
      continue;
    }

    if (doneToday[String(page.id)] && !args.force) {
      console.log("  ⏭ hôm nay đã reup (video " + doneToday[String(page.id)] + ") — bỏ qua, --force để đăng lại");
      results.push({ page: page.name, status: "đã reup hôm nay" });
      continue;
    }

    const source = path.join(args.dir, page.storyId + ".mp4");

    if (!fs.existsSync(source)) {
      console.log("  ✗ không có video nguồn:", source);
      failed++;
      results.push({ page: page.name, status: "thiếu video " + page.storyId + ".mp4" });
      continue;
    }

    const caption = captionForPost(stories[page.storyId] || "");

    if (!caption) {
      console.log("  ✗ Story " + page.storyId + " không có caption");
      failed++;
      results.push({ page: page.name, status: "thiếu caption" });
      continue;
    }

    /* 1. random khung cắt trong ngày */
    const head = Number((HEAD_MIN + Math.random() * (HEAD_MAX - HEAD_MIN)).toFixed(2));
    const tail = Number((TAIL_MIN + Math.random() * (TAIL_MAX - TAIL_MIN)).toFixed(2));
    const src = probe(source);
    const expected = Number((src.duration - head - tail).toFixed(2));

    if (expected < MIN_SECONDS) {
      console.log("  ✗ cắt ra " + expected + "s < " + MIN_SECONDS + "s — bỏ page");
      failed++;
      results.push({ page: page.name, status: "video quá ngắn" });
      continue;
    }

    const target = path.join(cacheDir, page.storyId + "-" + today() + ".mp4");
    const cached = fs.existsSync(target);

    if (!cached) {
      console.log("  ✂ cắt: đầu " + head + "s · đuôi " + tail + "s · dự kiến " + expected + "s");
      cutVideo(source, target, head, tail);
    } else {
      console.log("  ♻ dùng lại bản cắt hôm nay:", path.basename(target));
    }

    /* 2. kiểm chứng file cắt — dùng KHOẢNG cho phép (cache có khung cắt khác lần này) */
    const out = probe(target);
    const minLen = Math.max(MIN_SECONDS, Number((src.duration - 3.2).toFixed(2)));
    const maxLen = Number((src.duration - 0.8).toFixed(2));
    const okSize = out.width >= 540 && out.height >= 960;
    const inRange = out.duration >= minLen - 0.06 && out.duration <= maxLen + 0.06;
    const okLength = cached ? inRange : (inRange && Math.abs(out.duration - expected) <= 0.4);

    console.log("  🔍 file: " + out.width + "×" + out.height + " · " + out.duration.toFixed(2) + "s" +
      " · cho phép " + minLen + "–" + maxLen + "s" +
      (okSize ? "" : " ✗ dưới 540×960") + (okLength ? "" : " ✗ sai thời lượng") +
      (cached ? " (cache)" : ""));

    if (!okSize || !okLength) {
      failed++;
      results.push({ page: page.name, status: "file cắt không đạt" });
      continue;
    }

    console.log("  📝 caption: " + caption.length + " ký tự · kết: " + JSON.stringify(caption.slice(-60).replace(/\n/g, " ")));

    if (!args.go) {
      results.push({ page: page.name, status: "khô OK (chưa đăng)" });
      continue;
    }

    const pageToken = tokens[page.pageId];

    if (!pageToken) {
      console.log("  ✗ không có page token cho page này (kiểm tra Via/ENV)");
      failed++;
      results.push({ page: page.name, status: "thiếu page token" });
      continue;
    }

    try {
      const bytes = fs.readFileSync(target);
      const published = await publishReel(page.pageId, pageToken, bytes, caption);
      const state = await waitPublished(published.videoId, pageToken);

      console.log("  ✓ đăng xong: reel " + published.videoId +
        " · publish=" + (state.publishStatus || "?") +
        " · video=" + (state.videoStatus || "?") +
        " · length=" + (state.length || "?"));

      logLine({
        ts: stamp(),
        pageId: page.id,
        pageName: page.name,
        fbPageId: page.pageId,
        storyId: page.storyId,
        file: path.basename(target),
        cached: cached,
        head: cached ? null : head,
        tail: cached ? null : tail,
        expected: cached ? out.duration : expected,
        duration: out.duration,
        videoId: published.videoId,
        publish: state.publishStatus,
        videoStatus: state.videoStatus,
        length: state.length,
      });

      results.push({ page: page.name, status: "đã đăng " + published.videoId });
    } catch (error) {
      console.log("  ✗ lỗi đăng:", String(error.message).slice(0, 240));
      failed++;
      results.push({ page: page.name, status: "lỗi: " + String(error.message).slice(0, 120) });
      logLine({ ts: stamp(), pageId: page.id, pageName: page.name, storyId: page.storyId, error: String(error.message).slice(0, 300) });
    }

    if (args.gap > 0 && index < targets.length - 1) {
      console.log("  ⏳ nghỉ " + args.gap + " phút…");
      await sleep(args.gap * 60000);
    }
  }

  console.log("\n=== TỔNG KẾT ===");
  results.forEach(function (item) { console.log("  " + item.page + " — " + item.status); });
  console.log("Lỗi:", failed, "/", targets.length);

  if (args.go) console.log("Log:", LOG_PATH);

  process.exitCode = failed ? 1 : 0;
})().catch(function (error) {
  console.error("LỖI:", error.message);
  process.exitCode = 1;
});
