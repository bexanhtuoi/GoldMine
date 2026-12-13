# TODO.md

> Anh đánh dấu: `[x]` xong · `[~]` đang làm · `[ ]` chưa · `[?]` chờ anh quyết.
> Việc nào xong cũng phải có bằng chứng đọc lại (sheet / `GET` / trang công khai), không tick theo log.

## Đã chạy thật (13/12/2026)

- [x] Apps Script + sheet `HOANGSHEET`: 9 tab (thêm `Config`), layout/format/validation chuẩn
- [x] **Tổ chức lại code theo tầng** (bỏ tiền tố `lib_`): Config/Settings · SheetSchema/Store/Log · QuotaTracker · HttpClient/GraphClient/CmsClient/ImageClient · PageTokenStore/PageService/ReelStore · StoryService/ReelLedger/QueueService · Job* · Setup/Menu
- [x] **Tab `Config`** cho cấu hình riêng từng CTV (đè lên `APP_CONFIG`), có cột NOTE
- [x] Thêm Page: gộp page theo PAGE_ID, chọn via giữ page, ghi `STORY_ID`
- [x] Thêm Reels / Thống kê: batch Graph, **5 reel mới nhất/page** (`REEL_FETCH_LIMIT`)
- [x] Queue + trigger 5 phút: 1 dòng = 1 việc, PAGE_BATCH 30, nhóm 5 page, dừng 200s
- [x] Gắn link: UI chọn reel → ảnh bìa (ArgoLink jpeg) → truyện 5 phần (CMS qua relay) → ghi `Story!J` → comment → `LINKED`
- [x] CMS qua Cloudflare Worker relay (`CMS_RELAY` / `CMS_RELAY_KEY`)
- [x] Telegram: báo cáo hàng đợi, tạo truyện, comment, báo cáo ngày 07:00, hạn mức theo tài khoản
- [x] Hẹn giờ theo nhóm (queue/stats/link/health/report/cleanup) + popup bật/tắt
- [x] Dọn dữ liệu: Log/Queue 3 ngày · Stats 30 ngày
- [x] Queue/Log mới nhất lên đầu; chuẩn hoá định dạng cột (PAGE_ID text, ID số)

## Chờ anh quyết

- [?] **Via mới**: via hiện tại đã chết. Cần token via mới → nhập `ENV` + tab `Via`, rồi bật lại các nhóm hẹn giờ
- [?] **Reup**: có làm worker cắt video (ffmpeg) chạy ngoài Apps Script không? (máy anh hay VPS)
- [?] **Tìm story tự động**: Graph không có feed reels → giữ nhập tay, hay dùng nguồn khác?
- [?] **`VIA_EXTRA`**: page do nhiều via cùng nắm — có cần cột ghi chú via phụ không?

## Việc tiếp theo

- [ ] Nối `JobPost` với worker cắt video (reup → cắt → Drive → Queue POST)
- [ ] Tăng `REEL_FETCH_LIMIT` hoặc job đo toàn bộ reel khi cần số liệu đầy đủ
- [ ] Viết `docs/CTV-SETUP.md` (git + clasp; cấu hình riêng ở tab `Config`)
- [ ] Soát lại `docs/TOOL-DESIGN.md` theo cấu trúc file mới
