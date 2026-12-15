---
name: Rule — Săn story từ Reels
description: Điều kiện lọc reel drama, cách chấm điểm, cách ghi sheet HOANGSHEET (tab Story). Kèm ghi chú phần nào API chưa làm được.
tags:
  - mmo
  - tim-story
  - reels
paths:
  - "**/scripts/*story*.js"
  - "**/*.md"
---

# Rule: Săn story từ Reels

## 1. Điều kiện của một reel ĐẠT (đủ hết mới nhận)

| Tiêu chí | Ngưỡng |
|---|---|
| Thời lượng | **15–30 giây** |
| Lượt thích | **> 8.000** |
| Bình luận | **> 100** |
| Caption | **≥ 3.000 ký tự** và **≥ 450 từ** tiếng Anh (càng dài càng tốt) |
| Comment tác giả có link truyện | gửi trong **≤ 7 ngày** |
| Trùng lặp | **không trùng** caption đã có ở cột `C STORY_SAMPLE` tab `Story` (HOANGSHEET) (đối chiếu **toàn bộ** cột — đếm lại, đừng dùng số cứng) |

- Caption < 3.000 ký tự → **bỏ**.
- **Không cần** kiểm tra link truyện của tác giả còn sống (FB rút gọn link → fetch không đáng tin). Chỉ cần comment ≤ 7 ngày.
- Đuôi caption bị cắt giữa câu là **lỗi từ nguồn** → ghi chú, không loại reel.
- Phải **lọc tiếng Anh** (loại reel Việt/Hàn/thể thao): không có dấu tiếng Việt (> 3 ký tự là loại) + ≥ 4 từ khoá `the/and/my/was/her/his/you` + caption ≥ 800 ký tự.

## 2. Thứ tự kiểm tra: rẻ trước, đắt sau

```
thời lượng → like → comment → caption + check trùng → CUỐI CÙNG mới đọc comment tác giả (link + ngày)
```
Bước cuối tốn thời gian/quota nhất nên chỉ làm cho reel đã qua các bước trên.

## 3. Ghi vào sheet HOANGSHEET (tab `Story`)

- `C STORY_SAMPLE` = caption sạch · `B STORY_SOURCE` = `https://www.facebook.com/reel/<id>` · `D STORY_VERIFIED` = FALSE (chờ anh duyệt).
- Ghi từ **dòng trống đầu tiên của cột A** (ID mới), không đụng các cột khác (`E–K` để trống chờ bổ sung doc/prompt/link).
- Trước khi ghi: so **70 ký tự đầu caption (lowercase)** với cột `C STORY_SAMPLE` hiện có để tránh trùng.
- Sau khi ghi: **đọc lại** đúng dòng vừa ghi + đối chiếu id reel ở cột `B STORY_SOURCE`.
- Ghi bằng **MCP `sheets`** hoặc Sheets API (đọc lại sau khi ghi) — không dùng UI sheet-bg cũ.

## 4. Nhãn CTA cần cắt ở đuôi caption

`📌` · "the story doesn't end here" · "find out what happens next" · "read more under the comment" · "if you don't see the link" · "most relevant comments" · "as Facebook doesn't allow…" · "full part" · "full story" · "next part" · "chapter 2" · "part 2"

## 5. ⬜ Giới hạn của API (chưa giải quyết — hỏi anh trước khi làm)

Graph API **không có** endpoint "lướt feed reels khám phá", nên bước tìm reel mới **chưa có đường API tương đương**. Ba hướng:
1. Giữ bước này làm tay: anh gửi link reel, tool chỉ xử lý phần sau (không automation trình duyệt).
2. Dùng nguồn khác (hashtag search hạn chế, dịch vụ ngoài, danh sách người sáng tác theo dõi sẵn).
3. Bỏ săn tự động, chỉ nhận reel do anh gửi link.

**Không tự quyết** — đây là câu hỏi cho anh.

## 6. Không được làm

- Không nhận reel < 3.000 ký tự caption hoặc < 450 từ.
- Không ghi khi chưa check trùng.
- Không sửa cột khác ngoài `B STORY_SOURCE`, `C STORY_SAMPLE`, `D STORY_VERIFIED` (tab `Story`).
- Không báo "đã ghi" khi chưa đọc lại dòng thật.
- Không dùng số view/like tự đọc được để kết luận thay nguồn số chính thức khi chưa đối chiếu.
