---
name: Rule — Đăng bài mới (job POST) video mới lên page mới bằng UI
description: Quy tắc đăng video mới (không phải reup) lên fanpage mới bằng UI trình duyệt thật — nguồn C:\Users\PC\Downloads\story-video-2\<STT>.mp4, Page 21–49 ↔ Story 21–49 ↔ STT 496–524, Queue POST (REF_ID=Page.ID) → DONE → Telegram. UI chi tiết chờ anh hướng dẫn (16/12/2026).
tags:
  - mmo
  - post
  - ui
paths:
  - "**/*.md"
---

# Rule: Đăng bài mới (POST)

> 16/12/2026: `POST` = job đăng **video mới** lên page mới (khác `REUP` = đăng lại video cũ của page).
> ✅ **Đã chạy thật page 21 lúc 13:51 16/12/2026**: video `21.mp4` (0:31) lên page Karma Dana, caption 6.121 ký, verify OK. Quy trình UI + script: `scripts/via-post-new.js` (xem mục 3b).

## 1. Nguồn dữ liệu

- **Page mới** trong `HOANGSHEET / Page`: ID **21–50** (thêm 16/12/2026 từ `Page CTV / s_a.boutique1` STT 121–150, dòng 122–151):
  - 21–30 via **`Võ Thanh Yến`** · 31–40 via **`Chiêm Quốc Trường`** · 41–50 via **`Huy Hoàng`**.
  - `STORY_ID`: page 21→story 21 … page 49→story 49; page 50 (`Lucila Cordelia`) chưa có story (trống, chờ video sau).
  - ⚠️ **STATUS = `PAUSED` tạm** (anh chốt 16/12: chờ đăng xong mới chuyển `ACTIVE`) → ngoại lệ so với luật “chỉ page ACTIVE” của reup/link; **chưa tự chuyển ACTIVE**, chờ anh.
- **Story mới**: `Story` ID **21–49** ← `AdsconeTan / StoryNew` STT **496–524**; story cũ 21–116 dời thành 50–145.
- **Video**: `C:\Users\PC\Downloads\story-video-2\<StoryID>.mp4` — **đã đổi tên 16/12/2026**: 496..524.mp4 → **21..49.mp4** (đúng ID Story, tránh nhầm) — mỗi page 1 video.
- **Caption**: `Story.CAPTION_FACEBOOK` (cột G) của đúng story; cách lược/chỉnh caption theo hướng dẫn của anh.
- **Via → profile**: `Võ Thanh Yến` = MateLogin `2. Võ Thanh Yến` · `Chiêm Quốc Trường` = MateLogin `3. Chiêm Quốc Trường` · `Huy Hoàng` = Chrome profile `Work` (cổng CDP **9333**). Không tự mở/đổi/đăng nhập via khi chưa được phép; không đụng profile clone bằng navigate/test lạ.

## 2. Job `POST` (Queue)

- `Queue`: `JOB=POST`, `REF_ID = Page.ID`, `STATUS=PENDING` (đặt trước khi đăng).
- Đăng xong page nào → cập nhật job đó (đọc lại Sheet kiểm chứng):
  - `STATUS = DONE`
  - `FINISHED_AT = now` (giờ VN `yyyy-MM-dd HH:mm:ss`)
  - `NOTE = JSON` `{"stt": <STT>, "link": "<link bài đăng>", "note": "<ghi chú>"}`
- **Trigger 5 phút** gửi Telegram `📝 Đã đăng bài xong N page` (mỗi job 1 lần — id đã báo lưu Script Property `LINK_NOTIFIED`), kèm tên page `#Page.ID`, `📖 Story STT`, `🔗 Mở bài`, `📝 note`.
- Lỗi → giữ `PENDING` + ghi `ERROR` ngắn; không đăng lại lần 2 khi chưa kiểm tra bài đã lên hay chưa.

## 3b. Quy trình UI 1 page (đã kiểm chứng page 21 — 16/12/2026)

1. **Mở đúng profile via** (Page.VIA_NAME → profile: Võ Thanh Yến = MateLogin `2. Võ Thanh Yến`, Chiêm Quốc Trường = `3. Chiêm Quốc Trường`, Huy Hoàng = Chrome `Work` 9333). Lấy `cdp_port` từ MateLogin Local API (`~/.matelogin/local-api.json` — **không in token/notes**).
2. Mở tab mới `https://business.facebook.com/latest/posts?asset_id=<PAGE_ID>`, chờ ~9s; nếu có dialog onboarding ("Bạn giờ có thể tải hàng loạt thước phim lên!…") bấm **Đóng**.
3. Bấm nút **`Tạo thước phim`** (nút trong viewport — dùng click element; click chuột toạ độ dễ trượt) → trang `business.facebook.com/latest/reels_composer/?asset_id=<PAGE_ID>` (KHÔNG phải dialog).
4. **File phương tiện** → bấm **`Thêm video`** bằng **chuột thật** (`Input.dispatchMouseEvent`) với CDP bật `Page.setInterceptFileChooserDialog({enabled:true})` → bắt event `Page.fileChooserOpened` → `DOM.setFileInputFiles({files:[video], backendNodeId})` → chờ tới khi hiện **`100%`** + **"Video của bạn an toàn để đăng"** (file 40MB ~ 30–45s).
5. **Chi tiết về thước phim → Mô tả**: `div[contenteditable=true]` aria `Hãy viết vào ô hộp thoại để thêm văn bản vào bài viết.` → `el.focus()` rồi CDP `Input.insertText` caption đã lược (`data/via/cap-<Page.ID>.txt`, sinh bằng `node scripts/make-post-captions.js --pages 21-49`) — kiểm `innerText.length === caption.length`.
6. Bấm **`Tiếp`** (dưới phải) → chờ ~5s (tab **Chỉnh sửa**) → bấm **`Tiếp`** lần nữa → chờ ~5s (tab **Chia sẻ**).
7. Tab **Chia sẻ**: giữ mặc định (Share to tắt, Phụ đề tắt, Remix mặc định) → bấm nút **`Chia sẻ`** (nút xanh dưới cùng phải — KHÔNG phải tab "Chia sẻ", KHÔNG phải nút "Chia sẻ ngay") **1 lần** → hiện dialog "Đang xử lý thước phim".
8. **Kiểm chứng**: `node scripts/via-verify.js --stt <StoryID> --asset <PAGE_ID> --port <CDP>` → thấy dòng đầu là bài hôm nay, đúng thời lượng (vd `0:31 | 16 Tháng 12 13:51`). Chưa thấy → chờ 1–2 phút làm lại, **không bấm Chia sẻ lần 2**.
9. Ghi Queue POST `DONE` + `FINISHED_AT` + `NOTE {"stt":496,"storyId":21,"sec":31,"link":"…","note":"…"}`.

Script: `node scripts/via-post-new.js --page 21 --story 21 --asset <PAGE_ID> --port <CDP> [--publish]` (mặc định chạy khô tới tab Chia sẻ).
Chạy lô (có verify + tự cập nhật Queue/Page): `node scripts/run-post-new-batch.js --pages 22-30 --port <CDP> --publish --stop-on-error --gap 25`.
✅ **Trạng thái 16/12/2026**: đã đăng xong toàn bộ **page 21–49** (29/29 bài, verify OK, Queue #44–#72 DONE, Page 21–49 ACTIVE; page 50 `Lucila Cordelia` vẫn PAUSED vì chưa có story/video).

## 3. Nguyên tắc bắt buộc

1. **Đăng 1 lần** (không bấm Đăng lần 2); xong phải **kiểm chứng đọc lại** danh sách bài đã đăng của page (thấy video mới, đúng thời lượng/ngày giờ) rồi mới đánh `DONE`.
2. Đúng page, đúng via (theo `Page.VIA_NAME` + `STORY_ID` → STT → file video), đúng caption.
3. Không dùng Graph API, không ffmpeg — chỉ UI trình duyệt thật (Meta Business Suite / trang page).
4. Gặp checkpoint / UI lạ / nút lạ / trang bảo mật → **dừng ngay**, chụp ảnh, báo anh.
5. Chia lô + subagent `post-new` (mỗi subagent 1 cổng/profile riêng); subagent trả JSON, **main agent ghi Sheet** (tránh đua).
6. Sau khi đăng xong hết (hoặc theo lệnh anh) mới chuyển page `ACTIVE` + báo anh.

## 4. Không được làm

- Không đăng 2 lần cho cùng page/STT; không xoá/đổi bài khi chưa được phép.
- Không tự đổi `VIA_NAME`, không mở/đổi profile via, không 2FA.
- Không tự chuyển page `PAUSED → ACTIVE` khi chưa xong post/chưa được anh cho phép.
- Không dùng Graph API để đăng/upload.
