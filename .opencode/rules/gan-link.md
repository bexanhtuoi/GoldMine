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
- `Story.LINK` (cột **J**) đã có link truyện (trigger ghi xong).
- Reel mục tiêu: reel của page đang 🟡 (> 5.000 view, cột `G STATUS`) hoặc reel anh chỉ định; **chưa** `LINKED = TRUE` (cột **E**).
- Nếu anh yêu cầu trực tiếp (chưa cần 🟡) → làm theo chỉ định của anh.
- **Chỉ làm phần UI** (chuyển page → mở reel → comment). Không tạo ảnh/truyện ở đây — link đã có sẵn trên Sheet (trigger tự lo).

## 0b. Via → profile (15/12/2026)

| `Page.VIA_NAME` | Page hiện tại | Profile |
|---|---|---|
| `Huy Hoàng` | 1–10 | Chrome profile **`Work`** ("Duy Hoàng (Work)") — `C:\Users\PC\Downloads\MMO\data\chrome-auto`, cổng CDP **9333** (anh mở sẵn; này cũng là via dùng cho **thống kê**) |
| `Hoàn Vi Đái` | 11–20 | MateLogin `1. Hoàn Vi Đái` (id `68ce868d…`, clone — chỉ dùng gắn link) |
| `Võ Thanh Yến` (chưa có page) | — | MateLogin `2. Võ Thanh Yến` (`4f0ceb9d…`) |
| `Chiêm Quốc Trường` (chưa có page) | — | MateLogin `3. Chiêm Quốc Trường` (`b3f136ec…`) |
| `Jonathan Rivera` (chưa có page) | — | MateLogin `4. Jonathan Rivera` (`8c23b0e3…`) |

Chưa rõ map → **hỏi anh**, không tự đoán/mở profile khác. **Via clone chỉ dùng để gắn link** — không dùng để thống kê/test (die via 15/12/2026).

## 1. Lấy nội dung comment

- Ưu tiên `Story.COMMENT` (cột **K**) nếu có và chứa đúng link `Story.LINK` (cột J).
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
