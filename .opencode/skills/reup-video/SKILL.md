---
name: reup-video
description: Reup (đăng lại) video có sẵn của fanpage lên đúng page bằng UI Meta Business Suite (qua MateLogin/Chrome CDP), chia lô cho subagent + nhiều browser chạy song song. Lấy Page ACTIVE + via trong Sheet HOANGSHEET, chọn video nguồn theo quy tắc (mới nhất ≥ gốc−4s, sàn 15s), cắt đầu 0,5–1s + đuôi 1–2s bằng "Tạo thước phim", bỏ tick Stories, dán caption Story.CAPTION_FACEBOOK đã lược PART 1/PART 2, đăng 1 lần rồi kiểm chứng. Dùng khi người dùng nói "reup", "đăng lại video", "reup cho page X", "reup hàng loạt".
---

# Reup video lên fanpage (v3d — UI + subagent theo lô)

> ⚠️ **HẰNG NGÀY — mỗi page ACTIVE 1 video/ngày, tối đa 1 lần/ngày.** Trigger tự xếp job `REUP` hằng ngày cho page chưa reup hôm nay; `run-reup-batch.js` tự bỏ qua page đã có `done-<Page.ID>.json` hôm nay (trừ `--force`). Chạy xong page nào → đánh `Queue REUP = DONE` + `FINISHED_AT` + `NOTE` JSON `{sec, src, link, note}` → trigger gửi Telegram đẹp.

> Quy tắc nghiệp vụ: `.opencode/rules/reup.md` · kiểm chứng: `.opencode/rules/giam-sat.md` · UI/CDP: `.opencode/rules/ui-trinh-duyet.md` · ghi Sheet: `.opencode/rules/sheet-mcp.md`.
> ⚠️ v3 đã **bỏ Graph API** → reup làm bằng **UI** (không dùng `scripts/reup.js` bản ffmpeg+API nữa). Thao tác UI chi tiết từng bước: tham khảo `..\MMO\.opencode\skills\reup-video\SKILL.md` (bước 2–9).

## 1. Dữ liệu cần (Sheet HOANGSHEET — MCP `sheets`)

- `Page!A2:G200` → lọc `F STATUS = ACTIVE`, lấy `A ID`, `B STORY_ID`, `C NAME`, `D PAGE_ID`, `G VIA_NAME` (làm theo ID tăng dần).
- `Story!A1:M400` → `G CAPTION_FACEBOOK` của `STORY_ID` (thiếu thì lấy `Page ID`); script `make-reup-captions.js` tự tìm cột theo tên header.
- Via → profile: `Hoàn Vi Đái` → MateLogin profile `1. Hoàn Vi Đái`; `Huy Hoàng` chưa có profile → báo anh.

## 2. Chia lô cho subagent (main agent)

1. Gom page ACTIVE theo **via**; mỗi subagent 1 profile/browser (cổng CDP riêng — xem `rules/ui-trinh-duyet.md` mục batch).
2. Mỗi subagent nhận: danh sách page (ID · NAME · PAGE_ID · STORY_ID · via), cổng CDP, cờ `--dry` (mặc định chạy khô tới trước nút Đăng) hay `--publish`.
3. Prompt theo mẫu `.opencode/agents/reup.md`; yêu cầu trả báo cáo kèm **bằng chứng đọc lại** sau từng mốc.

## 3. Quy trình 1 page (subagent)

1. **Caption**: `Story.CAPTION_FACEBOOK` → bỏ header `PART 1`; cắt từ dòng `PART 2` đứng riêng (`^part\s*2\s*$`) hoặc tiêu đề `PART 2:`/`CHAPTER 2:` trở đi (KHÔNG cắt ở dòng hook `🔥 PART 2 IS READY!`) → giữ hook/CTA; kiểm tra còn `PART 2 IS READY`.
2. **Mở đúng page**: `https://business.facebook.com/latest/posts?asset_id=<PAGE_ID>` (hoặc `latest/posts` → combobox góc trên trái → chọn page → lấy page_id từ URL).
3. **Chọn video nguồn** (đọc thời lượng trên listing):
   - Gốc 20s: bản mới nhất ≥ 17s → reup nó; ≤ 16s → dùng gốc 0:20.
   - Gốc 30s: bản mới nhất ≥ 27s → reup nó; ≤ 26s → dùng gốc 0:30.
   - Gốc > 22s: bỏ qua dropdown "Thời lượng gợi ý tự động" — kéo 2 núm ra **hết thanh thời gian thật** (về gốc) rồi cắt tay **ngẫu nhiên** đầu 0,5–1s + đuôi 1–2s (mục 2b rule reup).
   - **Bắt buộc** `outSec` trong `[gốc − 3,2 ; gốc − 0,8]` (gốc 20s → ~17–19s; gốc 30s → ~27–29s); ngoài khoảng → **không đăng**. Sàn 15s chỉ là chốt cuối cho video gốc ngắn — không áp cho gốc 30s.
4. **Tạo thước phim**: nút 3 chấm dòng video → hover `Tạo` (dispatch mouseover/mouseenter/mousemove) → `Tạo thước phim`.
5. **Cắt** (`scripts/via-reup-manual.js`, mặc định của `run-reup-batch.js`): tìm 2 núm `cursor: col-resize` → thanh thật = **cha trực tiếp** của khung chứa 2 núm (`selEl.parentElement`, vd 485px cho video 30s; đừng leo thêm cấp) → kéo 2 núm về 2 mép thanh thật (về gốc; lệch >2px → DỪNG `RESET_NOT_EXACT`) → đo `trackW` + `duration` → **cắt ngẫu nhiên mỗi video**: đầu 0,5–1s + đuôi 1–2s → `outSec` trong `[duration − 3,2 ; duration − 0,8]` và `≥ 15s`; không đạt → **không đăng**. ⚠️ KHÔNG cắt cố định cùng một con số cho mọi video.
6. **Tiếp** (bỏ qua Layout) → **Tiếp**.
7. **Chia sẻ**: giữ tick Reels, **bỏ tick Stories** (nút phải thành `Đăng thước phim`, nếu còn `Đăng cả hai` là chưa bỏ) → dán caption (native setter, kiểm độ dài) → bấm **`Đăng thước phim` 1 lần**.
8. **Kiểm chứng**: chờ 2–5 phút, F5 danh sách "Đã đăng", đọc **dòng đầu**: thời lượng ≈ gốc − đã cắt, ngày đăng = hôm nay. Chưa thấy → chờ/F5, **không đăng lần 2**. Chụp ảnh ở mốc kiểm chứng.
9. **Gắn nhãn AI (từ 18/12/2026 — BẮT BUỘC)**: dùng **profile Huy Hoàng (Chrome 9333)** — KHÔNG dùng via clone — vào đúng reel vừa đăng → 3 chấm → **Chỉnh sửa thước phim** → bật nhãn AI (UI 1: toggle "Thêm nhãn AI" → Lưu; UI 2: chip "Nhãn AI đang tắt" → bật → Tiếp) → kiểm "Nhãn AI đang bật". Hôm 18/12 gắn cho 5 reel gần nhất mỗi page; từ 19/12 chỉ reel vừa đăng.
10. Báo JSON: `{ pageId, name, ok, durationSec, postedAt, aiLabeled, evidence }` hoặc `error`.

## 4. Mốc dừng báo cáo (bắt buộc)

- Sau khi chuẩn bị xong (cổng, page, caption, video nguồn) — **trước khi đăng**.
- Sau **page đầu tiên** đăng xong — kèm bằng chứng đọc lại.
- Sau mỗi **3–4 page**; cuối lượt kiểm chứng tất cả.
- Gặp dấu hiệu lạ (thiếu nút, nhãn đổi, popup mới, "nội dung không khả dụng", checkpoint) → **dừng**, chụp ảnh, báo.

## 4b. Ghi Queue REUP

- Mỗi page có job `REUP` trong Queue (`REF_ID = Page.ID`). Reup xong page nào → `Queue` dòng đó `STATUS = DONE`, `FINISHED_AT = now` (giờ VN) → trigger 5 phút gửi Telegram "🎬 Đã reup xong N page". Lỗi → giữ `PENDING` + ghi `ERROR` ngắn, báo anh.
- Hiện đã đẩy sẵn 20 job `REUP` PENDING (15/12/2026) chờ chạy UI.

## 5. Tham khảo

- UI chi tiết + bẫy: `..\MMO\.opencode\skills\reup-video\SKILL.md` + `references/nhieu-via.md` + `references/snippets.md`.
- Script UI cũ (chưa adapt cho schema v2 — tham khảo selector/flow): `..\MMO\scripts\via-reup.js`, `via-captions.js`, `via-verify.js`, `cdp.js`.
- MMO-v2 chưa chạy reup thật lần nào theo hướng UI — lần đầu chạy `--dry` 1 page, kiểm chứng từng bước rồi mới nhân rộng.
