---
name: Rule — KIỂM CHỨNG BẰNG DỮ LIỆU THẬT (ưu tiên cao nhất)
description: Không tin script, không tin HTTP 200. Chạy chậm để kiểm chứng, canh chừng định kỳ, chốt lượt bằng dữ liệu đọc lại.
tags:
  - mmo
  - giam-sat
  - bat-buoc
paths:
  - "**/*"
---

# Rule: Không tin script — kiểm chứng bằng dữ liệu thật

## 1. Vì sao (giữ nguyên từ bản UI, vẫn đúng với API)

Bản UI sai vì **giao diện đổi**. Bản API sẽ sai vì **hợp đồng dữ liệu đổi**: field bị đổi tên, metric bị bỏ, response vẫn 200 nhưng không ghi gì, `POST` timeout mà thực ra đã tạo, số liệu trả về khác cách đo cũ.

→ Cả hai trường hợp, `200 OK` và log `ok` đều **không phải** bằng chứng. Bằng chứng là **đọc lại từ nguồn thật**.

## 2. Quy trình một lượt (bắt buộc)

### Giai đoạn A — Chạy chậm, kiểm chứng từng bước
- **1–3 đối tượng đầu** (page/video/reel/truyện): chạy chậm, không tối ưu.
- Sau **mỗi** đối tượng, dừng lại đọc dữ liệu thật:
  - comment → `GET` lại comment của reel, thấy đúng nội dung + đúng tên page
  - đăng video → `GET` danh sách video của page, đọc **thời lượng + thời điểm**
  - tạo truyện → `GET /stories` + mở trang công khai, đếm đủ phần
  - ghi sheet → đọc lại đúng ô bằng gviz
  - đo insights → so số page đo được với số page `Đang làm`
- Chỉ khi các ca đầu **khớp** mới sang giai đoạn B. Lệch → **dừng cả lượt**, sửa, chạy lại 1 ca.

### Giai đoạn B — Nhanh hơn nhưng canh chừng
- **Cứ 3–4 đối tượng hoặc ~5 phút: dừng, kiểm chứng lại một lần.**
- Ghi mốc kiểm chứng kèm giờ.
- Thấy dấu hiệu lạ → quay lại giai đoạn A.

### Giai đoạn C — Chốt lượt
- Chạy xong **toàn bộ** → kiểm chứng lần cuối (đủ số, đúng nội dung, đúng thời điểm).
- Chỉ khi đó mới báo anh, kèm bằng chứng đọc lại.
- **Không bao giờ** báo "đã xong" dựa trên log.

## 3. Kiểm chứng bằng gì

| Việc | Bằng chứng hợp lệ |
|---|---|
| Tạo truyện | `GET /stories` (`parts`, `next_part`) + 5 trang thật có "This is the last part" |
| Comment | `GET` comment của object + thấy đúng tên page là tác giả |
| Đăng video/reel | `GET` danh sách video của page: id mới, thời lượng ≈ nguồn − đã cắt |
| Ghi sheet | đọc lại đúng ô (Sheets API / Apps Script / gviz), đúng giá trị |
| Đo view | `GET /{page_id}/video_reels` + insights trả đúng reel; `Reel.VIEW`/`Stats` tăng tương ứng; số page khớp `Page.ACTIVE` |
| Tìm story | đọc lại đúng dòng vừa ghi (caption cột B / link cột L), 0 caption trùng |

**Không dùng**: `console.log('ok')`, HTTP 200, "script báo thành công", "API trả về thành công".

## 4. Dấu hiệu phải dừng ngay

- Response đổi cấu trúc: thiếu field cũ (`parts`, `next_part`, `data-linked`…), field đổi tên, list trả rỗng bất thường.
- Ghi xong mà đọc lại **không thấy thay đổi**.
- Số liệu lệch có hệ thống so với lần trước (ví dụ tổng view tụt mạnh) → **không kết luận là mất view** trước khi kiểm tra cách lấy mẫu.
- Lỗi 401/403 hàng loạt = token/quyền, không phải code.
- Đối tượng bị tạo 2 lần (nghi retry) → dừng, kiểm tra idempotency.

## 4b. Luôn spawn subagent + kiểm chứng 2 lớp (anh chốt 15/12/2026)

- Việc UI/lô (thống kê, gắn link, reup, săn story) → **luôn spawn subagent** đúng chuyên môn; không tự làm cả lô ở main.
- **Subagent vừa làm vừa giám sát & kiểm chứng**: tự kiểm từng mốc (sau mỗi page/nhóm, đọc lại dữ liệu thật), báo cáo kèm bằng chứng; không giao kiểu "làm hết rồi báo".
- **Subagent xong → main agent kiểm chứng thêm 1 lần nữa** bằng nguồn độc lập (đọc lại Sheet `Queue`/`Reel`/`Stats` hoặc UI) trước khi báo anh/chốt DONE.

## 5. Câu phải tự hỏi trước khi báo cáo

1. Em đã **đọc lại** kết quả bằng một lời gọi khác chưa, hay chỉ tin response?
2. Con số em báo có lấy từ **nguồn thật** (API `GET` / trang công khai / sheet) không?
3. Ca đầu tiên có kiểm chứng **từng bước** không, hay chạy ào?
4. Đã kiểm chứng lại sau **3–4 đối tượng / 5 phút** chưa?
5. Có chỗ nào bất thường mà em định bỏ qua không?
6. Nếu lệnh ghi bị timeout, em đã `GET` kiểm tra **trước khi gửi lại** chưa?
