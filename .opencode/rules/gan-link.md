---
name: Rule — Gắn link truyện cho Reel bằng UI (v3)
description: Thứ tự bắt buộc khi comment link truyện vào reel bằng trình duyệt thật của via — từ Queue LINK đến khi Reel.LINKED=TRUE.
tags:
  - mmo
  - gan-link
  - ui
paths:
  - "**/*.md"
---

# Rule: Gắn link truyện cho Reel bằng UI (v3)

## 0. Điều kiện vào việc

- Có việc **`LINK`** trong `Queue` (PENDING) — do trigger tạo khi `STORY` xong (mỗi page ACTIVE dùng story đó 1 việc: `PAGE_ID`, `REF_ID` = Story ID). Hoặc anh yêu cầu trực tiếp.
- Page `STATUS = ACTIVE`; `Story.LINK` (cột J) đã có link truyện (trigger ghi).
- Reel mục tiêu: reel của page đang 🟡 (> 5.000 view) hoặc reel anh chỉ định; **chưa** `LINKED = TRUE`.

## 1. Lấy nội dung comment

- Ưu tiên `Story.COMMENT` (cột K) nếu có và chứa đúng link `Story.LINK`.
- Nếu trống: `NEXT PART 2: 👇 https://l.facebook.com/l.php?u=<Story.LINK>  Part 3 and 4 is ready. ...` (hàm `commentTextFor` trong StoryService.gs).
- Không tự sửa nội dung ngoài mẫu.

## 2. Trình tự bắt buộc

1. **Mở đúng profile via giữ page** — đối chiếu `Page.VIA_NAME` → profile GPMLogin tương ứng. Chưa rõ map thì **hỏi anh**, không tự đoán/không mở phiên khác.
2. Vận hành UI: vào page đang giữ (page switching) → mở đúng reel → bấm Comment (dưới tên page) → dán nội dung → gửi.
3. **Đọc lại** thấy comment hiển thị **dưới tên page**, đúng nội dung, thời gian vừa xong → chụp màn hình.
4. Ghi Sheet (đọc lại chốt):
   - `Reel.LINKED = TRUE` (ô checkbox dòng reel tương ứng),
   - `Queue.STATUS = DONE`, `FINISHED_AT = now` (theo ID dòng — dùng script/Sheets API),
   - `Reel.VIEW` giữ nguyên (công thức).
5. Báo cáo anh: page, reel link, nội dung comment, giờ, ảnh chụp.

## 3. Không được làm

- Không dùng Graph API để comment (chỉ đọc lại nếu cần kiểm chứng và còn token — không bắt buộc).
- **Không comment lần 2** cho cùng reel (`LINKED=TRUE` + Queue khoá). Nếu không chắc đã gửi: mở lại reel xem đã có comment chưa rồi mới quyết định.
- Không comment khi page `PAUSED`/`STOPPED`, hoặc `Story.LINK` trống.
- Không đổi via, không đăng nhập/2FA, không đổi proxy khi chưa được phép.
- Không làm dồn nhiều page/lần; nghỉ ngẫu nhiên giữa các phần.
- Gặp checkpoint / yêu cầu xác minh → **dừng ngay**, báo anh.

## 4. Lỗi

- Lỗi UI → `Queue.STATUS = ERROR`, tăng `ATTEMPTS`, ghi `ERROR` ngắn; báo anh.
- Reel đã bị xoá / không tìm thấy → ERROR + ghi chú; không tạo comment thay thế.
