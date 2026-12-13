---
name: Rule — Reup video lên fanpage
description: Quy tắc chọn nguồn, sàn 15s, cắt đầu/đuôi, tắt Stories, caption lược và đăng đúng 1 lần.
tags:
  - mmo
  - reup
paths:
  - "**/scripts/*reup*.js"
  - "**/*.md"
---

# Rule: Reup video

**Mục tiêu**: mỗi page `Đang làm` có thêm 1 reel là **bản cắt lại** từ video đã đăng trước đó (Facebook không đẩy video trùng y nguyên).

## 1. ⚠️ Chọn video nguồn — QUY TẮC CHỐT (không diễn giải lại)

```
Video gốc = 20s: bản mới nhất ≥ 17s (gốc − 3) → reup chính nó
Video gốc = 30s: bản mới nhất ≥ 27s (gốc − 3) → reup chính nó
Tổng quát:  dài hơn (gốc − 4s)  → reup bản MỚI NHẤT
            ngắn hơn/ bằng (gốc − 4s) → quay lại VIDEO GỐC

SÀN 15s (anh chốt 08/12/2026): clip tính ra < 15s → BẮT BUỘC quay về VIDEO GỐC.
            Gốc cũng < 15s → bỏ page, không đăng reel quá ngắn.
```

| Gốc | Bản mới nhất | Hành động |
|---|---|---|
| 20s | ≥ 17s | reup bản mới nhất |
| 20s | ≤ 16s | dùng **video gốc 0:20** |
| 30s | ≥ 27s | reup bản mới nhất |
| 30s | ≤ 26s | dùng **video gốc 0:30** |
| gốc > 22s | — | **vẫn làm**, không bỏ page |

Chuỗi thực tế: `20 → 18 → (16: dừng) → về 20` · `30 → 27/28 → (25/26: dừng) → về 30`.

⚠️ Chỉ số thật lấy từ **API** (`GET /{video_id}?fields=length` trả tới mili-giây). Bảng hiển thị trên web hay làm tròn lên (0:17 thật 16,34s) → khi tính sàn phải **trừ hao ~0,7s**, chốt cuối `outSec < 14,7` thì dừng.

## 2. Quy tắc bất di bất dịch

1. Chỉ page `Status = Đang làm` (tab `ManagerAccount`), làm theo **STT tăng dần**.
2. Kiểm tra **cột E (via)** trước khi đăng; khác via/quyền → **dừng, báo anh**.
3. **Bắt buộc cắt**: đầu 0,5–1s (khúc đầu là pha giữ người xem), đuôi 1–2s. Không cắt = FB không đẩy.
4. **Không đăng lên Stories**, chỉ Reels.
5. **Đăng đúng 1 lần.** Bài cần 2–5 phút mới hiện; đăng lần 2 = bài trùng.

## 3. Cách làm ở v2 (API + ffmpeg)

- API **không cắt video** → tải video gốc về, cắt **local bằng ffmpeg** (cắt theo giây, chính xác hơn mọi cách kéo núm trên UI), rồi upload file đã cắt.
- Cắt xong **kiểm tra lại thời lượng file** trước khi upload: `[gốc − 3,2s ; gốc − 0,8s]` và **≥ 15s**. Ngoài khoảng → không đăng.
- Upload: `POST /{page_id}/videos` (video thường) hoặc quy trình reel nếu API hỗ trợ — **phải xác minh trước**, chưa kiểm chứng.
- Upload: `POST /{page_id}/video_reels` (start → rupload bytes → finish).
- **Chưa nối worker cắt video**: reup cần ffmpeg chạy ngoài Apps Script (máy/VPS).

## 4. Caption

Lấy **cột E** tab `FULL` của đúng STT (cột E < 500 ký tự thì dùng cột B):

1. Bỏ dòng header `PART 1`.
2. Cắt từ dòng **`PART 2` đứng riêng** trở đi — regex `^part\s*2\s*$`. Cắt theo chuỗi `PART 2` sẽ ăn mất dòng hook "🔥 PART 2 IS READY!".
3. Trim, rồi kiểm chứng: không còn header, vẫn còn hook.
4. Không sửa gì khác ngoài việc lược `PART 1` / `PART 2`.

## 5. Tốc độ và kiểm chứng

- Bắt đầu **3–4 page/lô**; lô 0 lỗi → +1; 1 lỗi → giữ cỡ; ≥2 lỗi hoặc lỗi mới → lùi 1 bước + báo anh.
- **3 page đầu**: kiểm chứng **từng page** (đọc lại bài mới: thời lượng ≈ nguồn − đã cắt, thời điểm = hôm nay).
- Sau đó: cứ 3–4 page hoặc ~5 phút kiểm chứng 1 lần; **cuối lượt** kiểm chứng tất cả.
- Ghi `done-<STT>.json` rồi sang page ngay; **không verify đầy đủ từng page** (tốn gấp nhiều lần thời gian đăng).
- Một page > 90 giây → dừng xem bước nào treo (log có mốc `+giây` đầu dòng).
- Chuỗi gọi API dài phải `process.exit(0)` cuối script, nếu không tiến trình treo.

## 6. Không được làm

- Không reup page `Tạm ngưng` / `Ngưng`.
- Không lấy nguồn 17–18s khi video mới nhất < 17s.
- Không bỏ page chỉ vì video gốc dài (> 22s).
- Không đăng khi chưa cắt; không đăng lên Stories.
- Không đăng lần 2 khi chưa chờ + kiểm tra lại.
- Không xoá bài khi chưa được anh đồng ý.
