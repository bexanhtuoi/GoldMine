---
name: Rule — Thống kê fanpage bằng UI (v3)
description: Đo view 5 reel mới nhất của từng page ACTIVE bằng trang công khai (profile nào cũng được), ghi vào Stats; Reel tự cập nhật bằng công thức.
tags:
  - mmo
  - stats
  - ui
paths:
  - "**/*.md"
---

# Rule: Thống kê fanpage bằng UI (v3)

> v3b (15/12/2026): Queue chỉ còn việc `STORY`. Việc đo view là việc UI của agent — **không có job `MEASURE`** trong Queue; dashboard đọc thẳng Sheet nên không cần job ghi Stats.

## 1. Nguồn danh sách page

Tab `Page` của Sheet **HOANGSHEET** (`1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U`):
- `ID` (số thứ tự) · `STORY_ID` · `NAME` · `PAGE_ID` (id Facebook) · `LINK` (link page) · `STATUS` · `VIA_NAME` (via giữ page).
- Chỉ đo page **`ACTIVE`**; `PAUSED` / `STOPPED` bỏ qua.

## 2. Cách đo (UI, page công khai — không cần đăng nhập)

1. Mở `https://www.facebook.com/<PAGE_ID>` (hoặc `Page.LINK`) — **page công khai → mở profile nào cũng được** (Chrome thường/MateLogin đều được), không cần vào Business / không cần via giữ page.
2. Vào tab **Reels** của page (URL dạng `.../reels/` hoặc bấm tab Reels).
3. Lấy **5 reel mới nhất** (đầu danh sách) — mỗi reel cần:
   - **reel id** (từ link dạng `/reel/<id>/`)
   - **VIEW** (số lượt xem hiển thị trên card; parse `1,2K`→1200, `12K`→12000, `1,2M`→1200000)
4. Với mỗi reel chưa có trong tab `Reel` → **thêm dòng mới** vào `Reel`:
   - `ID` = số tiếp theo, `PAGE_ID` = `Page.ID` (id nội bộ), `LINK` = `https://www.facebook.com/reel/<reel_id>`, `LINKED` = FALSE
   - điền/kéo công thức cho `VIEW` (D), `LAST_STATIS_AT` (F), `STATUS` (G) — xem mục 4.
5. Ghi **1 dòng cho mỗi reel vào `Stats`**:
   `ID` (max+1), `PAGE_ID` (id nội bộ), `REEL_ID` (id reel Facebook — TEXT), `VIEW`, `STATIS_AT` = giờ VN `yyyy-MM-dd HH:mm:ss`.
6. Đọc lại `Stats` + `Reel` để chốt (Reel tự hiện VIEW mới + trạng thái 🟡/✅).

## 3. Chống ghi trùng

- 1 lần đo = 1 `STATIS_AT`; có thể dùng cùng mốc thời gian cho cả lượt đo (hoặc từng page).
- Không ghi 2 lần cùng reel trong cùng 1 lượt đo.
- `Stats` chỉ append (dòng mới ở dưới cùng) — công thức `Reel` lấy dòng **cuối cùng** khớp `REEL_ID`.

## 4. `Reel` tự cập nhật từ `Stats` (công thức) — cột mới v3b

- `VIEW` (D): `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$10000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$D$2:$D$10000));"")`
- `LAST_STATIS_AT` (F): `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$10000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$E$2:$E$10000));"")` (`STATIS_AT` của Stats = cột E)
- `STATUS` (G): `=IF($E2=TRUE;"✅";IF(N($D2)>5000;"🟡";""))`
- Ngưỡng vàng: **> 5.000 view** (đúng 5.000 là ❌).
- Thêm reel mới: chèn dòng + kéo công thức 3 cột D/F/G xuống (hoặc chạy `tempt/v3-set-reel-formulas.js` — nhớ kiểm tra script đang dùng cột F/E khớp schema mới).

## 5. Không được làm

- Không dùng Graph API (`video_insights`) để đo — API đã bỏ.
- Không đo page `PAUSED`/`STOPPED`.
- Không báo "đã đo" khi chưa đọc lại Sheet thấy số mới.
- Không sửa cột khác ngoài `Reel` (ID/PAGE_ID/LINK/LINKED/công thức) và `Stats`.
