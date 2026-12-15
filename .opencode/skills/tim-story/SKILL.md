---
name: tim-story
description: Đi săn story drama Mỹ mới trên Facebook Reels cho dự án MMO — tự lướt feed Reels (mỗi 5 reel reset về reel mẫu để giữ đề xuất bám drama), lọc reel 15–30s, trên 8.000 like, trên 100 comment, caption từ 3.000 ký tự và 450 từ tiếng Anh, comment của tác giả có link truyện trong vòng 7 ngày, và KHÔNG trùng caption đã có trong cột B của sheet HOANGSHEET (tab Story); sau đó duyệt lại và trả danh sách reel kèm caption sạch để ghi vào cột C STORY_SAMPLE (caption) + B STORY_SOURCE (link reel) + D STORY_VERIFIED (duyệt) của tab Story trong HOANGSHEET. Dùng skill này khi người dùng nói "kiếm thêm cho anh N story", "tìm story", "tìm reels drama", "săn story", "lấy thêm truyện", hoặc "chạy tìm story tới tối".
---

> ⚠️ **MMO-v2 (15/12/2026)**: skill copy từ MMO v1. Scripts còn trỏ sheet HOANGSHEET (tab Story) / bridge / cổng MMO — **cần adapt sang HOANGSHEET (Story schema v3c) + Chrome via Huy Hoàng cổng 9333** trước khi chạy thật. Xem .opencode/rules/tim-story.md + .opencode/agents/tim-story.md.


# Tìm story drama Mỹ từ Reels (tim-story)

Mục tiêu: mỗi ngày gom đủ **N story** mới (caption truyện) để đưa vào sheet `Story` (HOANGSHEET) cột **B**, kèm link reel ở cột **L** và cờ duyệt ở cột **M**.

## Quy tắc bất di bất dịch

1. **Chỉ lấy drama Mỹ tiếng Anh.** Caption phải là truyện kể tiếng Anh; loại nội dung Việt/Hàn/Trung/thể thao/phim lẻ.
2. **Điều kiện reel** (thiếu 1 cái là bỏ):
   - Thời lượng **15–30s**
   - **> 8.000 like**
   - **> 100 comment**
   - Caption **≥ 3.000 ký tự** và **≥ 450 từ** (phải đủ chất liệu để viết full story)
   - Comment của **tác giả** (nhãn "Tác giả") có **link truyện, gửi trong vòng 7 ngày**
3. **Không trùng caption đã có** — so bằng shingle 10 từ trên **toàn bộ cột B + E** của tab `Story` (HOANGSHEET) (hiện **162** dòng, luôn đọc lại từ sheet chứ đừng dùng số cứng). Trùng là bỏ.
4. **Không cần kiểm tra link truyện còn sống** — chỉ cần comment tác giả ≤7 ngày (link hiển thị thường bị Facebook rút gọn `...`).
5. **Mỗi 5 reel phải quay lại reel mẫu** để reset đề xuất; lướt liền sẽ lệch sang nội dung khác.
6. **Panel bình luận là toggle**: phải đóng + kiểm chứng trước khi sang reel kế, nếu không nút "Thẻ tiếp theo" không ăn.
7. **Không bao giờ đăng/comment gì trong skill này.** Chỉ đọc và ghi danh sách; ghi sheet phải do người dùng duyệt.

## Điều kiện tiên quyết

- Chrome thật đang mở, bridge MCP sống (`scripts/start-bridge.ps1`).
- Đã đăng nhập Facebook + Google (tab Sheets mở) + ChatGPT (nếu cần).
- Đã chạy `scripts/selftest.js` thấy UI khớp (tránh Facebook đổi UI).

## Scripts

| File | Việc |
|---|---|
| `hunt.js` | Lõi săn: `runBatch()` lướt feed, lọc, check trùng, đọc comment tác giả |
| `run.js` | Chạy dài: lặp batch tới khi đủ `TARGET` hoặc hết `--until`, ghi `status.json` |
| `review.js` | Tầng duyệt cuối: chấm `DAT` / `CAN_XEM_LAI` kèm lý do, xuất `picks-dat.json` |

Dữ liệu trong `data/tim-story/`: `picks-all.json` (mọi reel nhận được), `picks-dat.json` (đã duyệt), `status.json`, `run.log`, `errors/`.

```powershell
cd C:\Users\PC\Downloads\MMO\scripts
powershell -File .\start-bridge.ps1
node .\selftest.js

cd C:\Users\PC\Downloads\MMO\.opencode\skills\tim-story\scripts

# chạy 1 batch ngắn để thử
$env:TARGET="5"; $env:MAX_CYCLES="1"; $env:BATCH_CYCLES="4"
node .\run.js --until 23:59

# chạy dài tới 23:59
$env:TARGET="20"; $env:MAX_CYCLES="16"; $env:BATCH_CYCLES="20"; $env:GAP="45"
node .\run.js --until 23:59

# duyệt lại toàn bộ
node .\review.js
```

## Tham số (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `TARGET` | 20 | Số story cần gom |
| `MAX_CYCLES` | 4 | Số vòng lớn tối đa (mỗi vòng = 1 batch) |
| `BATCH_CYCLES` | 20 | Số chu kỳ trong 1 batch (mỗi chu kỳ 5 reel) |
| `GAP` | 45 | Giây nghỉ giữa các vòng |
| `MIN_LIKES` / `MIN_CMT` | 8000 / 100 | Ngưỡng like/comment |
| `MIN_CAP` / `MIN_WORDS` | 3000 / 450 | Ngưỡng caption |
| `MAX_DAYS` | 7 | Comment tác giả tối đa bao nhiêu ngày |
| `SEEDS` | 5 reel mẫu | Danh sách reel drama để reset đề xuất |

## Quy trình (khi làm tay)

1. Mở 1 reel drama mẫu → tắt tiếng (video tự mute trong script).
2. Đọc thẻ đang hiển thị: **video đang phát** (không lấy video thẻ kế), lấy `aria-label` `Thích, … cảm xúc` và `Bình luận, … bình luận`.
3. Nếu đạt số → mở "Xem thêm" → đọc caption bằng `textContent` (bỏ `<style>`), cắt phần header `Âm thanh gốc` và đuôi CTA.
4. Check trùng sheet (shingle 10 từ) → không trùng mới mở panel bình luận.
5. Trong comment, tìm block có link + nhãn **Tác giả**, đọc ngày (dạng `27 Tháng 11, 2026` hoặc `3 ngày`).
6. Đóng panel (kiểm chứng `closed`), bấm "Thẻ tiếp theo". Sau 5 reel → quay lại reel mẫu.
7. Gom đủ thì duyệt lần cuối, báo người dùng bảng: reel, like, comment, độ dài caption, ngày comment, verdict.

## Ghi vào sheet (sau khi người dùng duyệt)

- **B** = caption đã làm sạch (bỏ CTA/header, giữ nguyên nội dung truyện).
- **L** = link reel `https://www.facebook.com/reel/<id>`.
- **M** = `false` (cờ chờ duyệt).
- Ghi vào dòng trống đầu tiên của cột B (cột A đang có STT tới 612 — kiểm tra dòng thật trước khi ghi).
- Không sửa cột A, C, D, E, F, G, H, I, J.

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân | Xử lý |
|---|---|---|
| Reel đủ điều kiện bị bỏ | Đọc nhầm số của thẻ khác (2 thẻ cùng DOM) | Chỉ đọc label nằm trong toạ độ video đang hiển thị; đọc 2 lần cho chốt |
| "3,3 triệu like" bị hiểu là 3 | Regex bắt số bỏ mất đơn vị | Parse theo `/Thích,\s*(.+?)\s*cảm xúc/` + đơn vị triệu/nghìn/K/M |
| Caption cụt giữa từ | Nguồn (Facebook/người đăng) cắt | Ghi chú, không loại |
| Reel drama dài bị loại vì "không phải tiếng Anh" | Đếm tuyệt đối ký tự tiếng Việt dính từ UI ("Xem thêm") | Dùng **tỷ lệ** <0,3% và bỏ từ UI khỏi caption |
| Không đọc được comment tác giả | Panel chưa mở / mở nhầm thẻ | Mở bằng nút của thẻ đang xem, chờ 4,2s, rồi đọc |
| Next reel không ăn | Panel bình luận còn mở (toggle) | `closeComments()` + kiểm chứng trước khi next |
| Feed toàn nội dung khác | Lướt quá sâu | Reset về reel mẫu mỗi 5 reel |

## Không được làm

- Không comment, không đăng, không tạo truyện trong skill này.
- Không lấy reel ngoài tiêu chí (kể cả khi trông "hay").
- Không lấy reel đã có trong sheet.
- Không ghi sheet khi chưa được người dùng duyệt.
- Không chạy khi `selftest.js` báo ❌.
