# PLAN.md

> 📌 **Tài liệu lịch sử (kế hoạch kickoff 08/12/2026)** — kế hoạch này đã hoàn thành. Trạng thái và kiến trúc hiện tại xem `.opencode/AGENTS.md`.

## Vấn đề

Bản `..\MMO` tự động hoá bằng UI (Chrome + DOM/CDP). Chạy được nhưng lỗi nhiều và lặp lại vì UI đổi, toạ độ chuột, tab treo, CKEditor, tài khoản via bị checkpoint. Cần kiểm tra: **cùng nghiệp vụ đó chạy hoàn toàn bằng API được không, lỗi có giảm thật không** — trước khi viết nhiều code.

## Nguyên tắc chọn thứ tự

Làm từ chỗ **rủi ro thấp → cao**, mỗi bước phải **chứng minh được bằng dữ liệu đọc lại**:
1. Bước nào đã chứng minh bằng API rồi (CMS, ảnh, đọc sheet) → dựng lại, không cần mạo hiểm.
2. Bước nào chỉ đọc (insights, sheet) → thử trước vì sai cũng không mất gì.
3. Bước nào ghi lên Facebook (comment, đăng bài) → làm sau cùng, chạy 1 page trước.

## Cách giải quyết (theo giai đoạn)

### Giai đoạn 0 — Trả lời 3 câu hỏi chặn (chưa code)
- Anh xác nhận: đã có Meta App chưa, app do tài khoản nào đứng tên, dùng 1 via hay nhiều via.
- Tra docs Graph API bản hiện hành: endpoint đăng video/reel, comment, insights, quyền cần, rate limit.
- Chốt: phần nào API làm được, phần nào phải **hybrid** (cắt video bằng ffmpeg, tìm reel bằng tay/UI).
- **Đầu ra**: bảng "việc → API nào → trạng thái kiểm chứng".

### Giai đoạn 1 — Đọc trước, ghi sau (rủi ro thấp)
1. `scripts/sheet.js`: đọc `ManagerAccount` + `FULL` bằng gviz CSV (đã biết cách), chuẩn hoá thành danh sách page `Đang làm` + STT + via.
2. `scripts/fb.js`: `GET /me/accounts` → danh sách page + page token; lưu **không** log token.
3. `GET /{page_id}/insights` + video insights cho 1 page → so số với báo cáo ChatGPT của bản UI (cùng page, cùng ngày). Lệch thì tìm hiểu trước, đừng vội thay dashboard.
- **Mốc dừng**: báo anh bảng 44 page (hoặc số thực tế) + số liệu 1 page đối chiếu được.

### Giai đoạn 2 — Ghi nội dung lên page (rủi ro trung bình)
4. Comment bằng API: chọn 1 reel **đã có link** trong sheet, comment đúng nội dung cột J, rồi `GET` lại comment để chứng minh.
5. Đăng video/reel: upload 1 video đã cắt sẵn (ffmpeg) lên 1 page, kiểm chứng bằng `GET` danh sách video của page.
- **Mốc dừng**: 1 comment + 1 video thật trên 1 page; đọc lại thấy đúng mới nhân rộng.

### Giai đoạn 3 — Ghép quy trình
6. Ghép chuỗi gắn link: đọc sheet → ảnh (OpenLux) → truyện (CMS API) → ghi cột I → comment API.
7. Ghép chuỗi reup: lấy video gốc (API) → ffmpeg cắt đầu/đuôi → upload → kiểm chứng thời lượng.
8. Chạy theo lô 3–4 page, kiểm chứng giữa lô (theo `rules/giam-sat.md`).

### Giai đoạn 4 — Bỏ phụ thuộc UI còn sót
9. Thay ghi sheet bằng Sheets API/Apps Script (nếu làm được → hết lỗi lệch dòng).
10. Thay đo view bằng insights (nếu số khớp) → bỏ dashboard `fbtool.site`.
11. Tìm reel: quyết định giữ tay hay tìm nguồn khác.

## Công cụ và phương pháp (từ EXPLORE.md)
- **CMS OnePublish API** — đã kiểm chứng, dùng lại nguyên logic 3 request.
- **OpenLux image API** (`doubao-seedream-4-5` / `5-5` + `watermark:false`) — thay ChatGPT.
- **gviz CSV** để đọc sheet; Sheets API cho ghi (chưa kiểm chứng).
- **ffmpeg** để cắt video (API không cắt được) — cần cài/kiểm tra máy có sẵn.
- **Node** cho script + `fetch` (Node 18+), `process.exit(0)` cuối script.

## Nếu cách A không được thì cách B
- **A** (API đầy đủ) fail ở bước ghi (thiếu quyền, App Review không qua, via bị hạn chế) → **B**: hybrid — API cho đọc/CMS/ảnh/sheet, **UI cho riêng bước ghi** (bản MMO đã có sẵn script), dùng lại `.opencode` cũ.
- **A** fail ở reels (API không cho đăng reel thường) → **B**: đăng video dạng thường bằng API + chấp nhận khác định dạng; hoặc quay lại UI cho bước đăng.
- **A** fail ở insights (metric bị bỏ, số lệch) → **B**: giữ dashboard/ChatGPT làm nguồn số, API chỉ để comment.
- Nếu cả A và B fail → **C**: bán tự động (em chuẩn bị dữ liệu + comment + truyện + ảnh bằng API, anh bấm đăng).

## Đầu ra mong đợi
1. Một bảng **"việc → API → đã kiểm chứng chưa"** cho toàn bộ 9 bước, có bằng chứng (số đọc lại, link thật).
2. Ít nhất 3 bước chạy được hoàn toàn bằng API: **tạo ảnh, tạo truyện, comment**.
3. Kết luận rõ: bước nào bỏ được UI, bước nào buộc phải hybrid, và lỗi giảm được bao nhiêu so với bản UI.

---

## Kiến trúc triển khai (đề xuất 08/12/2026)

**Nguyên tắc: script làm việc, opencode làm kỹ sư.** Không giao cho agent chạy 44 page mỗi ngày.

| Phương án | Được | Mất | Kết luận |
|---|---|---|---|
| **A. Opencode tự chạy workflow** (agent gọi từng bước) | linh hoạt, không phải viết nhiều | **không deterministic** (cùng input, khác output), tốn token/thời gian, khó audit, dễ bỏ qua bước kiểm chứng | ❌ không dùng cho việc lặp lại |
| **B. CLI job + scheduler** (`node src/cli.js <job>`) | chạy lại y hệt, rẻ, có log/ledger, test được, kiểm chứng tự động | cần gõ lệnh (hoặc Task Scheduler) | ✅ **xương sống** |
| **C. App + UI** (web/Electron) | dễ cho người không rành máy | thêm 1 tầng phải bảo trì, chậm nhất | ⏳ làm sau, bản mỏng |

**Phân vai:**
- **Script (B)** làm mọi việc lặp lại: thống kê, gắn link, reup, đăng Part 1. Mặc định `dry`, `--go` mới ghi; mỗi lần ghi đều ghi ledger + verify bằng `GET`.
- **Scheduler**: Windows Task Scheduler gọi script theo giờ (bền, không phụ thuộc agent). Không dùng cron của agent cho việc production.
- **Opencode (A)**: viết/sửa job khi Meta đổi API, đọc báo cáo, phát hiện bất thường, xử lý ca lỗi, và trả lời câu hỏi dữ liệu, **không** phải người bấm nút.
- **UI (C)**: chỉ làm khi cần cho người khác dùng. Bản rẻ nhất: 1 trang HTML local (`127.0.0.1`, không framework) hiển thị báo cáo + nút Run/Duyệt. Cách khác rẻ hơn nữa: **báo cáo qua Telegram/Zalo** sau mỗi lượt.

**Về Google Apps Script**: chỉ nên dùng cho **ghi sheet** (nếu muốn ở trong hệ Google thay vì service account), không dùng làm UI chính của tool. Đừng quay lại UI automation.

**Lộ trình:** (1) đủ 4 job CLI + scheduler chạy 1 tuần ổn định → (2) thêm `doctor` + báo cáo/Telegram → (3) mới làm UI mỏng.
