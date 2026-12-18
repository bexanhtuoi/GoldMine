---
name: Rule — Reup video lên fanpage bằng UI (v3c: subagent theo lô)
description: Reup = cắt lại video của page qua Meta Business Suite UI (KHÔNG dùng Graph API, KHÔNG dùng ffmpeg/API), caption lấy từ Story.CAPTION_FACEBOOK (cắt PART 2), chia lô cho subagent + nhiều browser.
tags:
  - mmo
  - reup
  - ui
  - subagent
paths:
  - "**/*.md"
---

# Rule: Reup video lên fanpage (v3d)

> ⚠️ **REUP HẰNG NGÀY (anh chốt 15/12/2026)**: mỗi page `ACTIVE` **1 video/ngày, tối đa 1 lần/ngày** (không đăng 2 video reup cùng ngày cho 1 page). Hôm nay 15/12 đã chạy 19/20 page. Cơ chế: trigger tự xếp job `REUP` mỗi ngày cho page chưa reup hôm nay (`syncDailyReupJobs`); `run-reup-batch.js` **tự bỏ qua** page đã có `done-<Page.ID>.json` của hôm nay (trừ `--force`). Page không có video (vd Osuna Gregg) → báo, giữ PENDING.
> ✅ **Bổ sung 16/12/2026 (anh chốt)**: page nào **hôm nay đã đăng bài mới** (Queue `POST` DONE hôm nay) thì **KHÔNG reup nữa** trong ngày — `dailyReupMissingPages()` coi `POST DONE` hôm nay là đã phủ (không xếp job REUP); `run-reup-batch.js` bỏ qua page có `data/via/post-done-<Page.ID>.json` của hôm nay (trừ `--force`, báo reason "đã đăng bài mới hôm nay"). Đã gỡ 29 job REUP PENDING (page 21–49) phát sinh hôm 16/12 sau khi post.

> v3c (15/12/2026): Graph API **đã bỏ** → reup cũng làm bằng **UI trình duyệt thật** (Meta Business Suite → Tạo thước phim), giống MMO v1 nhưng dùng sheet MMO-v2 (`Page` + `Story`, không có `ManagerAccount`/`FULL`). Script cũ `scripts/reup.js` (ffmpeg + Graph API) **không dùng nữa**.

## 1. Nguồn dữ liệu (Sheet HOANGSHEET)

- Page: tab `Page` — `A ID` · `B STORY_ID` · `C NAME` · `D PAGE_ID` · `E LINK` · `F STATUS` · `G VIA_NAME`. Chỉ page **`ACTIVE`**, làm theo **ID tăng dần**.
- Caption: tab `Story` — `G CAPTION_FACEBOOK` của `Story_ID = Page.STORY_ID` (thiếu `STORY_ID` thì lấy `Page.ID`).
- Vị trí cột `Story`: A ID · B SOURCE · C SAMPLE · D VERIFIED · E FULL_STORY_LINK · F DOC_CHECK · G CAPTION_FACEBOOK · H VIDEO_PROMPT_20S · I VIDEO_PROMPT_30S · J IMAGE_PROMPT · K LINK · L COMMENT.
- Via: `G VIA_NAME` → đúng profile via (bảng map: `.opencode/rules/gan-link.md` mục 0b).
- **Job REUP trong Queue** (`JOB=REUP`, `REF_ID = Page.ID`, `PENDING`): em tự đẩy job trước khi reup; reup xong → cập nhật `STATUS = DONE`, `FINISHED_AT = now` → **trigger 5 phút gửi Telegram "🎬 Đã reup xong N page"** (1 lần/job, lưu id ở `LINK_NOTIFIED`). Lỗi → ghi `ERROR` ngắn, giữ PENDING/báo anh.

## 2. Chọn video nguồn (chốt — không diễn giải lại)

```
LUÔN lấy VIDEO MỚI NHẤT trước; kiểm tra có dưới sàn không → chỉ khi dưới sàn mới lấy VIDEO GỐC:
Video gốc 20s (sàn 17s): bản mới nhất ≥ 17s → reup chính nó; ≤ 16s → dùng VIDEO GỐC 0:20
Video gốc 30s (sàn 27s): bản mới nhất ≥ 27s → reup chính nó; ≤ 26s → dùng VIDEO GỐC 0:30
Tổng quát: ngưỡng = gốc − 4s (bản mới nhất > ngưỡng → dùng bản mới nhất; ngược lại → video gốc).
Gốc > 22s: UI Meta mở sẵn "Thời lượng gợi ý tự động" (vd 23s cho video 30s) — KHÔNG dùng gợi ý đó;
           KÉO 2 NÚM RA HẾT THANH THỜI GIAN (về video gốc) rồi cắt tay NGẪU NHIÊN đầu 0,5–1s + đuôi 1–2s (mục 2b).
Khi lấy VIDEO GỐC: page nhiều video đẩy video gốc xuống ĐÁY danh sách → PHẢI scroll xuống dưới cùng
           (script cuộn đáy nhiều vòng lúc nạp danh sách + cuộn đáy lần nữa trước khi chọn gốc).
SÀN thấp nhất 15s chỉ cho video gốc ngắn; gốc cũng < 15s → bỏ page, báo anh.
```

- Thời lượng phải lấy từ **UI** (hoặc API GET chỉ để đọc nếu còn token) — bảng hiển thị làm tròn lên → trừ hao ~0,7s khi tính sàn.
- Cắt: **cắt tay NGẪU NHIÊN** đầu **0,5–1s** + đuôi **1–2s** (kéo 2 núm ra hết thanh thời gian thật trước — xem 2b); **`outSec` bắt buộc nằm trong `[gốc − 3,2 ; gốc − 0,8]` cho MỌI video** → gốc 20s ra ~17–18,5s · gốc 30s ra ~27–28,5s. ⚠️ **KHÔNG cắt cố định một con số** cho mọi video (hôm qua 17/12 dùng 0,7+1,4 cố định → video nào cũng ~28s, anh chấn chỉnh 18/12: dễ bị bóp xu hướng). Ngoài khoảng → **không đăng**.
- **Sàn 15s** chỉ là chốt cuối cho video gốc ngắn (~20s); **không phải** cho phép gốc 30s mà reup còn 20–22s (đã sai ở 15/12: page 2,4,5,6,7,10,12,13,15,20 — script đã sửa để chặn).
- Chi tiết thao tác UI (nút 3 chấm → Tạo → Tạo thước phim, kéo núm cắt, bỏ tick Stories…): xem **skill MMO cũ** `..\MMO\.opencode\skills\reup-video\SKILL.md` (bước 2–9) — UI Meta gần như giữ nguyên.

### 2b. Cắt tay đúng cách (đã kiểm chứng UI 16/12/2026 — script `via-reup-manual.js`)

- "Thời lượng gợi ý tự động" chỉ là **preset gợi ý**, KHÔNG khoá: kéo 2 núm ra 2 mép thanh thời gian thì khung chọn giãn hết video gốc (bước Layout hiện "Reels · 29 seconds" cho video 30.08s).
- ⚠️ **Bẫy DOM (chốt 17/12/2026 — bản 16/12 sai)**: khung chứa 2 núm (`selEl`) KHÔNG phải thanh thời gian; **thanh thật = `selEl.parentElement`** (cha trực tiếp, luôn 485px cho video 30.08s; khung chọn có thể 395px khi gợi ý 23s, hoặc 498px khi gợi ý 29.4s do 2 núm tràn). Đừng leo thêm cấp (517px chỉ là wrapper → `RESET_NOT_EXACT`).
- Script: kéo 2 núm về 2 mép `selEl.parentElement`; nếu sau 3 lượt vẫn lệch >2px → **DỪNG** (`RESET_NOT_EXACT`); đạt thì `span = duration` gốc (KHÔNG dùng thang cửa sổ gợi ý).
- Nếu sau 3 lượt kéo mà 2 núm vẫn lệch >2px so với 2 mép thanh → **DỪNG** (`RESET_NOT_EXACT`), không đăng.
- Cắt: **ngẫu nhiên mỗi video**: `headSec ∈ [0.5, 1.0]`, `tailSec ∈ [1.0, 2.0]` (tổng 1.5–3.0s → out luôn ∈ [gốc−3,2; gốc−0,8]); `headPx = round(headSec * pps)`, `tailPx = round(tailSec * pps)`, `pps = trackW / duration`. Ép cố định bằng `--headsec` / `--tailsec` nếu cần. Kiểm `outSec ∈ [duration−3,2; duration−0,8]` mới đăng.

### 2c. Gắn nhãn AI cho reel sau khi reup (BẮT BUỘC từ 18/12/2026)

- Sau khi reup xong **phải gắn nhãn AI** cho reel vừa đăng (không gắn dễ bị bóp xu hướng/view không lên).
- ⚠️ **CHỈ dùng profile Huy Hoàng — Chrome CDP 9333** để gắn nhãn. **TUYỆT ĐỐI KHÔNG dùng profile via clone** (MateLogin: Hoàn Vi Đái, Võ Thanh Yến, Chiêm Quốc Trường) — dễ die via.
- **Đã kiểm chứng UI 18/12/2026 (page 8 Roxanne Solorio, reel 1892169185158233)**:
  1. Chrome 9333 → menu tài khoản (aria "Tài khoản, trang cá nhân của bạn") → chuyển sang **đúng danh tính page** (bấm tên page trong menu hoặc "Xem tất cả trang cá nhân"). Nếu còn danh tính cá nhân Huy Hoàng → menu 3 chấm reel KHÔNG có "Chỉnh sửa thước phim".
  2. Mở reel: `https://www.facebook.com/reel/<reelId>` → nút **3 chấm (aria "Lựa chọn khác" — chọn nút đang hiển thị trong viewport, có toast/menu `role=menu`)** → bấm **"Chỉnh sửa thước phim"**.
  3. Trang "Chỉnh sửa bài viết" (UI 1): công tắc `role=switch` **"Thêm nhãn AI"** đang `aria-checked=false` → bật → `aria-checked=true` → bấm **"Lưu"**.
  4. Kiểm chứng: mở lại "Chỉnh sửa thước phim" → switch `aria-checked=true` ✓.
  (UI 2 kiểu chip "Nhãn AI đang tắt": nếu gặp → mở chip → bật nhãn AI → Tiếp → lưu.)
- Kiểm chứng: thấy "Nhãn AI đang bật" / toggle on. Gặp UI lạ/không có nút nhãn → chụp ảnh, dừng, báo.
- **Thông báo Telegram (anh chốt 18/12/2026 — áp dụng từ 19/12)**: **gộp 1 list theo thứ tự ID giảm dần (Queue từ trên xuống dưới)**, KHÔNG xé lẻ theo từng đợt. Quy trình: subagent chỉ ghi NOTE / trả số liệu (KHÔNG tự đánh DONE Queue); **main đánh DONE toàn bộ vào cuối lượt** (tất cả subagent xong) → trigger gửi 1 tin `🎬 Đã reup xong N page` liệt kê theo ID từ trên xuống. Code: `notifyDoneLinkJobs` sort `fresh` theo ID giảm dần + `Notify.telegramListChunks(title, items)` (chia tin < 3.400 ký tự nếu dài).
- **Hôm nay 18/12/2026 (một lần duy nhất)**: gắn cho **5 reel gần nhất mỗi page** (bù các hôm trước chưa gắn). **Từ 19/12**: chỉ gắn reel vừa đăng trong ngày.
- `--srcdur <dur>`: override chọn đúng video nguồn theo duration hiển thị (vd 28) — fallback ngoài luồng batch khi nguồn mặc định bị "nuốt" nhiều lần; nhớ kiểm outSec theo duration của video đó.
- `run-reup-batch.js` **mặc định** chạy `via-reup-manual.js` (thêm `--standard` mới dùng `via-reup.js` cũ). Ghi DONE chỉ PUT cột D (+H, I:J) — không đụng E/F/G (F `REQUESTED_AT` giữ nguyên; đã sửa 17/12).
- ⚠️ **Meta thinh thoảng "nuốt" lệnh đăng**: click `Đăng thước phim` xong URL đổi sang `published_posts` nhưng **không có bài nào lên** (đã gặp page 12, 14, 17 ngày 17/12). Khi verify fail: kiểm thêm `reels` công khai của page + tab Bản nháp/Đã lên lịch; nếu chắc chắn không có bài → được phép bấm lại **1 lần** (page 12, 14 OK sau khi đăng lại; page 17 fail 3 lần → DỪNG, giữ PENDING báo anh). Không bao giờ đăng khi chưa xác nhận không có bài cũ.

## 3. Caption để đăng reup

Lấy `Story.CAPTION_FACEBOOK` (cột G) → lược:

1. Bỏ dòng header `PART 1` ở đầu (chỉ khi nó đứng riêng ở đầu caption, ≤ 2 dòng đầu).
2. Cắt từ dòng mở đầu phần 2 trở đi:
   - dòng **`PART 2` đứng riêng** (`^part\s*2\s*$`), hoặc
   - dòng tiêu đề `PART 2: …` / `CHAPTER 2: …` (`^(part|chapter)\s*2\s*[:\-]`),
   - **KHÔNG** cắt ở dòng hook `🔥 PART 2 IS READY! …` (hook nằm trước phần 2, phải giữ lại cùng CTA "Still following along? …").
3. Trim; kiểm chứng: không còn header `PART 1`, không còn thân `PART 2`, vẫn còn `PART 2 IS READY` (nếu caption có hook).
4. Không sửa gì khác. (Thực tế 116 caption: 61 có header PART 1 · 63 có dòng PART 2 · 2 có `PART 2:`/`CHAPTER 2:` · 74 có hook.)

## 4. Chia lô + nhiều browser (anh chốt 15/12/2026)

- Chia page theo **via** (mỗi subagent 1 profile/browser cổng riêng: MateLogin `cdp_port` hoặc Chrome `--remote-debugging-port=934x --user-data-dir=<riêng>`).
- Mỗi subagent nhận: danh sách page (ID, NAME, PAGE_ID, STORY_ID, via), cổng CDP, **được publish hay chạy khô**; trả báo cáo **đọc lại dữ liệu thật** sau mỗi mốc.
- Chia vòng dừng báo cáo (rule `giam-sat.md`): (a) chuẩn bị xong — dừng trước khi đăng; (b) **page đầu tiên** đăng xong — kèm bằng chứng đọc lại dòng đầu danh sách bài (thời lượng + giờ đăng); (c) mỗi **3–4 page** một lần; (d) cuối lượt kiểm chứng tất cả.
- **Luôn spawn subagent `reup`** theo lô; subagent vừa làm vừa kiểm chứng (verify từng page, thấy "bài mới đã lên" mới đánh DONE); subagent xong → **main agent kiểm chứng lại** (đọc Queue/Reel hoặc verify độc lập) trước khi báo anh.
- ✅ **KÉO TAY VỀ GỐC ĐƯỢC (đã kiểm chứng 16/12/2026)**: "Thời lượng gợi ý tự động" chỉ là preset, không khoá; kéo 2 núm ra 2 mép thanh thật → khung giãn hết video gốc. (Ghi chú cũ "chưa chứng minh UI cho phép" đã bị thay thế.)
- Không 2 subagent dùng chung 1 cổng; không 2 subagent ghi cùng vùng sheet.

## 5. Đăng và kiểm chứng

- Vào `business.facebook.com/latest/posts` (hoặc `latest/posts?asset_id=<PAGE_ID>` — với page mới, **asset_id = PAGE_ID** nếu link mở được; sai quyền sẽ báo "nội dung này hiện không khả dụng" → chuyển page qua combobox rồi lấy `page_id` từ URL).
- Trong MMO-v2: `Page.PAGE_ID` chính là page_id (16 số) → thử `?asset_id=<PAGE_ID>` trước.
- Chọn video → `Tạo thước phim` → reset 2 núm → cắt đầu/đuôi theo % → `Tiếp` → `Tiếp` → bỏ tick **Stories** → dán caption → nút đổi thành **`Đăng thước phim`** → bấm **1 lần**.
- **Không bấm Đăng lần 2**; chờ 2–5 phút rồi F5 kiểm tra dòng đầu danh sách.
- Bằng chứng: đọc lại dòng đầu "Đã đăng" (thời lượng ≈ gốc − đã cắt, ngày đăng = hôm nay) hoặc ảnh chụp.

## 6. Không được làm

- Không reup page `PAUSED`/`STOPPED`; không đăng bằng via khác via giữ page.
- Không đăng khi chưa cắt; không đăng lên Stories; không đăng 2 lần.
- Không sửa caption ngoài việc lược PART 1/PART 2; không xoá bài khi chưa được anh đồng ý.
- Không dùng Graph API / `scripts/reup.js` (bản v2 API) nữa.
