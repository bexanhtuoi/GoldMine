# GoldMine - Tool fanpage (v3: Apps Script + UI)

> ⚠️ **Cập nhật 15/12/2026 — v3**: Facebook hạn chế Business/app vì automation API → **bỏ Graph API**. Apps Script (trigger 5') chỉ lo **tạo ảnh + truyện CMS + ghi `Story.LINK`**; các thao tác Facebook (**đo view reel, comment link**) do agent làm bằng **UI trình duyệt thật** (xem `.opencode/rules/ui-trinh-duyet.md`, `.opencode/skills/thong-ke-ui|gan-link-ui|tao-truyen`). Sheet còn: `ENV`, `Config`, `Page`, `Story`, `Reel`, `Stats`, `Queue` (bỏ `Via`, `Log`). Phần mô tả API bên dưới là **bản v2 lịch sử** — không còn dùng để ghi Facebook.

Tool tự động hoá việc nuôi fanpage: **đo reel → tìm reel vàng → tạo truyện → gắn link → comment** trên Google Sheet. Toàn bộ chạy bằng API (Facebook Graph, CMS, tạo ảnh, Telegram), **không điều khiển trình duyệt**, nên không sợ giao diện Facebook đổi.

- Nền tảng: **Google Apps Script** gắn với 1 Google Sheet
- Chạy tự động bằng trigger 5 phút + các nhóm hẹn giờ khác
- Bí mật (token) nằm trong **tab `ENV`**, cấu hình riêng từng người nằm trong **tab `Config`** — không sửa code

---

## 1. Tool làm được gì

| Việc | Mô tả ngắn |
|---|---|
| **Thêm Page** | Dán danh sách page Facebook → tool gộp theo `PAGE_ID`, gán via giữ page |
| **Thêm Reels** | Lấy **5 reel mới nhất** của từng page ACTIVE, ghi vào tab `Reel` |
| **Thống kê** | Đo view/like/comment/share bằng Graph insights, ghi lịch sử vào tab `Stats` |
| **Gắn link** | Reel > 5.000 view mà chưa có link → tạo ảnh bìa → tạo truyện 5 phần trên CMS → ghi link vào cột `J` → comment dưới tên page |
| **Queue** | Mọi việc đi qua 1 hàng đợi (tab `Queue`), trigger 5 phút bốc ra chạy, lỗi tạm thời thì tự chạy lại (tối đa 3 lần) |
| **Báo cáo** | Telegram: báo cáo từng lượt chạy + báo cáo ngày 07:00 (theo từng tab, reel đã gắn link, hạn mức đã dùng) |
| **Dọn dữ liệu** | Tự xoá Log 3 ngày, Queue 3 ngày, Stats 30 ngày |

---

## 2. Cách tool chạy (hiểu trong 1 phút)

```
Menu (Thêm Page / Thêm Reels / Thống kê / Gắn link)
        │  chỉ ghi 1 dòng vào tab Queue, KHÔNG gọi Facebook ngay
        ▼
   Tab Queue  ──►  Trigger 5 phút  ──►  bốc PENDING, chạy, cập nhật lại Queue
                                          │
              ┌───────────────────────────┼───────────────────────────┐
              ▼                           ▼                           ▼
        ADD_REEL / STATS              LINK                         POST
     batch Graph (50 request)   ảnh → truyện CMS → comment     đăng reel từ Drive
              │                           │                           │
              └────────────► ghi tab Reel / Stats / Story / Log ◄──────┘
```

Vì sao phải có Queue: Apps Script chỉ chạy **6 phút/lượt** và **90 phút/ngày mỗi tài khoản**. Đưa việc vào Queue rồi chia nhỏ theo lượt giúp tool không bị kill giữa đường và nhiều tài khoản có thể chia nhau hạn mức.

---

## 3. Chuẩn bị trước khi cài (làm 1 lần)

| Cần gì | Ghi chú |
|---|---|
| Tài khoản Google | Để tạo Sheet + Apps Script. **1 tài khoản = 90 phút/ngày** |
| Node.js + `clasp` | Để đẩy code từ máy lên Apps Script |
| Tài khoản Facebook (via) có quyền trên page | Quyền `CREATE_CONTENT` (đăng) và `MODERATE` (comment) |
| User token + page token | Lấy theo `rules/facebook-api.md` mục 2.2 — **đủ 7 quyền**, rồi đổi long-lived 60 ngày |
| Key tạo ảnh (ArgoLink) | `argolink.io` |
| Token CMS + relay | CMS OnePublish + Cloudflare Worker relay (xem mục 7) |
| Bot Telegram | `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` |

> Chưa có token Facebook thì tool vẫn cài được, nhưng chạy sẽ báo lỗi ở bước kiểm tra.

---

## 4. Cài đặt cho CTV — từng bước

### Bước 1 · Lấy code

```bash
git clone https://github.com/bexanhtuoi/GoldMine.git
cd GoldMine
```

### Bước 2 · Cài công cụ

```bash
npm install -g @google/clasp
clasp login
```

`clasp login` mở trình duyệt, đăng nhập **đúng tài khoản Google** sẽ chạy tool.

Sau đó bật **Apps Script API** cho tài khoản: mở https://script.google.com/home/usersettings → gạt **ON**. Không bật thì `clasp` sẽ báo lỗi quyền.

> Nếu máy chặn script PowerShell: chạy `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` rồi mở lại terminal.

### Bước 3 · Tạo Sheet + Apps Script

Cách nhanh nhất — tạo luôn từ dòng lệnh:

```bash
cd appscript
clasp create --type sheets --title "GoldMine"
```

Lệnh này tạo Google Sheet mới + file `.clasp.json` chứa `scriptId`.

Nếu đã có Sheet sẵn: mở Sheet → **Tiện ích mở rộng → Apps Script** → ⚙️ **Project Settings** → copy **Script ID** → tạo file `appscript/.clasp.json`:

```json
{
  "scriptId": "DÁN_SCRIPT_ID_VÀO_ĐÂY",
  "rootDir": "src"
}
```

> `appsscript.json` phải nằm **trong thư mục `src/`** (đã có sẵn trong repo), nếu không `clasp push` sẽ báo lỗi *"Project contents must include a manifest file named appsscript"*.

### Bước 4 · Đẩy code lên

```bash
cd appscript
clasp push -f
```

Kết quả đúng: `Pushed 37 files`. Vào Sheet, tải lại trang (F5) → xuất hiện **menu `Job`** ở thanh menu.

### Bước 5 · Khởi tạo Sheet

Menu **Job → Khởi tạo Sheet** (chỉ hiện khi Sheet còn trống).

Tool tạo 9 tab chuẩn + thư mục Drive (`image/`, `video/`, `report/`) + đổ sẵn các key cấu hình vào tab `Config`.

### Bước 6 · Nhập bí mật vào tab `ENV`

Mở tab `ENV`, điền cột `VALUE`:

| KEY | Ý nghĩa |
|---|---|
| `DUY_HOANG_FB_KEY` | Token Facebook của via (đặt tên key theo via, ví dụ `TUAN_FB_KEY`) |
| `IMAGE_API_KEY` | Key tạo ảnh ArgoLink |
| `CMS_TOKEN` | Bearer token của CMS (chỉ cần nếu **không** dùng relay) |
| `FB_APP_ID` | App ID Facebook (dùng khi debug token) |
| `TELEGRAM_BOT_TOKEN` | Token bot Telegram |
| `TELEGRAM_CHAT_ID` | Chat id nhận báo cáo |

Sau đó mở tab `Via`, mỗi via 1 dòng:

- `NAME`: tên via
- `TOKEN`: **tên key trong ENV** (ví dụ `DUY_HOANG_FB_KEY`), **không phải** token thật
- `STATUS`: `ACTIVE`

> Token trong Sheet nghĩa là **ai có quyền xem Sheet thì thấy token**. Đừng share Sheet cho người ngoài.

### Bước 7 · Kiểm tra

Menu **Job → Kiểm tra**. Tool gọi Graph bằng token của từng via, đối chiếu page nào via đó thật sự quản lý, và ghi kết quả vào tab `Log`.

- Via `OK` → làm tiếp
- Via báo `190` / `Cannot call API for app` → token sai/hết hạn, xem mục 8

### Bước 8 · Thêm page + chạy thử 1 page

1. **Job → Thêm Page** → dán danh sách page (mỗi dòng 1 page) → tick via giữ page → Lưu
2. **Job → Thêm Reels** → tool xếp việc vào Queue → **Job → Chạy Queue** (hoặc chờ trigger 5 phút)
3. **Job → Thống kê** → đo view, reel > 5.000 view sẽ hiện 🟡
4. **Job → Gắn link** → tick reel muốn gắn → tool tự làm ảnh → truyện → comment

Kiểm chứng bằng mắt: mở tab `Reel` xem view, tab `Story` xem cột `J` đã có link chưa, mở reel trên Facebook xem comment đã có chưa.

### Bước 9 · Bật hẹn giờ (chia tải giữa các tài khoản)

Menu **Job → Hẹn giờ**. Mỗi tài khoản **chỉ nên bật 1 nhóm** để chia 90 phút/ngày:

| Nhóm | Lịch | Việc |
|---|---|---|
| `queue` | mỗi 5 phút | bốc Queue chạy |
| `stats` | 2 giờ, phút :05 | nạp việc Thống kê |
| `link` | 2 giờ, phút :35 | nạp việc Gắn link |
| `health` | 06:50 hằng ngày | kiểm token + đồng bộ page |
| `report` | 07:00 hằng ngày | báo cáo Telegram |
| `cleanup` | 03:00 hằng ngày | dọn Log/Queue/Stats |

Popup có sẵn: trạng thái từng nhóm, ai đang bật, **hạn mức đã dùng / 90 phút**, nút đặt lại bộ đếm.

> Hạn mức Apps Script reset **00:00 giờ Pacific** = **15:00 giờ Việt Nam**.

---

## 5. Cấu hình: sửa ở đâu?

| Muốn đổi gì | Sửa ở |
|---|---|
| Cấu hình riêng máy/tài khoản (ngưỡng vàng, số reel lấy mỗi page, batch, múi giờ…) | **Tab `Config`** trong Sheet — có cột `NOTE` giải thích từng key |
| Giá trị mặc định cho mọi người | `appscript/src/Config.gs` (chỉ sửa khi muốn đổi cho cả nhóm) |
| Bí mật (token) | Tab `ENV` |

Vài key hay dùng:

| KEY | Mặc định | Nghĩa |
|---|---|---|
| `THRESHOLD_YELLOW_VIEW` | `5000` | View **lớn hơn** số này mới coi là reel vàng |
| `REEL_FETCH_LIMIT` | `5` | Số reel mới nhất lấy mỗi page (tăng = chính xác hơn, tốn thời gian hơn) |
| `PAGE_BATCH` | `30` | Số việc mỗi lượt trigger |
| `TIME_BUDGET_SECONDS` | `270` | Tự dừng lượt sau bao nhiêu giây (né giới hạn 6 phút) |
| `AUTO_CREATE_STORY` | `true` | Tự tạo ảnh + truyện khi Story chưa có link |
| `ENABLE_ENQUEUE_TRIGGERS` | `true` | Tự nạp Thống kê/Gắn link mỗi 2 giờ |

Sửa xong: **Job → Cập nhật** (hoặc tải lại trang) để tool đọc lại config.

---

## 6. Làm việc nhóm: pull / push

```
Sửa code trên máy  ──►  clasp push -f  ──►  git commit  ──►  git push
                                                              │
CTV khác:  git pull  ──►  clasp push -f  ──►  Sheet → Job → Cập nhật
```

Quy tắc để không đè code của nhau:

1. **Không sửa trực tiếp trên Apps Script Editor** — lần `clasp push` sau sẽ ghi đè.
2. Trước khi sửa: `git pull` + `clasp push -f` cho code máy mình khớp bản mới nhất.
3. Muốn thử cái gì mới: tạo nhánh `git checkout -b ten-viec`, xong mở Pull Request.
4. Commit message ngắn gọn, tiếng Việt hoặc tiếng Anh đều được: `feat: thêm job đo toàn bộ reel`, `fix: link picker không load`.
5. `appscript/.clasp.json` **không commit** (mỗi người 1 `scriptId`) — đã có trong `.gitignore`.

`clasp` xoá file trên remote khi file local mất → đổi tên file là bình thường, nhưng **đừng đổi tên hàm** đang được trigger trỏ tới (trigger lưu **tên hàm**, không phải tên file).

---

## 7. CMS bị Cloudflare chặn — dùng relay

CMS (`familyechoes.hadu.io.vn`) chặn IP của Google, nên Apps Script gọi trực tiếp sẽ nhận `403 Just a moment`.

Cách xử lý: dựng 1 **Cloudflare Worker** làm trung gian.

1. Tạo Worker, dán code trong `docs/cloudflare-worker-cms-relay.js`
2. Đặt secret: `CMS_BASE` (domain CMS), `CMS_TOKEN` (Bearer token), `RELAY_KEY` (khoá riêng của bạn)
3. Trong Sheet, tab `Config`:
   - `CMS_RELAY` = URL Worker (ví dụ `https://cms-relay.abc.workers.dev`)
   - `CMS_RELAY_KEY` = đúng `RELAY_KEY` ở trên

Để trống `CMS_RELAY` = gọi thẳng CMS (chỉ dùng khi chạy từ máy không bị chặn).

---

## 8. Lỗi thường gặp

| Hiện tượng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `190` / `Cannot call API for app` | Token sai, hết hạn, hoặc via chưa là Tester của app | Lấy token mới, nhập lại `ENV`; nhớ **Job → Kiểm tra** |
| `(#200)` / `(#283)` thiếu quyền | Via không có `CREATE_CONTENT` / `MODERATE` trên page | Cấp quyền trên page hoặc đổi via |
| `459` | Via bị checkpoint/khoá | **Dừng**, mở khoá tài khoản trước khi chạy tiếp |
| `403 Just a moment` khi tạo truyện | Cloudflare chặn IP Google | Bật relay (mục 7) |
| Telegram không nhận tin | Chat id sai, hoặc bot chưa được thêm vào nhóm | Kiểm `TELEGRAM_CHAT_ID`; xem Log |
| `Exceeded maximum execution time` | Lượt chạy quá 6 phút | Giảm `PAGE_BATCH` / `TIME_BUDGET_SECONDS` |
| Hết hạn mức 90 phút/ngày | Bật quá nhiều nhóm trên 1 tài khoản | Chia nhóm cho tài khoản khác, xem hạn mức trong popup Hẹn giờ |
| `clasp push` báo thiếu manifest | `appsscript.json` không nằm trong `src/` | Chuyển `appsscript.json` vào `appscript/src/` |
| Số liệu không khớp | Chỉ đo **5 reel mới nhất/page** | Tăng `REEL_FETCH_LIMIT` rồi chạy lại |

**Nguyên tắc kiểm chứng**: đừng tin log "OK". Xem lại tab `Reel`/`Story`/`Log`, mở reel trên Facebook, hoặc `GET` lại bằng Graph. `200 OK` không phải bằng chứng.

---

## 9. Cấu trúc code (khi cần mở rộng)

```
appscript/src/
├── Config.gs / Settings.gs      # cấu hình mặc định + tab Config
├── SheetSchema / SheetLayout / SheetStore / SheetLog
│                                # khai báo tab · format · đọc ghi · log
├── QuotaTracker.gs              # đếm 90 phút/ngày theo tài khoản
├── HttpClient / GraphClient / CmsClient / ImageClient
│                                # tầng gọi API, không biết gì về Sheet
├── DriveStore / Notify / Ui     # Drive · Telegram · popup
├── PageService / ReelStore / StoryService / ReelLedger
│                                # nghiệp vụ dữ liệu page/reel/truyện
├── QueueService / QueueNotify   # hàng đợi + câu chữ báo cáo
├── JobMeasure / JobLink / JobPost / JobHealth / JobPageImport / JobCleanup
│                                # mỗi loại việc 1 file
├── Menu / MenuSetup / MenuJobs / DailyReport / TriggerService
│                                # menu, lệnh chạy tay, báo cáo ngày, hẹn giờ
└── PagePicker / LinkPicker / TriggerManager (.html)
```

Quy ước:

- **1 file = 1 trách nhiệm**, tên file nói rõ tầng: `*Client` (HTTP) → `*Store`/`*Service` (dữ liệu) → `Job*` (một loại việc) → `Menu*` (giao diện).
- Thêm loại việc mới = thêm **1 file `Job*.gs`** + khai báo vào `QueueService` và `MenuJobs`. Không sửa lung tung file khác.
- Không truy cập Sheet trong `Job*`/`Menu*` nếu đã có service lo; không gọi HTTP ngoài `*Client`.
- Apps Script **không có import** — mọi file chung 1 scope. Vì vậy **tên hàm phải duy nhất toàn project**, đổi tên hàm là đổi cho tất cả.
- Ngưỡng, số lượng, tên tab: đưa vào `Config.gs`/`SheetSchema.gs`, không viết số trực tiếp trong code.

---

## 10. Dữ liệu: Sheet `HOANGSHEET`

| Tab | Nội dung | Ghi chú |
|---|---|---|
| `ENV` | KEY / VALUE | bí mật |
| `Config` | KEY / VALUE / NOTE | cấu hình riêng từng người |
| `Via` | tài khoản Facebook, `TOKEN` = tên key trong ENV | |
| `Page` | page + `STORY_ID`, `PAGE_ID`, `VIA_NAME`, `STATUS` | |
| `Story` | truyện; **chỉ tool ghi cột `LINK`, các cột khác read-only** | |
| `Reel` | reel, `VIEW`, `LINKED`, `STATUS` (✅ đã gắn · 🟡 vàng chưa gắn) | khoá chống trùng là `LINK` |
| `Stats` | lịch sử đo, `REEL_ID` = id Facebook của reel | giữ 30 ngày |
| `Queue` | 1 dòng = 1 việc, **mới nhất ở trên** | giữ 3 ngày |
| `Log` | nhật ký, **mới nhất ở trên** | giữ 3 ngày |

Chi tiết cột: `docs/TOOL-DESIGN.md`. Quy tắc nghiệp vụ: `.opencode/rules/`.

---

## 11. Không được làm

- Không mở/điều khiển trình duyệt của via, không dùng profile Chrome, không automation giao diện.
- Không `POST` lại khi chưa kiểm tra (comment/truyện/reel có thể đã tạo → thành 2 bản).
- Không gắn link khi reel ≤ 5.000 view hoặc page không `ACTIVE`.
- Không commit token, không in token ra Log/Telegram.
- Không xoá dữ liệu Sheet của người khác khi chưa hỏi.

---

## 12. Đọc thêm

| Tài liệu | Nội dung |
|---|---|
| `docs/TOOL-DESIGN.md` | thiết kế tab/cột, luồng chi tiết |
| `docs/cloudflare-worker-cms-relay.js` | code Worker relay |
| `.opencode/rules/facebook-api.md` | cách lấy token, endpoint, mã lỗi Graph |
| `.opencode/rules/gan-link.md` · `thong-ke.md` · `cms-api.md` · `reup.md` | quy tắc nghiệp vụ từng phần |
| `.opencode/LESSON.md` | bài học xương máu khi chạy thật |
| `.opencode/AGENTS.md` | kiến trúc + trạng thái hiện tại |
