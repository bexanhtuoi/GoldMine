---
name: Rule — Gắn link truyện cho Reel vàng
description: Thứ tự bắt buộc khi gắn link truyện vào reel đã lên xu hướng nhưng chưa có link (v2 — API + Apps Script).
tags:
  - mmo
  - gan-link
  - cms
  - facebook-page
paths:
  - "**/appscript/src/QueueService.gs"
  - "**/appscript/src/LinkPicker.html"
  - "**/*.md"
---

# Rule: Gắn link truyện cho Reel vàng (v2)

## 0. Điều kiện vào việc

- Reel phải **chưa `LINKED`** và **`VIEW` > 5.000** (ngưỡng vàng) — tính từ tab `Reel`, **không** dựa vào cột công thức `STATUS` (Google chỉ tính khi mở file).
- Page của reel phải `STATUS = ACTIVE` trong tab `Page`.
- Vào việc bằng: **menu Gắn link** (UI tick chọn, có thể thêm reel bất kỳ) → ghi `Queue` `JOB=LINK`, `REF_ID` = id reel FB → trigger 5 phút xử lý.

## 0b. Kiểm tra link truyện trước

Dòng `Story` khớp `Page.STORY_ID`:
- **`Story.LINK` (cột J) đã có** → dùng lại, **không** tạo ảnh, **không** tạo truyện. Chỉ comment.
  *(1 page đăng nhiều reel; reel đầu gắn link thì các reel sau dùng chung link đó.)*
- Cột J trống → mới chạy bước 1–3.

## 1. Tạo ảnh bìa (chỉ khi cột J trống)

- Prompt: `Story.IMAGE_PROMPT` (cột I).
- `ImageClient.ensureCoverImage()` → `POST https://argolink.io/v1/images/generations` (`model=seedream-5.5`, `aspect_ratio=16:9`, `resolution=2k`, `output_format=jpeg`, `response_format=url`).
- Lưu Drive `image/<Story.ID>.jpg`; **dùng lại nếu đã có**, thử 3 lần nếu lỗi mạng (20–35s/ảnh).

## 2. Tạo truyện 5 phần trên CMS (qua relay)

- URL cột E (`FULL_STORY_LINK`) là Google Doc **có `?tab=`** — mỗi tab = 1 truyện. **Phải giữ `&tab=` khi export**, nếu không sẽ tải cả file nhiều truyện.
- `CmsClient.buildStoryFromDoc()`: dòng 1 = tiêu đề, nội dung từ dòng 2, dòng `PART n`/`CHAPTER n` mở phần mới, **bắt buộc đúng 5**.
- Tạo: `POST /api/media` (ảnh) → `POST /api/stories` (`title`, `content` HTML, `image_path`).
- **Kiểm chứng**: `GET /api/stories?q=<tiêu đề>` → `parts = 5`, `status = published`; sai → **xoá series vừa tạo**, không ghi link, không comment.
- Xác thực CMS: `Bearer CMS_TOKEN` đặt trong **Worker relay** (`CMS_RELAY` + `CMS_RELAY_KEY`) vì Cloudflare chặn IP Google — không gọi thẳng `familyechoes` từ Apps Script.

## 3. Ghi link vào sheet

- Link = `Story.url` (series URL tự redirect về `part-1-…`).
- Ghi **đúng cột J** của dòng `Story` (không sửa cột khác) → **đọc lại ô J** để chốt.
- Cột K (`COMMENT`) là công thức ghép từ J; nếu chưa tính, `commentTextFor()` ghép mẫu trực tiếp từ link.

## 4. Comment lên reel — đúng tư cách page

1. Dùng **page token của via giữ page**.
2. `GET /{reel_id}/comments?summary=true` → `can_comment = false` thì **dừng**.
3. `POST /{reel_id}/comments` với nội dung `Story.COMMENT` (hoặc mẫu ghép từ link).
4. **Kiểm chứng**: `GET /{comment_id}?fields=message,from` → đúng nội dung, tác giả là **page**.
5. Thành công → `Reel.LINKED = TRUE` (chốt chống trùng), ghi `Log`, gửi Telegram.

## 5. Không được làm

- Không tạo truyện khi `Story.LINK` đã có.
- Không comment bằng token via khác via giữ page.
- Không comment 2 lần cho cùng reel (`LINKED = TRUE` + khoá `JOB+PAGE_ID+REF_ID` trong Queue).
- Không gắn link khi reel dưới 5.000 view hoặc page không ACTIVE.
- Không sửa/xoá dữ liệu sheet ngoài ô J của dòng Story tương ứng.
- Không tin log "ok" — luôn đọc lại sheet + `GET` lại comment.
