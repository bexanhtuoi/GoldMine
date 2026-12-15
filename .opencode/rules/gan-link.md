---
name: Rule — Gắn link truyện cho Reel bằng UI (v3)
description: Thứ tự bắt buộc khi comment link truyện vào reel bằng trình duyệt thật của via (MateLogin) — từ lúc chọn reel đến khi Reel.LINKED=TRUE.
tags:
  - mmo
  - gan-link
  - ui
paths:
  - "**/*.md"
---

# Rule: Gắn link truyện cho Reel bằng UI (v3)

> v3b (15/12/2026): Queue chỉ còn việc `STORY`. Việc gắn link là việc UI của agent — **không có job `LINK`** trong Queue; agent tự đọc Sheet để biết page nào cần, reel nào cần.

## 0. Điều kiện vào việc

- Page `STATUS = ACTIVE` (tab `Page`), biết `VIA_NAME` (cột G) để mở đúng profile via.
- `Story.LINK` (cột G) đã có link truyện (trigger ghi xong).
- Reel mục tiêu: reel của page đang 🟡 (> 5.000 view, cột `STATUS`) hoặc reel anh chỉ định; **chưa** `LINKED = TRUE` (cột E).
- Nếu anh yêu cầu trực tiếp (chưa cần 🟡) → làm theo chỉ định của anh.

## 1. Lấy nội dung comment

- Ưu tiên `Story.COMMENT` (cột H) nếu có và chứa đúng link `Story.LINK` (cột G).
- Nếu trống: `NEXT PART 2: 👇 https://l.facebook.com/l.php?u=<Story.LINK>  Part 3 and 4 is ready. ...` (hàm `commentTextFor` trong StoryService.gs).
- Không tự sửa nội dung ngoài mẫu.

## 2. Trình tự bắt buộc

1. **Mở đúng profile via giữ page** — đối chiếu `Page.VIA_NAME` → profile MateLogin tương ứng (xem `ui-trinh-duyet.md`). Chưa rõ map thì **hỏi anh**, không tự đoán/không mở phiên khác.
2. Vận hành UI: vào page đang giữ (page switching) → mở đúng reel → bấm Comment (dưới tên page) → dán nội dung → gửi.
3. **Đọc lại** thấy comment hiển thị **dưới tên page**, đúng nội dung, thời gian vừa xong → chụp màn hình.
4. Ghi Sheet (đọc lại chốt):
   - `Reel.LINKED = TRUE` (ô checkbox dòng reel tương ứng — cột E),
   - `Reel.VIEW` giữ nguyên (công thức).
5. Báo cáo anh: page, reel link, nội dung comment, giờ, ảnh chụp.

## 3. Không được làm

- Không dùng Graph API để comment (chỉ đọc lại nếu cần kiểm chứng và còn token — không bắt buộc).
- **Không comment lần 2** cho cùng reel (`LINKED = TRUE` là khoá). Nếu không chắc đã gửi: mở lại reel xem đã có comment chưa rồi mới quyết định.
- Không comment khi page `PAUSED`/`STOPPED`, hoặc `Story.LINK` trống.
- Không đổi via, không đăng nhập/2FA, không đổi proxy khi chưa được phép.
- Không làm dồn nhiều page/lần; nghỉ ngẫu nhiên 20–60s giữa các page/lần comment.
- Gặp checkpoint / yêu cầu xác minh → **dừng ngay**, báo anh.

## 4. Lỗi

- Lỗi UI → ghi chú rõ ràng, báo anh (không có job Queue để đánh ERROR).
- Reel đã bị xoá / không tìm thấy → ghi chú; không tạo comment thay thế.
