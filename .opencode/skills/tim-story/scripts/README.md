# scripts/ — tim-story

## Thành phần

| File | Việc |
|---|---|
| `hunt.js` | Lõi săn: `runBatch({cycles, perCycle, ...})` lướt feed Reels, lọc reel, check trùng sheet, đọc comment tác giả; trả về danh sách reel nhận được |
| `run.js` | Runner chạy dài: lặp `runBatch` tới khi đủ `TARGET` hoặc hết `--until`, tự nghỉ, tự retry khi lỗi, ghi `data/tim-story/status.json` + `run.log` |
| `review.js` | Tầng duyệt cuối: chấm từng reel `DAT` / `CAN_XEM_LAI` kèm lý do, xuất `picks-dat.json` |

Dùng chung: `scripts/bridge.js`, `scripts/sheet.js`, `scripts/text.js`, `scripts/diag.js`, `scripts/selectors.js`.

## Dữ liệu ra (`data/tim-story/`)

| File | Nội dung |
|---|---|
| `picks-all.json` | Mọi reel đã nhận (sắp theo caption dài nhất) |
| `picks-dat.json` | Reel đã duyệt đạt — dùng để ghi sheet |
| `status.json` | Tiến độ: tổng, target, deadline, id các reel |
| `run.log` / `console.log` | Log chi tiết từng thẻ |
| `errors/` | Ảnh chụp + JSON khi lỗi |

## Chạy

```powershell
cd C:\Users\PC\Downloads\MMO\scripts
powershell -File .\start-bridge.ps1
node .\selftest.js          # phải 15/15 OK

cd C:\Users\PC\Downloads\MMO\.opencode\skills\tim-story\scripts

# thử nhanh
$env:TARGET="3"; $env:MAX_CYCLES="1"; $env:BATCH_CYCLES="3"
node .\run.js --until 23:59

# chạy dài
$env:TARGET="20"; $env:MAX_CYCLES="16"; $env:BATCH_CYCLES="20"; $env:GAP="45"
node .\run.js --until 23:59

# duyệt
node .\review.js
```

## Điều kiện nhận reel

| Tiêu chí | Ngưỡng |
|---|---|
| Thời lượng | 15–30s |
| Like | > 8.000 |
| Comment | > 100 |
| Caption | ≥ 3.000 ký tự **và** ≥ 450 từ |
| Ngôn ngữ | Truyện tiếng Anh (tỷ lệ ký tự tiếng Việt < 0,3%) |
| Comment tác giả | Có link truyện, **≤ 7 ngày** |
| Trùng sheet | Không (shingle 10 từ với 119 caption cột B + E) |

## Ghi vào sheet FULL (chỉ sau khi người dùng duyệt)

- **B** = caption sạch · **L** = `https://www.facebook.com/reel/<id>` · **M** = `false`
- Ghi vào dòng trống đầu tiên của cột B; không đụng cột khác.

## Lưu ý

- Script **không** comment/đăng gì; chỉ đọc và lưu danh sách.
- Mỗi via/phiên Facebook có feed riêng — muốn kết quả khác nhanh thì đổi `SEEDS` sang reel drama khác.
- Chạy dài hàng giờ: kiểm tra `status.json` định kỳ, không cần mở Chrome.
