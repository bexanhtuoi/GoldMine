---
name: Rule — Tạo truyện bằng API CMS OnePublish (BẮT BUỘC)
description: Mọi việc tạo truyện/phần trên CMS phải làm bằng REST API, không dùng browser. Kèm cơ chế chia phần và cách kiểm chứng đủ 5 phần.
tags:
  - mmo
  - cms
  - api
  - gan-link
paths:
  - "**/scripts/cms*.js"
  - "**/*.md"
---

# Rule: Tạo truyện bằng API — không dùng browser

> **v2 (13/12/2026)**: code thật nằm ở `appscript/src/CmsClient.gs`, gọi qua **Worker relay** (`CMS_RELAY` + `CMS_RELAY_KEY`) vì Cloudflare chặn IP Google. Các đường dẫn `scripts/cms-*.js` bên dưới là bản Node cũ — chỉ để tham chiếu, không chạy.

## 1. Quyết định (anh chốt 07/12/2026)

> Mọi việc tạo truyện/phần trên `familyechoes.hadu.io.vn` đi bằng **API**, không mở trang admin, không dán vào CKEditor, không bấm *Phân tích phần*, không upload ảnh qua dialog thư viện.

Lý do: bỏ 4 bước dễ vỡ của UI; API trả về sẵn `id` + `url` + số phần.

## 2. Chuẩn bị (1 lần)

1. Token: `/admin/users/1/edit#api-tokens` → *Tạo token* → **chỉ hiện 1 lần**.
2. Lưu vào `data/cms-token.txt` hoặc env `CMS_TOKEN`. **Không hard-code, không in ra log/report.**
3. Client cần viết trong `scripts/cms.js`: `get/post/patch/del/uploadMedia`, tự gắn `Authorization: Bearer` + `Accept: application/json`.

**Cookie phiên admin KHÔNG dùng được cho `/api/*`** (đã thử same-origin `credentials:'include'` → 401). Bắt buộc Bearer token.

## 3. Ba request đủ tạo 1 truyện 5 phần

| # | Gọi | Payload | Lấy gì |
|---|---|---|---|
| 1 | `POST /api/media` (multipart, field `file`) | `image/<STT>.jpg` + `name` | `path` (vd `editor/2026/12/xxxx.webp`) |
| 2 | `POST /api/stories` | `{ title: cột C, content: HTML, image_path: path }` | `id` (series), `parts[]` (id/number/title/url) |
| 3 | `GET /api/stories?q=<tiêu đề>` | — | `url`, `next_part`, `status` |

- `content`: mỗi đoạn 1 `<p>…</p>` (escape `& < >`). ~113k ký tự vẫn chạy.
- Không truyền `category_ids` → CMS mặc định danh mục **Stories (id 4)**, giống làm tay.
- Ảnh: JPG/PNG/WebP/GIF ≤ 5 MB. `content` là HTML, video/iframe bị loại.
- Muốn đăng từng phần: `POST /api/series` (lấy `id`) → `POST /api/posts` với `story_id` (CMS tự đánh `part_number`, phần đầu publish là truyện publish).

## 4. Chia phần — cơ chế thật

`part_keywords` trong `/admin/settings` = **`Part, Chapter`** (không phân biệt hoa/thường). Mỗi dòng tiêu đề dạng `CHAPTER 1: Tên` / `PART 2 - Tên` mở một phần mới; tiêu đề phần = phần sau dấu `:`/`-`; URL = `part-<n>-<slug tiêu đề>`.

Muốn thử parser mà không tạo rác: `POST /api/stories` nội dung tí xíu → xem `parts` → `DELETE /api/series/{id}`.

## 5. Cắt đúng 5 chương từ Google Doc (cột D)

Doc có thể chứa **nhiều truyện** (STT 31: 10 truyện × 5 chương = 47.438 dòng).

1. `fetch` thẳng `https://docs.google.com/document/d/<id>/export?format=txt` — **không cần cookie** (doc public). Gọi trong context `docs.google.com` thì bị CORS.
2. Kiểm tra dòng đầu = tiêu đề cột C; không khớp → dừng (sai doc).
3. Ranh giới truyện = **dòng tiêu đề đứng riêng**, phía sau có ≥2 dòng trống rồi tới `CHAPTER 1`/`PART 1`. ⚠️ **Đừng** cắt tới `CHAPTER 1` kế tiếp — dính tiêu đề truyện sau vào phần 5.
4. Mỗi dòng không rỗng → `<p>`.

## 6. Script cần viết (v2)

```
scripts/cms-create-story.js <STT>            # dry: cắt doc, in 5 tiêu đề phần, check trùng tên
scripts/cms-create-story.js <STT> --go       # upload ảnh -> POST /stories -> verify -> GET /stories
scripts/cms-check-story.js  <STT>            # kiểm tra lại truyện ĐÃ có (API + trang thật)
```

Logic tham chiếu: `..\MMO\scripts\cms-create-story.js` + `cms-api.js` (bản cũ, chỉ đọc).

- **Bắt buộc đúng 5 phần**: `--go` chỉ chạy khi doc có đúng 5 tiêu đề phần; CMS trả khác 5 / có phần không `published` / phần < 300 từ → **tự `DELETE /series/{id}`** vừa tạo rồi thoát mã lỗi.
- Tự chặn nếu đã có truyện **trùng tên** (tránh tạo lặp khi cột LINK trống nhưng truyện đã tạo).
- Lưu `data/cms/content-<STT>.html` + `data/cms/created-<STT>.json` (chứa `parts` để tra lại — vì `GET /series/{id}` không tồn tại).

## 7. Kiểm chứng — không tin response (2 lớp)

1. **API**: `GET /stories?q=` → `parts = 5`, `next_part = 6`, `status = published`.
2. **Trang thật**: bám chuỗi `Next →` từ part 1 → phải ra **đúng 5 trang**, mỗi trang ≥ 300 từ, trang 5 có **"This is the last part"**.
3. `GET /api/posts/<id>`: có `part_number`, `published`, số từ khớp doc (lệch đúng phần dòng tiêu đề `CHAPTER n:` bị bỏ), có `image_url`.
4. Trang `https://familyechoes.hadu.io.vn/stories/part-1-<slug>`: tiêu đề, `Part 1 · By Administrator`, ảnh bìa, `NEXT PART →`.

Thiếu/thừa phần → **không ghi cột LINK, không comment**, xem lại doc rồi tạo lại.

## 8. Ghi cột LINK (K)

- Link dùng: `https://familyechoes.hadu.io.vn/stories/part-1-<slug>` (lấy `parts[0].url`; URL series dài tự redirect về part 1). Bản `copulu.com` redirect sang `hadu.io.vn` → dùng `hadu.io.vn`.
- Cột COMMENT (L) là công thức ghép từ LINK (K) → tự cập nhật; bỏ dấu `"` kẹp ngoài nếu có.
- Ghi xong **đọc lại đúng ô** (Sheets API / Apps Script) để chốt.

## 9. Lỗi API thường gặp

| Mã | Nghĩa | Xử lý |
|---|---|---|
| 401 | Thiếu/sai token | Kiểm tra Bearer; token bị thu hồi thì tạo lại |
| 403 | Không có quyền | Dùng tài khoản Administrator |
| 422 | Thiếu/sai trường | Đọc `errors` (thường thiếu `content`) |
| 429 | Gửi quá nhanh | Chờ vài giây rồi thử lại |

## 10. Không được làm

- Không tạo truyện khi cột LINK (K) đã có link.
- Không báo "xong" khi chỉ thấy `POST /stories` trả 200.
- Không retry `POST /stories` khi timeout **trước khi** kiểm tra đã tạo chưa (tránh 2 truyện trùng).
- Không quay lại UI cho bước này (trừ khi anh yêu cầu).
- Không in token ra log/report.
