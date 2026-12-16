---
name: dang-bai-moi
description: Đăng video MỚI (job Queue POST) lên page mới bằng UI trình duyệt thật — đúng via Page.VIA_NAME, nguồn C:\Users\PC\Downloads\story-video-2\<STT>.mp4 (STT 496–524 ↔ Story/Page ID 21–49), caption Story.CAPTION_FACEBOOK, chia lô + subagent post-new + nhiều browser, đăng 1 lần rồi kiểm chứng và đánh Queue POST DONE (trigger gửi Telegram). Dùng khi người dùng nói "đăng bài mới", "post video mới", "đăng video mới cho page mới", "đăng bài POST".
---

# Đăng bài mới (POST) — video mới lên page mới (v3d 16/12/2026)

> Quy tắc nghiệp vụ: `.opencode/rules/dang-bai-moi.md` · kiểm chứng: `.opencode/rules/giam-sat.md` · UI/CDP: `.opencode/rules/ui-trinh-duyet.md` · ghi Sheet: `.opencode/rules/sheet-mcp.md`.
> ✅ Job `POST` đã có trong Queue + notify Telegram (trigger 5'). ⚠️ **Chi tiết thao tác UI chờ anh hướng dẫn** (16/12/2026) — cập nhật mục 3 khi anh chốt.

## 1. Dữ liệu cần (Sheet HOANGSHEET — MCP `sheets`)

- `Page`: ID 21–50 (STATUS `PAUSED` tạm — chờ đăng xong mới ACTIVE), cột `A ID · B STORY_ID · C NAME · D PAGE_ID · E LINK · F STATUS · G VIA_NAME`.
  - 21–30 `Võ Thanh Yến` · 31–40 `Chiêm Quốc Trường` · 41–50 `Huy Hoàng` · page 50 chưa có story.
- `Story`: ID 21–49 ← StoryNew STT 496–524 (story cũ 21–116 → 50–145). Lấy `G CAPTION_FACEBOOK` (+ `E FULL_STORY_LINK`, `K LINK` nếu cần).
- **Video nguồn**: `C:\Users\PC\Downloads\story-video-2\<STT>.mp4` (496 → 524).
- **Queue**: job `JOB=POST`, `REF_ID = Page.ID`, `STATUS=PENDING`.
- **Via → profile**: `Võ Thanh Yến` = MateLogin `2. Võ Thanh Yến` · `Chiêm Quốc Trường` = MateLogin `3. Chiêm Quốc Trường` · `Huy Hoàng` = Chrome `Work` CDP **9333**. Không dùng sai cổng; mỗi cổng 1 script/lượt.

## 2. Chia lô cho subagent (main agent)

1. Gom page cần đăng theo via; mỗi subagent `post-new` 1 profile/cổng CDP riêng.
2. Mỗi subagent nhận: danh sách `{ pageId, name, stt, videoPath, caption, via }`, cổng CDP, cờ `--dry` (mặc định) hay `--publish`.
3. Prompt theo mẫu `.opencode/agents/post-new.md`; yêu cầu trả JSON kèm bằng chứng đọc lại sau từng mốc.
4. Main agent đặt job `POST PENDING` (Queue) trước/ khi giao lô; **main agent ghi Sheet**.

## 3. Quy trình 1 page (subagent) — KHUNG, chờ hướng dẫn UI chi tiết

1. Mở đúng page bằng profile via đúng (`Võ Thanh Yến`/`Chiêm Quốc Trường`/`Huy Hoàng`).
2. Chuẩn bị: video `story-video-2\<STT>.mp4` + caption `Story.CAPTION_FACEBOOK` (chờ anh chốt lược caption thế nào).
3. Thực hiện đăng theo UI anh hướng dẫn — **đăng 1 lần**, không bấm lần 2.
4. Kiểm chứng: F5/đọc lại danh sách bài đã đăng của page: thấy video mới, thời lượng/ngày giờ đúng → chụp ảnh.
5. Trả JSON kết quả (main agent ghi Queue `POST DONE` + `FINISHED_AT` + `NOTE`).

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
