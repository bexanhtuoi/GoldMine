# AGENTS.md — MMO-v2 (toàn bộ bằng API, chạy trên Google Apps Script)

## 1. Mô tả dự án và vai trò Agent

**MMO-v2 là gì**: bản làm lại của `..\MMO`. Nghiệp vụ giữ nguyên, **tầng thực thi đổi hoàn toàn sang API** — không điều khiển trình duyệt, không DOM, không toạ độ chuột, không profile Chrome.

**Trạng thái (13/12/2026)**: tool đã chạy thật end-to-end trên Apps Script + Google Sheet:
- Thêm reel / Thống kê (batch Graph, 5 reel mới nhất mỗi page)
- Gắn link: tạo ảnh bìa → tạo truyện 5 phần trên CMS → ghi `Story!J` → comment dưới tên page → `LINKED = TRUE`
- Queue + trigger 5 phút, báo cáo Telegram, dọn dữ liệu, kiểm token, hạn mức theo tài khoản

**Vai trò Agent (Hương)**: bảo trì và mở rộng tool, **kiểm chứng bằng dữ liệu đọc lại** (GET / sheet / trang công khai), không suy đoán, không báo "xong" khi chưa thấy bằng chứng.

**Ngôn ngữ**: tiếng Việt, xưng "em", gọi người dùng "anh".

---

## 2. Kiến trúc

```
MMO-v2/
├── .opencode/                 # AGENTS, EXPLORE, PLAN, TODO, LESSON + rules/ + skills/
├── appscript/                 # TOOL CHÍNH (Apps Script gắn với Sheet HOANGSHEET)
│   ├── .clasp.json            # scriptId + rootDir=src + filePushOrder
│   └── src/
│       ├── Config.gs            # APP_CONFIG mặc định + getConfig (cache) + getToken
│       ├── Settings.gs          # tab Config: đọc/ghi cấu hình riêng từng CTV
│       ├── SheetSchema.gs       # khai báo tab/header/số dòng/định dạng/màu/độ rộng (dữ liệu)
│       ├── SheetLayout.gs       # thi hành layout: tạo tab, header, màu, dropdown, chiều cao
│       ├── SheetStore.gs        # readObjects · writeBlock · updateCell · nextId · giờ dùng chung
│       ├── SheetLog.gs          # log mới nhất lên đầu (gom lô 10 dòng)
│       ├── QuotaTracker.gs      # đếm runtime theo tài khoản (90 phút/ngày)
│       ├── HttpClient.gs        # fetchJson · urlFetchText (retry/backoff)
│       ├── DriveStore.gs        # folder gốc + image/video/report
│       ├── Notify.gs            # Telegram (HTML + fallback text, chia tin dài)
│       ├── Ui.gs                # popup kết quả (menu context)
│       ├── GraphClient.gs       # Graph: batch, list reel, insights, comment, publish
│       ├── CmsClient.gs         # CMS OnePublish qua relay
│       ├── ImageClient.gs       # ArgoLink → Drive image/<ID>.jpg
│       ├── PageTokenStore.gs    # via + page token (cache, xoá khi lỗi)
│       ├── PageService.gs       # pageRows · pageById
│       ├── ReelStore.gs         # tra reel theo id FB · upsert · đếm 24h
│       ├── StoryService.gs      # Story theo STORY_ID · comment text · ảnh+truyện · comment
│       ├── ReelLedger.gs        # sổ Reel/Stats 1 lượt chạy · đánh lại ID · công thức STATUS
│       ├── QueueService.gs      # hàng đợi: enqueue · sort · mark · dispatcher
│       ├── QueueNotify.gs       # nhãn job, số có dấu chấm, lỗi thân thiện, tin Telegram
│       ├── JobMeasure.gs        # runner ADD_REEL/STATS: batch Graph + phân loại lỗi
│       ├── JobLink.gs           # runner LINK: truyện + comment reel
│       ├── JobPost.gs           # runner POST: đăng reel từ Drive + popup chọn page/giãn cách
│       ├── JobHealth.gs         # kiểm token via + đồng bộ Page
│       ├── JobPageImport.gs     # Thêm Page: gộp theo PAGE_ID, chọn via
│       ├── JobCleanup.gs        # dọn Log 3d · Queue 3d · Stats 30d
│       ├── Setup.gs             # seed tab + seed Config + migrate
│       ├── Menu.gs              # onOpen + menu + lock + cờ hẹn giờ
│       ├── MenuSetup.gs         # lệnh Khởi tạo / Cập nhật Sheet
│       ├── MenuJobs.gs          # lệnh chạy tay (Page/Reels/Thống kê/Gắn link/Queue...)
│       ├── DailyReport.gs       # báo cáo ngày 07:00 (từng sheet + reel đã gắn + hạn mức)
│       ├── TriggerService.gs    # 6 nhóm hẹn giờ: cài/gỡ/trạng thái/chủ sở hữu
│       ├── Dashboard.gs          # web app dashboard: doGet + dashboardData + ?api=json
│       ├── PagePicker.html
│       ├── LinkPicker.html
│       ├── PostPicker.html
│       ├── TriggerManager.html
│       ├── DashboardPage.html    # trang dashboard (template gọi include Css/Js)
│       ├── DashboardCss.html     # CSS dashboard (tự bọc <style>)
│       └── DashboardJs.html      # JS dashboard (tự bọc <script>)
├── docs/TOOL-DESIGN.md        # thiết kế tab/cột + luồng
├── docs/dashboard.html        # bản tĩnh của dashboard cho GitHub Pages (fetch JSON CORS)
├── docs/cloudflare-worker-cms-relay.js # Worker relay cho CMS (Cloudflare chặn IP Google)
├── tempt/                     # script nháp/kiểm chứng (gitignore) — xong thì xoá
└── data/                      # gcp-sa.json, _env-backup.txt (gitignore)
```

Nguyên tắc tổ chức:
- Tầng: `*Client` (HTTP) → `*Store`/`*Service` (dữ liệu) → `QueueService`/`Job*` (luồng) → `Menu`.
- Thêm 1 loại việc mới = thêm **1 file `Job*`** (runner) + khai báo `JOB_LABELS` + menu enqueue; không sửa `QueueService` trừ khi đổi cơ chế hàng đợi.
- **Client API** (`HttpClient`, `GraphClient`, `CmsClient`, `ImageClient`) không biết gì về Sheet.
- Cấu hình: mặc định trong `Config.gs`, riêng từng máy ở tab `Config` (xem `Settings.gs`).
- **1 request ghi = 1 lần**, đọc lại để chốt; ưu tiên batch Graph (50 sub-request/lời gọi).
- File tạm chỉ để trong `tempt/`; script kiểm chứng dùng service account `data/gcp-sa.json`.

---

## 2b. Dữ liệu: Sheet `HOANGSHEET`

ID: `1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U` (Apps Script container)

| Tab | Cột chính | Ghi chú |
|---|---|---|
| `ENV` | KEY / VALUE | token FB, IMAGE_API_KEY, CMS_TOKEN, TELEGRAM_* |
| `Config` | KEY / VALUE / NOTE | cấu hình riêng từng CTV (đè lên `APP_CONFIG`); sửa ở đây, không sửa code |
| `Via` | ID · NAME · TOKEN · PROXY · TYPE · STATUS · PAGES_COUNT | `TOKEN` = **tên key** trong ENV |
| `Page` | ID · **STORY_ID** · NAME · PAGE_ID · FOLLOW · LINK · STATUS · VIA_NAME · BUSSINESS_NAME | `STORY_ID` trỏ tới `Story.ID`; trống thì lấy `ID` |
| `Story` | ID · STORY_SOURCE · STORY_SAMPLE · STORY_VERIFIED · FULL_STORY_LINK · CAPTION_FACEBOOK · VIDEO_PROMPT_20S · VIDEO_PROMPT_30S · IMAGE_PROMPT · **LINK** · COMMENT | **Chỉ được ghi cột `LINK` (J)** khi tool tạo truyện xong; các cột khác read-only |
| `Reel` | ID · PAGE_ID · LINK · VIEW · LINKED · POSTED_AT · LAST_STATIS_AT · STATUS | `ID` đánh lại 1..n theo thứ tự hiển thị; **khoá chống trùng là `LINK`** |
| `Stats` | ID · PAGE_ID · REEL_ID · VIEW · LIKE · COMMENT · SHARE · STATIS_AT | `REEL_ID` = **id Facebook** của reel (không phải số thứ tự) |
| `Queue` | ID · JOB · PAGE_ID · REF_ID · STATUS · ATTEMPTS · REQUESTED_AT · STARTED_AT · FINISHED_AT · ERROR | 1 dòng = 1 việc; **mới nhất ở trên** |
| `Log` | TIMESTAMPS · STATUS · JOB · STEP | **mới nhất ở trên**, giữ 3 ngày |

Định dạng: `PAGE_ID / STORY_ID / REF_ID / REEL_ID` = TEXT; `ID / FOLLOW / VIEW / LIKE…` = số; Story dòng 50px, các tab khác 24px; cột chữ dài = CLIP.

---

## 2c. Luồng chạy

```
Menu (Thêm Page / Thêm Reels / Thống kê / Gắn link)  → chỉ GHI Queue (không gọi FB ngay)
Trigger 5 phút                                       → bốc PENDING, chạy, cập nhật Queue
```

- **Mỗi lượt**: tối đa `PAGE_BATCH` (30) việc, xử lý theo nhóm 5 page, dừng ở `TIME_BUDGET_SECONDS` (200s).
- **ADD_REEL / STATS**: 1 batch list reel (5 reel mới nhất/page — `REEL_FETCH_LIMIT`) + batch insights → cập nhật `Reel`, thêm reel mới, ghi `Stats`.
- **LINK**: nếu `Story!J` trống → tạo ảnh bìa `image/<ID>.jpg` → tạo truyện 5 phần trên CMS (verify `parts=5`, `published`, sai thì xoá) → ghi `Story!J` → comment bằng page token → `GET` đọc lại → `LINKED = TRUE`.
- **Lỗi tạm thời** (429/5xx/nghẽn/Cloudflare) → trả `PENDING`, tăng `ATTEMPTS`; ≥ 3 lần → `ERROR`.
- Cuối lượt: sắp lại Queue (ID giảm dần), ghi Reel/Stats, gửi Telegram.

**Hẹn giờ theo nhóm** (mỗi tài khoản bật 1 nhóm để chia 90 phút/ngày):
`queue` 5 phút · `stats` 2h (:05) · `link` 2h (:35) · `health` 06:50 · `report` 07:00 · `cleanup` 03:00

---

## 3. Constraint bất biến

1. **Không tin script, không tin `200`**: bằng chứng là `GET` lại / đọc lại sheet / mở trang công khai.
2. **Không retry mù lệnh ghi**: `POST` timeout ≠ chưa tạo → `GET` kiểm tra trước khi gửi lại (tránh comment/truyện trùng).
3. **1 page = 1 story**, ngưỡng vàng **> 5.000 view**, chỉ gắn link khi reel 🟡 và page `ACTIVE`.
4. **Story chỉ ghi cột `J`**; mọi cột khác do anh sửa tay.
5. **Không tự ý**: không đăng bài, không đổi via, không xoá dữ liệu, không mua proxy khi anh chưa cho phép.
6. **Bảo mật**: cấu hình mặc định trong `Config.gs`, cấu hình riêng ở tab `Config`; bí mật trong tab `ENV` + `data/`; **không in token ra log/báo cáo**. `.env` đã bỏ.
7. **CMS bị Cloudflare chặn IP Google** → mọi lời gọi CMS phải qua `CMS_RELAY` (Worker). Gọi trực tiếp sẽ 403 "Just a moment".
8. **Số liệu lệch → mặc định anh đúng**: dump dữ liệu thô, tìm lỗi ở code trước.

---

## 4. Công cụ và lệnh

| Việc | Lệnh / cách |
|---|---|
| Push code | `cd appscript && clasp push -f` (scriptId trong `.clasp.json`) |
| Kéo code người khác sửa trên web | `cd appscript && clasp pull -f` (chỉ khi cần) |
| Đọc/ghi Sheet để kiểm chứng | Node + service account `data/gcp-sa.json` (script trong `tempt/`) |
| Tạo ảnh bìa | ArgoLink `argolink.io/v1`, `output_format: jpeg`, ~20–35s/ảnh |
| Tạo truyện | CMS OnePublish qua relay Worker (`docs/cloudflare-worker-cms-relay.js`) |
| Thông báo | Telegram bot (token trong `ENV`) |
| Cắt video | ffmpeg (chưa nối worker — reup/post cần worker ngoài) |

### 4b. Repo Git và quy trình

- Repo: `https://github.com/bexanhtuoi/GoldMine.git`, nhánh `master`. **Không commit**: `.clasp.json`, `.clasprc.json`, `data/`, `tempt/`, token.
- Quy trình: sửa ở máy → `clasp push -f` (kiểm chứng trên Sheet) → `git commit` → `git push`. CTV: `git pull` → `clasp push -f` → Sheet → Job → Cập nhật.
- **Không sửa trên Apps Script web editor** (lần push sau ghi đè).
- Trước khi refactor mạnh: `clasp push -f` để có bản khôi phục trên remote (`clasp pull` lấy lại được).
- Hướng dẫn CTV đầy đủ: `README.md` (gốc) + `appscript/README.md`.


**Giới hạn đã biết**
- Graph **không có endpoint "lướt feed reel"** → tìm story mới vẫn phải làm tay/nhập link.
- Apps Script: **6 phút/lần chạy, 90 phút/ngày/tài khoản** → phải chia nhóm trigger khi mở rộng.
- Reup cần ffmpeg → phải có worker ngoài (VPS/máy), Apps Script không cắt video.
