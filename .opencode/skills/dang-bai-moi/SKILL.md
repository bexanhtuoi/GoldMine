---
name: dang-bai-moi
description: Đăng video MỚI (job Queue POST) lên page mới bằng UI trình duyệt thật — đúng via Page.VIA_NAME, nguồn C:\Users\PC\Downloads\story-video-2\<STT>.mp4 (STT 496–524 ↔ Story/Page ID 21–49), caption Story.CAPTION_FACEBOOK, chia lô + subagent post-new + nhiều browser, đăng 1 lần rồi kiểm chứng và đánh Queue POST DONE (trigger gửi Telegram). Dùng khi người dùng nói "đăng bài mới", "post video mới", "đăng video mới cho page mới", "đăng bài POST".
---

# Đăng bài mới (POST) — video mới lên page mới (v3d 16/12/2026)

> Quy tắc nghiệp vụ: `.opencode/rules/dang-bai-moi.md` · kiểm chứng: `.opencode/rules/giam-sat.md` · UI/CDP: `.opencode/rules/ui-trinh-duyet.md` · ghi Sheet: `.opencode/rules/sheet-mcp.md`.
> ✅ Job `POST` đã có trong Queue + notify Telegram (trigger 5'). ✅ **Đã chạy thật page 21 (16/12/2026 13:51)**: script `scripts/via-post-new.js` + `scripts/via-verify.js`.

## 1. Dữ liệu cần (Sheet HOANGSHEET — MCP `sheets`)

- `Page`: ID 21–50 (STATUS `PAUSED` tạm — chờ đăng xong mới ACTIVE), cột `A ID · B STORY_ID · C NAME · D PAGE_ID · E LINK · F STATUS · G VIA_NAME`.
  - 21–30 `Võ Thanh Yến` · 31–40 `Chiêm Quốc Trường` · 41–50 `Huy Hoàng` · page 50 chưa có story.
- `Story`: ID 21–49 ← StoryNew STT 496–524 (story cũ 21–116 → 50–145). Lấy `G CAPTION_FACEBOOK` (+ `E FULL_STORY_LINK`, `K LINK` nếu cần).
- **Video nguồn**: `C:\Users\PC\Downloads\story-video-2\<StoryID>.mp4` (đã đổi tên 16/12: 496..524 → **21..49.mp4**).
- **Queue**: job `JOB=POST`, `REF_ID = Page.ID`, `STATUS=PENDING`.
- **Via → profile**: `Võ Thanh Yến` = MateLogin `2. Võ Thanh Yến` · `Chiêm Quốc Trường` = MateLogin `3. Chiêm Quốc Trường` · `Huy Hoàng` = Chrome `Work` CDP **9333**. Không dùng sai cổng; mỗi cổng 1 script/lượt.

## 2. Chia lô cho subagent (main agent)

1. Gom page cần đăng theo via; mỗi subagent `post-new` 1 profile/cổng CDP riêng.
2. Mỗi subagent nhận: danh sách `{ pageId, name, stt, videoPath, caption, via }`, cổng CDP, cờ `--dry` (mặc định) hay `--publish`.
3. Prompt theo mẫu `.opencode/agents/post-new.md`; yêu cầu trả JSON kèm bằng chứng đọc lại sau từng mốc.
4. Main agent đặt job `POST PENDING` (Queue) trước/ khi giao lô; **main agent ghi Sheet**.

## 3. Quy trình 1 page (đã kiểm chứng page 21 — 16/12/2026)

1. `node scripts/make-post-captions.js --pages 21-49` → `data/via/cap-<Page.ID>.txt` (lược caption giống reup: bỏ header PART 1, cắt từ PART 2 trở xuống, giữ dòng hook `PART 2 IS READY`).
2. Mở đúng profile via (Võ Thanh Yến / Chiêm Quốc Trường / Huy Hoàng — xem rule mục 1), lấy `cdp_port` từ MateLogin Local API.
3. Chạy: `node scripts/via-post-new.js --page <Page.ID> --story <StoryID> --asset <PAGE_ID> --port <CDP>` (chạy khô tới tab Chia sẻ) hoặc thêm `--publish` để đăng thật.
   Script tự làm: mở `business.facebook.com/latest/posts?asset_id=<PAGE_ID>` → bấm **Tạo thước phim** → composer `reels_composer` → bấm **Thêm video** (file chooser CDP → `story-video-2\<StoryID>.mp4`) → chờ **100%** + "Video của bạn an toàn để đăng" → **Mô tả** = caption (contenteditable, `Input.insertText`) → **Tiếp** → **Tiếp** → tab **Chia sẻ** → bấm nút **Chia sẻ** (dưới cùng phải) **1 lần** → dialog "Đang xử lý thước phim".
4. Kiểm chứng: `node scripts/via-verify.js --stt <StoryID> --asset <PAGE_ID> --port <CDP>` → dòng đầu bài hôm nay đúng thời lượng (page 21: `0:31 | 16 Tháng 12 13:51`). Chưa thấy → chờ 1–2 phút rồi kiểm lại, **không bấm Chia sẻ lần 2**.
5. Ghi Queue POST (`REF_ID = Page.ID`): `DONE` + `FINISHED_AT` + `NOTE {"stt":496,"storyId":21,"sec":31,"link":"…","note":"…"}` (main agent ghi, subagent trả JSON). Trigger 5' gửi Telegram `📝 Đã đăng bài xong N page`.

## 4. Mốc dừng báo cáo (bắt buộc)

- Chuẩn bị xong (page, video, caption) — **trước khi đăng**.
- Sau **page đầu tiên** đăng xong — kèm bằng chứng đọc lại.
- Mỗi **3–4 page**; cuối lô kiểm tất cả.
- Gặp dấu hiệu lạ (thiếu nút, nhãn đổi, popup mới, “nội dung không khả dụng”, checkpoint) → **dừng**, chụp ảnh, báo.

## 4b. Ghi Queue POST

- Mỗi page có job `POST` (`REF_ID = Page.ID`): đăng xong → `STATUS=DONE`, `FINISHED_AT=now (VN)`, `NOTE={"stt":496,"link":"https://…","note":""}` → trigger 5' gửi Telegram `📝 Đã đăng bài xong N page` (1 lần/job).
- Lỗi → giữ `PENDING` + `ERROR` ngắn, báo anh. **Không đăng 2 lần.**
- Chưa tự chuyển page `PAUSED → ACTIVE`; sau khi đăng xong hết theo lệnh anh mới chuyển.

## 5. Tham khảo

- `.opencode/rules/dang-bai-moi.md` · `.opencode/rules/sheet-mcp.md` · `.opencode/rules/ui-trinh-duyet.md`
- UI tương tự: `.opencode/skills/reup-video/SKILL.md` (cách chọn page, CDP, kiểm chứng “Đã đăng”).
- Folder video: `C:\Users\PC\Downloads\story-video-2\` (29 file 496–524.mp4).
