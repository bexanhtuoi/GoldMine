# TODO.md

> Anh đánh dấu: `[x]` xong · `[~]` đang làm · `[ ]` chưa · `[?]` chờ anh quyết.
> Việc nào xong cũng phải có bằng chứng đọc lại (sheet / `GET` / trang công khai), không tick theo log.

## Đã chạy thật (13/12/2026)

- [x] Apps Script + sheet `HOANGSHEET`: 9 tab (thêm `Config`), layout/format/validation chuẩn
- [x] **Tổ chức lại code theo tầng** (bỏ tiền tố `lib_`), mỗi file 1 trách nhiệm:
  - cấu hình: `Config` (mặc định) · `Settings` (tab Config)
  - sheet: `SheetSchema` (khai báo) · `SheetLayout` (format) · `SheetStore` (đọc/ghi) · `SheetLog`
  - hạ tầng: `QuotaTracker` · `HttpClient` · `DriveStore` · `Notify` · `Ui`
  - API: `GraphClient` · `CmsClient` · `ImageClient`
  - dữ liệu: `PageTokenStore` · `PageService` · `ReelStore` · `StoryService` · `ReelLedger`
  - luồng: `QueueService` · `QueueNotify` · `JobMeasure` · `JobLink` · `JobPost`
  - menu: `Menu` · `MenuSetup` · `MenuJobs` · `DailyReport` · `TriggerService`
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
- [x] **Git**: repo `https://github.com/bexanhtuoi/GoldMine.git` (nhánh `master`), đã push bản đầu
- [x] **README** cho CTV: yêu cầu, 9 bước cài, pull/push, cấu hình, lỗi thường gặp
- [x] `appscript/.clasp.json.example` + gitignore `.clasp.json` (scriptId riêng từng người)

## Kiểm chứng đã làm sau khi tách file

- [x] `clasp push -f` 37 file; `clasp pull` sang thư mục khác → remote khớp local từng tên
- [x] Không trùng tên hàm/hằng toàn project (247 định nghĩa, 0 trùng)
- [x] `node --check` toàn bộ `.gs`
- [x] Harness `tempt/sim-queue.js`: STATS/ADD_REEL/LINK/POST + job lạ + retry + chống xếp lại
- [x] Harness `tempt/sim-config.js`: tab Config đè `APP_CONFIG`, đúng kiểu số/boolean, seed không nhân đôi
- [x] `tempt/check-refs.js`: mọi hàm HTML gọi qua `google.script.run` đều tồn tại
- [ ] **Chờ anh bấm thử trên Sheet** (sau lần tách cuối): Khởi tạo/Cập nhật · Thêm Page · Gắn link · Hẹn giờ

## Chờ anh quyết

- [?] **Nạp token system user**: đã kiểm chứng token `SYSTEM_USER` của anh chạy được (10 page, đủ 7 quyền, không hết hạn). Cần anh tạo **token mới** (token cũ đã lộ trong chat) → dán vào tab `ENV` key `SYSTEM_FB_KEY` + thêm dòng tab `Via` (TYPE=SYSTEM) → rồi **Thêm Page** để tool ghi 10 page vào sheet
- [?] **Via mới**: via người hiện tại đã chết. Nếu dùng system user thì bỏ qua via người
- [?] **Reup**: có làm worker cắt video (ffmpeg) chạy ngoài Apps Script không? (máy anh hay VPS)
- [?] **Tìm story tự động**: Graph không có feed reels → giữ nhập tay, hay dùng nguồn khác?
- [?] **`VIA_EXTRA`**: page do nhiều via cùng nắm — có cần cột ghi chú via phụ không?
- [?] **Repo private/public**: nếu public thì tuyệt đối không commit token; hiện `ENV` nằm trong Sheet nên OK

## Việc tiếp theo

- [ ] Nối `JobPost` với worker cắt video (reup → cắt → Drive → Queue POST)
- [ ] Tăng `REEL_FETCH_LIMIT` hoặc job đo toàn bộ reel khi cần số liệu đầy đủ
- [ ] Soát lại `docs/TOOL-DESIGN.md` theo cấu trúc file mới
- [ ] (tuỳ chọn) Đổi tên hàm theo domain + cập nhật trigger handler — chỉ làm khi rảnh, vì trigger trỏ theo tên hàm
