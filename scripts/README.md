# scripts/reup.js — Reup video lên fanpage (chạy trên máy)

Reup **không qua Apps Script**: script Node chạy trên máy anh, tự cắt video bằng `ffmpeg` rồi đẩy lên Facebook bằng Graph API (system user token). Caption lấy từ tab `Story` của Sheet.

## 1. Chuẩn bị (1 lần)

| Cần | Ở đâu |
|---|---|
| Node 18+ (đã có) | — |
| **ffmpeg + ffprobe** trong PATH | kiểm: `ffmpeg -version` |
| `data/gcp-sa.json` | service account đọc Sheet (đã có) |
| **`data/fb-token.txt`** | dán **system user token** vào (1 dòng, không ngoặc kép). File này đã gitignore |
| Video gốc `<STORY_ID>.mp4` | mặc định `C:\Users\PC\Downloads\story-video` |

## 2. Chạy khô (không đăng) — xem kế hoạch trước

```bash
node scripts/reup.js --pages 1-10
```

In ra: page, khung cắt **ngẫu nhiên** của hôm nay, thời lượng sau cắt, số ký tự caption, file có đạt chuẩn không.

## 3. Đăng thật

```bash
node scripts/reup.js --pages 1 --go          # 1 page trước, kiểm chứng
node scripts/reup.js --pages 1-10 --go --gap 20   # 10 page, cách nhau 20 phút
```

| Cờ | Ý nghĩa |
|---|---|
| `--pages 1-10` / `--pages 1,4,7` | chọn page theo **ID nội bộ** trong tab `Page` (mặc định: mọi page ACTIVE) |
| `--dir <path>` | thư mục video gốc khác |
| `--gap <phút>` | nghỉ giữa các page (mặc định 0) |
| `--force` | cho đăng lại page đã reup hôm nay |
| `--go` | đăng thật (thiếu cờ = chạy khô) |

## 4. Cắt video — quy tắc

Mỗi ngày cắt **ngẫu nhiên trong khung**, nên các ngày khác nhau về thời lượng:

| Vị trí | Khung ngẫu nhiên |
|---|---|
| Đầu | **0,5 – 1,0s** |
| Đuôi | **1,0 – 2,0s** |
| Kết quả | `gốc − (đầu + đuôi)` — với gốc 30,04s ra **27,0 – 28,5s** |

Điều kiện bắt buộc trước khi đăng:

- `≥ 15s` (sàn của Facebook)
- nằm trong `[gốc − 3,2s ; gốc − 0,8s]`
- **≥ 540×960**, đúng 9:16

Kiểm bằng `ffprobe` (mili-giây), **không tin số trên UI** — Meta làm tròn lên.

Bản cắt được cache tại `story-video/reup/<STORY_ID>-<YYYY-MM-DD>.mp4`:

- Chạy lại trong ngày → dùng lại file, không cắt lần 2
- Sang ngày mới → cắt khung khác (random mới)

## 5. Caption

Lấy `Story.CAPTION_FACEBOOK` của đúng `Page.STORY_ID`, rồi cắt theo đúng rule đăng bài:

1. Bỏ dòng header `PART 1` / `PART 1:` / `PART 1: Tên chương` (chỉ 2 dòng đầu)
2. **Giữ** dòng hook `🔥 PART 2 IS READY…` và dòng CTA `Still following along?…`
3. Cắt từ dòng `PART 2:` trở xuống (toàn bộ nội dung phần 2)

## 6. Đăng & kiểm chứng

```
POST /{page_id}/video_reels            start → video_id + upload_url
POST {upload_url}                      bytes gốc (header Authorization: OAuth <page token>)
POST /{page_id}/video_reels            finish {video_state: PUBLISHED, description, is_ai_generated: true}
GET  /{video_id}?fields=id,status,length   → publish_status = published, length thật
```

Script chỉ coi là thành công khi đọc lại được `publish_status = published` (hoặc `video_status = ready` có `length > 0`).

## 7. Chống trùng & log

| Cơ chế | Cách làm |
|---|---|
| 1 page / ngày | Đọc `data/reup-log.jsonl`, page nào có entry hôm nay đã `published` thì bỏ qua (trừ `--force`) |
| Cache bản cắt | File `<ID>-<ngày>.mp4` — chạy lại không cắt lại |
| Log | `data/reup-log.jsonl`: mỗi dòng JSON gồm giờ, page, story, file, đầu/đuôi cắt, thời lượng, videoId, publish, length |
| Lỗi | Trang lỗi không chặn page khác; cuối lượt in tổng kết và exit code ≠ 0 |

## 8. Không làm gì

- Không ghi vào Sheet (Thống kê hẹn giờ tự đo và ghi `Reel`/`Stats`)
- Không đăng Story (chỉ Reels)
- Không đăng quá 1 lần/page/ngày (trừ `--force`)
- Không retry mù: nếu `finish` timeout, kiểm tra lại reel trước khi chạy lại
