# EXPLORE.md

> 📌 **Tài liệu lịch sử (khảo sát API đầu dự án 08/12/2026)** — nhiều kết luận đã được thay thế (CMS qua relay, ảnh ArgoLink jpeg, Apps Script thay Node). Trạng thái hiện tại xem `.opencode/AGENTS.md`.

> Các mục đánh dấu ✅ là **đã chạy thật và kiểm chứng** (ở bản MMO, ngày ghi kèm theo).
> Mục đánh dấu ⬜ là **chưa kiểm chứng** — chỉ là giả thuyết/hướng cần tra, không được dùng để kết luận.

---

## Vấn đề 1: Thay toàn bộ UI bằng API — làm được tới đâu?

**Bối cảnh**: bản MMO điều khiển Chrome thật (DOM/CDP) cho 6 việc: đăng/reup video, comment reel, đọc dashboard thống kê, ghi/đọc Google Sheet, tạo ảnh trong ChatGPT, tạo truyện trong CMS. Mỗi ngày đều phải vá vì UI đổi; tài khoản via từng bị checkpoint. Anh muốn kiểm tra API có thay được không.

**Những gì đã chứng minh được (từ MMO, không cần làm lại)**
1. ✅ **Tạo truyện trên CMS OnePublish bằng REST API** — đã chạy thật STT 31, ra đúng 5 phần + link. Chi tiết: mục 2 bên dưới.
2. ✅ **Tạo ảnh bìa bằng API** (`api.openlux.ai`, chuẩn OpenAI) — 200 trong 16–17s, ảnh 2048×1152 đúng 16:9, không cần browser. Chi tiết: mục 3.
3. ✅ **Đọc Google Sheet không cần DOM** — `gviz/tq?tqx=out:csv&sheet=<tab>` trả CSV sạch (Sheet render bằng canvas nên scrape DOM là sai hướng).

**Những chỗ API có thể không làm được (phải kiểm chứng, đừng hứa trước)**
- ⬜ **Cắt video**: API đăng video không có bước cắt. Nghiệp vụ reup bắt buộc cắt đầu 0,5–1s + đuôi 1–2s → phải cắt **local bằng ffmpeg** rồi upload file đã cắt. Chưa thử.
- ⬜ **Tìm reel mới (săn story)**: Graph API không có endpoint "feed reels khám phá" như lướt tay. Có thể phải: dùng hashtag/keyword search hạn chế, dùng nguồn ngoài, hoặc chấp nhận hybrid (bước này vẫn làm tay/UI).
- ⬜ **Dashboard `fbtool.site`**: là tool riêng của bên thứ ba (`hoang2k5`), API công khai `/api/events.php` đòi `profile_key` (403 khi thử 07/12). Nếu v2 tự đo bằng Insights API thì có thể bỏ hẳn dashboard, nhưng phải đối chiếu số với cách ChatGPT đo hiện tại.
- ⬜ **Đăng kèm hiệu ứng/wrapper kiểu Business Suite** (chọn layout, crop 9:16 bằng UI): API chỉ nhận file cuối, mọi thứ phải làm trước khi upload.

**Kết luận tạm**: API thay được **phần lớn** (đăng bài, comment, insights, CMS, ảnh, sheet) nhưng nghiệp vụ "cắt video" và "tìm reel" phải làm ngoài API. Cần kiểm chứng từng cái trước khi chốt kiến trúc.

---

## Vấn đề 2: ✅ CMS OnePublish có API đầy đủ (07/12/2026)

**Nguồn**: `https://familyechoes.hadu.io.vn/admin/api-guide` (phải đăng nhập), đối chiếu chéo bằng `OPTIONS` từng route.

- Auth: **Bearer token** (Laravel Sanctum), tạo ở `/admin/users/1/edit#api-tokens`, chỉ hiện 1 lần. **Cookie phiên admin KHÔNG dùng được cho `/api/*`** (fetch same-origin `credentials:'include'` → 401).
- Gốc: `https://familyechoes.hadu.io.vn/api`, header `Authorization: Bearer …` + `Accept: application/json`.
- Endpoint dùng được: `GET /me`, `GET /categories`, `POST /media`, `GET /stories?q=`, `POST /series`, `PATCH|DELETE /series/{id}`, `POST /posts` (`story_id`), `GET|PATCH|DELETE /posts/{id}`, `POST /stories` (tự chia phần theo `part_keywords` = `Part, Chapter`).
- Chuỗi 3 request đủ tạo 1 truyện: `POST /media` (multipart `file`) → `POST /stories` (`title`, `content` HTML, `image_path`) → `GET /stories?q=` lấy `url`.
- `content` HTML, mỗi đoạn 1 `<p>`, ~113k ký tự vẫn chạy; video/iframe bị loại; ảnh ≤ 5 MB.
- `GET /api/series/{id}` **không tồn tại** — muốn xem lại truyện thì dùng `parts`/`next_part` từ `/stories` rồi bám link `Next →` trên trang thật.

**Kết quả chạy thật (STT 31)**: series `id 15`, 5 phần `id 69–73`, `status published`, cột I31 = `…/stories/part-1-the-uninvited-owner`. Số từ 2010/4112/4009/4030/4203, khớp doc.

**Vì sao đây là hướng đúng cho v2**: bỏ được 4 bước dễ vỡ của bản UI (upload ảnh qua dialog, dán 100k ký tự vào CKEditor, bấm *Phân tích phần*, dò link trong `/admin/posts`). Còn lại chỉ JSON.

---

## Vấn đề 3: ✅ API ảnh OpenLux thay ChatGPT (07/12/2026)

- Endpoint chuẩn OpenAI: `POST https://api.openlux.ai/v1/images/generations` (`{model, prompt, n, size}`), auth `Bearer sk-…`. Đây là **gateway gộp nhiều hãng** (290 model), có `gpt-image-*`, `doubao-seedream-*`, `gemini-*-image`, `qwen-image-*`, `z-image-turbo`, `mj_custom_zoom`…
- **Hay chết/không hỗ trợ qua route này**: `gpt-image-1` → 503 `upstream_unavailable`; `gemini-2.5-flash-image` → 400 `not supported model for image generation`.
- Model chạy được (test prompt ngắn): `doubao-seedream-4-5-251128` 10,4s · `doubao-seedream-3-0-t2i` 10,2s · `z-image-turbo` 6,5s · `qwen-image-3.0` 76,2s. Trả **`url`** (không phải b64), host `tos-ap-southeast-1`.
- Ảnh thật (STT 32, prompt 2966 ký tự): `doubao-seedream-4-5-251128` + `size 2048x1152` → 200 trong 17,3s, ra **2848×1600** (upscale), 806 KB JPEG, khớp prompt, không chữ/watermark.
- ⚠️ **`doubao-seedream-5-5-261028` mặc định in watermark "AI生成"** góc phải dưới → phải gửi `watermark: false`. Bản 4.5 **không** bị.
- So sánh: 4.5 → 2848×1600, 17,3s, 17.800 token; 5.5 (`watermark:false`) → đúng 2048×1152, 16,0s, 9.216 token, ánh sáng dịu hơn.
- Lỗi quota: khi số dư 0, mọi request trả **403 `user quota is not enough`** trong 0,3–1,4s (chặn trước khi gọi model) — không phải sai param.

**Chọn**: `doubao-seedream-4-5-251128` (phân giải cao) hoặc `5-5` + `watermark:false` (đúng tỷ lệ, rẻ token). Không dùng `gpt-image-1`, không dùng `gemini-*-image` qua route này.

---

## Vấn đề 3b: ✅ API ảnh mới — ArgoLink `seedream-5.5` (08/12/2026)

Thay OpenLux (mục 3) bằng ArgoLink; key để trong `.env` (`IMAGE_API_KEY`), **không hardcode**.

- Endpoint: `POST https://argolink.io/v1/images/generations` (OpenAI-style), auth `Authorization: Bearer <key>`.
- Body: `{ model: "seedream-5.5", prompt, aspect_ratio, resolution, n, response_format: "b64_json" }`.
- Model ID: **`seedream-5.5`** (ByteDance Seed). Giá: **$0.01/ảnh 1K · $0.0175/ảnh 2K** (2K), không tính phí ảnh lỗi.
- Kích thước: 16:9 → **1K = 1472×832**, **2K = 2656×1504**; 9:16 → 832×1472 / 1504×2656. Có 11 tỷ lệ, tối đa 8 ảnh tham chiếu, output PNG.
- ✅ **Đã chạy thật**: `node src/jobs/make-image.js --prompt "..." --out tempt/argolink-test.png --res 1k` → 200, **26,0s**, 1.567 KB, 1472×832, **không watermark, không chữ**, nội dung khớp prompt (cô dâu foreground, đôi kia qua khe cửa).
- Client: `src/clients/image.js` (`generateImage` / `saveImage`, hỗ trợ `b64_json` và `url`); job: `src/jobs/make-image.js`.
- Vẫn giữ cảnh báo cũ: Seedream **5.5 có thể in watermark "AI生成"** tuỳ route → luôn kiểm tra ảnh đầu tiên bằng mắt; nếu có thì gửi thêm `watermark: false` hoặc dùng 4.5.

---

## Vấn đề 4: Google Sheet — đọc thì dễ, ghi thì không (07/12/2026)

- ✅ **Đọc**: `https://docs.google.com/spreadsheets/d/<id>/gviz/tq?tqx=out:csv&sheet=<tab>` → CSV sạch, nhanh, không cần scrape DOM.
- ⚠️ **Ghi/xoá qua UI (CDP) rất dễ sai**: dán luôn lệch −1 dòng; **không xoá được nội dung ô** bằng bất kỳ cách CDP nào (Delete/Backspace/menu Xoá/paste rỗng — đã thử 6 cách); đọc thanh công thức ngay sau khi chuyển range hay ra rỗng giả (phải tin gviz).
- ⬜ **Hướng cho v2**: Google Sheets API (service account) hoặc Apps Script Web App (`scripts/apps-script` bản MMO **chưa deploy**). Chưa kiểm chứng; nếu làm được thì bài toán "lệch dòng / không xoá được" biến mất hoàn toàn.

---

## Vấn đề 5: ✅ Facebook Graph API — đã tra docs chính thức (08/12/2026)

**Version hiện hành: v27.0.** Chi tiết endpoint/quyền/mã lỗi đã tách sang `rules/facebook-api.md`; ở đây ghi kết luận.

1. **Đăng reel được bằng API**, 3 bước: `POST /{page_id}/video_reels` (`upload_phase=start`) → upload file lên **`rupload.facebook.com`** → `finish` + `video_state=PUBLISHED` + `description`. Trả `success: true`; kiểm chứng bằng `GET /{page_id}/video_reels`.
2. **Video thường**: `POST /{page_id}/videos`.
3. **Comment dưới tên page**: `POST /{video_id}/comments` + `message`; có **read-after-write** (trả `id`, `GET` lại được); quyền `pages_manage_engagement`.
4. **Insights**: `GET /{video_id}/video_insights` với `blue_reels_play_count` / `fb_reels_total_plays` / `post_impressions_unique` / `post_video_social_actions`; cần `pages_manage_engagement` + `read_insights`, token của người có task `ANALYZE`.
5. **Token**: user token ngắn (Graph API Explorer) → `oauth/access_token?grant_type=fb_exchange_token` (≈60 ngày) → `/me/accounts` lấy **page token không hết hạn**. App **Development chỉ cho người có role** → phải thêm **từng via làm Tester**; Live thì cần App Review + Business Verification.
6. **Ba giới hạn ảnh hưởng thiết kế**:
   - **30 reel / 24 giờ** qua API (chưa rõ tính theo app hay theo page) → 44 page/ngày **có thể không đủ**.
   - Reel phải **9:16, tối thiểu 540×960 (khuyến nghị 1080×1920), 3–90 giây** → video 480p phải upscale bằng ffmpeg trước khi upload.
   - Rate limit Pages = `4800 × số người tương tác / 24h`; lỗi `80001` = chạm trần.
7. **Lỗi đáng nhớ**: `190` token hỏng · `200/283` thiếu quyền · `368` bị coi abusive · **`459` via bị checkpoint** · `1363127` phân giải dưới ngưỡng.
8. **Rủi ro khoá via**: chưa có bằng chứng API gây checkpoint (khác UI automation), nhưng mã `459` tồn tại → gặp là do trạng thái tài khoản: dừng, báo anh.

**Còn phải kiểm chứng bằng 1 ca thật**: (a) limit 30 reel tính theo app hay page; (b) metric nào khớp "view" của dashboard hiện tại; (c) độ trễ insights.

---

## Vấn đề 6: Google Sheets — MCP hay gọi API trực tiếp? (08/12/2026)

- ⬜ **Session hiện tại KHÔNG có MCP Google Sheets** (đã kiểm danh sách tool). Muốn dùng MCP phải tự thêm server vào config.
- Ứng viên đã đọc README: **`google-spreadsheet-mcp`** (npm, xác thực bằng service account) — chạy `npx -y google-spreadsheet-mcp`, env `GOOGLE_SERVICE_ACCOUNT_KEY_PATH` (hoặc `GOOGLE_SERVICE_ACCOUNT_KEY_JSON`); tool có `read-values`, `update-cells`, `batch-update-cells`, `append-rows` → đủ cho đọc `ManagerAccount`/`FULL`, ghi cột I, append B/L/M.
- Thêm vào OpenCode (schema `mcp.servers` đã đối chiếu docs):

```jsonc
{
  "mcp": {
    "servers": {
      "sheets": {
        "type": "local",
        "command": ["npx", "-y", "google-spreadsheet-mcp"],
        "environment": {
          "GOOGLE_SERVICE_ACCOUNT_KEY_PATH": "C:/Users/PC/Downloads/MMO-v2/data/gcp-sa.json"
        }
      }
    }
  }
}
```

- Chuẩn bị: GCP project → bật **Google Sheets API** → tạo **service account** → tải key JSON → **share sheet StoryifyHoang cho email service account** (quyền Editor).
- Lợi ích so với bản UI: hết lệch −1 dòng, hết "không xoá được ô", không chiếm bàn phím.
- Phương án B nếu MCP trục trặc: gọi thẳng Sheets API bằng `googleapis` trong `scripts/sheet.js` (cùng service account).

---

## Vấn đề 7: Công cụ `skill-creator` (giữ từ MMO)

Đã cài ở `.opencode/skills/skill-creator/` — quy trình chuẩn để tạo/sửa/đánh giá skill + tối ưu `description`.

Lưu ý khi dùng trên Windows + OpenCode: một số bước viết cho Claude Code (`claude -p`, `nohup`, `kill`) → thay bằng subagent của OpenCode, chạy Python bằng `uv run`, bỏ `nohup`. Chạy `quick_validate.py` phải có `$env:PYTHONUTF8="1"` (không thì `UnicodeDecodeError` với file tiếng Việt).

---

## Vấn đề 8: Dùng Google Apps Script + Sheets làm tool — giới hạn thật (08/12/2026)

**Nguồn**: `developers.google.com/apps-script/guides/services/quotas`.

| Giới hạn | Consumer | Workspace | Ảnh hưởng |
|---|---|---|---|
| Runtime mỗi lần chạy | **6 phút** | 6 phút | 44 page không chạy hết 1 lần → phải **chia lô + lưu con trỏ** |
| Tổng runtime của trigger/ngày | **90 phút** | 6 giờ | Đủ cho ~44 page nếu chia lô |
| UrlFetch calls/ngày | 20.000 | 100.000 | 44 page × ~10 call ≈ 440 → thoải mái |
| UrlFetch POST size | **50 MB/call** | 50 MB | Video 8 MB upload được |
| Properties | 500 KB/store · 9 KB/value | same | Đủ chứa token từng via |

**Kết luận:**
1. ✅ Apps Script **làm được**: đọc/ghi Sheet, insights, comment, ảnh (Argolink), CMS API, **upload reel** (POST 8 MB qua UrlFetch).
2. ❌ **Không cắt được video** — không có ffmpeg. Reup bắt buộc cắt đầu/đuôi → phải xử lý **ngoài** Apps Script.
3. ❌ Không phải server: không có endpoint cho người ngoài gọi vào, không chạy nền lâu, state chỉ nằm ở Sheet/Properties.
4. Drive làm nguồn video: `file_url` cho Facebook tải thường **không đáng tin** (redirect/chặn bot). Cách chắc: lấy blob Drive → POST bytes qua UrlFetch.

