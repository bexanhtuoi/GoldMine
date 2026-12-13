---
name: Rule — Thống kê fanpage
description: Nguồn danh sách page, cách đo bằng Graph API, đọc sticker và cái bẫy "chỉ 5 reel mới nhất".
tags:
  - mmo
  - stats
  - insights
paths:
  - "**/appscript/src/QueueService.gs"
  - "**/*.md"
---

# Rule: Thống kê fanpage (v2 — API)

## 1. Nguồn danh sách page

Tab `Page` của sheet **HOANGSHEET** (`1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U`).

- `ID` = số thứ tự · `STORY_ID` = trỏ tới `Story.ID` · `PAGE_ID` = id Facebook · `STATUS` = ACTIVE/PAUSED/STOPPED · `VIA_NAME` = via giữ page.
- **Chỉ đo page `ACTIVE`**; `PAUSED`/`STOPPED` bỏ qua (reel của chúng giữ nguyên dữ liệu cũ).
- Không đọc/không sửa sheet cũ `StoryifyHoang` nữa (chỉ dùng làm nguồn seed ban đầu).

## 2. Cách đo (tool tự làm)

```
Menu Thống kê  → ghi N dòng Queue (JOB=STATS, 1 dòng/page)
Trigger 5 phút → mỗi nhóm 5 page:
   1. batch list reel: GET /{page_id}/video_reels?fields=id,created_time&limit=REEL_FETCH_LIMIT
   2. batch insights : blue_reels_play_count + post_video_likes_by_reaction_type + comments.summary
   3. cập nhật Reel (VIEW, LAST_STATIS_AT, POSTED_AT), thêm reel mới nếu chưa có
   4. ghi 1 dòng Stats/ reel (lịch sử)
```

- Token: **page token** của via giữ page (cache trong Script Properties, gặp lỗi 190/`Cannot call API for app` thì xoá cache).
- `REEL_FETCH_LIMIT = 5` (config) → **mỗi page chỉ đo 5 reel mới nhất**. Muốn đo rộng hơn thì tăng số này (tốn runtime).

## 3. Đọc kết quả

| Sticker (`Reel.STATUS`) | Nghĩa | Việc |
|---|---|---|
| ✅ | đã gắn link truyện | không làm gì |
| 🟡 | view **> 5.000** mà chưa gắn link | → `rules/gan-link.md` |
| (trống) | dưới 5.000 view | bỏ qua |

- Ngưỡng là **> 5.000**, đúng 5.000 vẫn là chưa lên xu hướng.
- Công thức `STATUS` là **công thức sheet**; Google chỉ tính khi mở file → **không dựa vào cột này để ra quyết định trong code**, hãy tính từ `VIEW`/`LINKED`.

## 4. ⚠️ Cái bẫy "chỉ 5 reel mới nhất"

Cả bản UI cũ (ChatGPT top-5) lẫn v2 (`REEL_FETCH_LIMIT = 5`) đều chỉ lấy một mẫu nhỏ:

- Khi top-5 đổi, **tổng view tụt** dù không mất view nào.
- Số reel 🟡/✅ có thể tăng giảm giữa các lượt chỉ vì mẫu đổi.
- → **Không báo xu hướng tăng/giảm dựa trên tổng view**; chỉ dùng để phát hiện reel vàng.
- Muốn số liệu đầy đủ thì tăng `REEL_FETCH_LIMIT` hoặc viết job riêng đo toàn bộ (tốn 90 phút/ngày nhanh hơn).

## 5. Chống xử lý trùng

- `Reel.LINKED = TRUE` là chốt chính; `Queue` có khoá `JOB + PAGE_ID + REF_ID` để không xếp trùng.
- Reel lỗi 3 lần → `ERROR`, không xếp lại (tránh comment lặp).

## 6. Kiểm chứng cuối

- Số page đo được **khớp số page ACTIVE** (đếm lại từ tab `Page`, không dùng số cứng).
- Đọc lại `Queue` (DONE/ERROR) + `Reel` (VIEW mới) + `Stats` (số dòng tăng) — **không tin log**.
- Báo cáo Telegram 07:00 là nguồn tổng hợp, nhưng vẫn phải đối chiếu được với sheet.
