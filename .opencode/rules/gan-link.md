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

> v3d (15/12/2026): Queue có 2 loại việc — `STORY` (trigger tạo ảnh + truyện) và **`LINK`** (trigger tự xếp khi reel đủ view + Story đã có link; agent gắn link bằng UI rồi đánh `DONE` → trigger báo Telegram).

## 0. Điều kiện vào việc (v3d — job LINK quay lại)

- **Nguồn việc**: `Queue` có job **`JOB = LINK`**, `STATUS = PENDING`, `REF_ID = Reel.ID` (id nội bộ trong tab `Reel`) — do trigger 5 phút tự xếp khi thống kê xong thấy reel đủ view (> ngưỡng) mà chưa gắn link & `Story.LINK` đã có. (Nếu chưa có job mà anh chỉ định trực tiếp → làm theo chỉ định.)
- Page `STATUS = ACTIVE` (tab `Page`), biết `VIA_NAME` (cột G) để mở đúng profile via.
- `Story.LINK` (cột **K**) đã có link truyện (trigger STORY ghi xong).
- Reel mục tiêu: dòng `Reel` có `ID = Queue.REF_ID`, **chưa** `LINKED = TRUE` (cột **E**).
- **Chỉ làm phần UI** (chuyển page → mở reel → comment). Không tạo ảnh/truyện ở đây — trigger lo (nếu thiếu link, trigger đã xếp job STORY trước).

## 0b. Via → profile (15/12/2026)

| `Page.VIA_NAME` | Page hiện tại | Profile |
|---|---|---|
| `Huy Hoàng` | 1–10 · 41–50 | Chrome profile **`Work`** ("Duy Hoàng (Work)") — `C:\Users\PC\Downloads\MMO\data\chrome-auto`, cổng CDP **9333** (anh mở sẵn; này cũng là via dùng cho **thống kê**) |
| `Hoàn Vi Đái` | 11–20 | MateLogin `1. Hoàn Vi Đái` (id `68ce868d…`, clone — chỉ dùng gắn link) |
| `Võ Thanh Yến` | 21–30 *(PAUSED tạm 16/12)* | MateLogin `2. Võ Thanh Yến` (`4f0ceb9d…`) |
| `Chiêm Quốc Trường` | 31–40 *(PAUSED tạm 16/12)* | MateLogin `3. Chiêm Quốc Trường` (`b3f136ec…`) |
| `Jonathan Rivera` | — | MateLogin `4. Jonathan Rivera` (`8c23b0e3…`) |

Chưa rõ map → **hỏi anh**, không tự đoán/mở profile khác. **Via clone chỉ dùng để gắn link** — không dùng để thống kê/test (die via 15/12/2026).

## 1. Lấy nội dung comment

- Ưu tiên `Story.COMMENT` (cột **L**) nếu có và chứa đúng link `Story.LINK` (cột K).
- Nếu trống: `NEXT PART 2: 👇 https://l.facebook.com/l.php?u=<Story.LINK>  Part 3 and 4 is ready. ...` (hàm `commentTextFor` trong StoryService.gs).
- Không tự sửa nội dung ngoài mẫu.

## 2. Trình tự bắt buộc

1. **Mở đúng profile via giữ page** — đối chiếu `Page.VIA_NAME` → profile MateLogin tương ứng (xem `ui-trinh-duyet.md`). Chưa rõ map thì **hỏi anh**, không tự đoán/không mở phiên khác.
2. Vận hành UI: vào page đang giữ (page switching) → mở đúng reel → bấm Comment (dưới tên page) → dán nội dung → gửi.
3. **Đọc lại** thấy comment hiển thị **dưới tên page**, đúng nội dung, thời gian vừa xong → chụp màn hình.
4. Ghi Sheet (đọc lại chốt):
   - `Reel.LINKED = TRUE` (ô checkbox dòng reel tương ứng — cột E),
   - `Reel.VIEW` giữ nguyên (công thức).
   - `Queue` dòng job LINK tương ứng: `STATUS = DONE`, `FINISHED_AT = now` (giờ VN) — **đánh DONE là trigger 5 phút sẽ gửi Telegram "✅ Đã gắn link …" 1 lần** (id job lưu ở Script Property `LINK_NOTIFIED`). Không sửa cột khác.
5. Báo cáo anh: page, reel link, nội dung comment, giờ, ảnh chụp, Queue ID đã DONE.

## 3. Không được làm

- Không dùng Graph API để comment (chỉ đọc lại nếu cần kiểm chứng và còn token — không bắt buộc).
- **Không comment lần 2** cho cùng reel (`LINKED = TRUE` là khoá). Nếu không chắc đã gửi: mở lại reel xem đã có comment chưa rồi mới quyết định.
- Không comment khi page `PAUSED`/`STOPPED`, hoặc `Story.LINK` trống.
- Không đổi via, không đăng nhập/2FA, không đổi proxy khi chưa được phép.
- Không làm dồn nhiều page/lần; nghỉ ngẫu nhiên 20–60s giữa các page/lần comment.
- Gặp checkpoint / yêu cầu xác minh → **dừng ngay**, báo anh.

## 4. Lỗi

- Lỗi UI → giữ job LINK `PENDING`, ghi `ERROR` ngắn vào cột I (để trigger không xếp trùng), báo anh.
- Reel đã bị xoá / không tìm thấy → ghi chú; không tạo comment thay thế.
