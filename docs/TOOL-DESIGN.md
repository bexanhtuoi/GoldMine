# Thiết kế tool MMO-v2 (Sheet + Apps Script)

> ⚠️ **Nguồn sự thật của header là `appscript/src/SheetSchema.gs` → `TAB_HEADERS`.** Tài liệu này giải thích ý nghĩa; nếu lệch, sửa code trước.
> Header hiện tại (08/12): bỏ toàn bộ cột `NOTE`, `Page.ID` chính là `page_id`, `Story.STORY_SOURCE` = link reel mẫu, `Story.STORY_SAMPLE` = caption của reel mẫu.

> Bản thiết kế để code theo. Mọi ID/token/ngưỡng phải nằm trong `Config` hoặc Script Properties — **không hard-code**.

## 0. Nguyên tắc chung

1. **1 sheet = 1 workspace của 1 CTV** (có thể 1 người giữ nhiều via).
2. Dòng **append-only** cho `Reel`/`Stats`/`Log`/`Queue`; không sửa dòng cũ.
3. **Thứ tự cột không đổi** sau khi phát hành — chỉ **thêm ở cuối** (để `migrate()` an toàn).
4. **Không công thức phức tạp** trong sheet (script tự tính), tránh vỡ khi copy.
5. Token/secret **không nằm trong sheet** — chỉ ghi *tên key* để tra Script Properties.
6. `STT` là khoá nối `Page ↔ Story`; `reel_id` là khoá chính của `Reel`.
7. Mọi job phải **idempotent**: chạy lại không tạo trùng, dựa vào `Reel`/`Queue`/`State`.

---

## 1. Cấu hình — nằm trong `config.gs`, KHÔNG có tab Config

Sửa `APP_CONFIG` trong `appscript/src/config.gs` rồi `clasp push`. Bí mật (token/key) nằm ở **Script Properties**, không nằm trong sheet.

| hằng số | mặc định | công dụng |
|---|---|---|
| `SCHEMA_VERSION` | `1` | version cấu trúc, dùng cho `migrate()` |
| `ROOT_FOLDER_ID` | `1c6xY-…` | folder cha chứa HOANGDOCS/image/video/report |
| `FB_API_VERSION` / `FB_GRAPH` / `FB_RUPLOAD` | `v27.0` / graph / rupload | host Graph |
| `TZ` | `Asia/Saigon` | log/đặt lịch |
| `DRY_RUN` | `true` | true = không ghi/đăng thật |
| `THRESHOLD_YELLOW_VIEW` | `5000` | ngưỡng "vàng" |
| `REUP_MIN_SECONDS` / `REUP_HEAD_CUT` / `REUP_TAIL_CUT` / `REUP_MAX_TOTAL_CUT` | `15 / 1 / 2 / 3.2` | luật reup |
| `REEL_DAILY_LIMIT` | `30` | trần reel/24h mỗi page |
| `IMAGE_API_BASE` / `IMAGE_MODEL` / `IMAGE_ASPECT_RATIO` / `IMAGE_RESOLUTION` | Argolink / `seedream-5.5` / `16:9` / `1k` | tạo ảnh |
| `CMS_BASE` / `CMS_EXPECT_PARTS` | `familyechoes.hadu.io.vn` / `5` | tạo truyện |
| `PAGE_BATCH` / `LINK_BATCH` | `10 / 5` | chia lô né giới hạn 6 phút |

**Bí mật → tab `ENV`** (key/value, không nằm trong code): `FB_TOKEN_<slug>` · `IMAGE_API_KEY` · `CMS_TOKEN` · `FB_APP_ID`.
Code `getToken()` đọc `ENV` trước, thiếu thì lấy Script Properties.
⚠️ Token nằm trong sheet → **không share sheet**; khi cần share thì chuyển sang Script Properties (code đã hỗ trợ, không sửa gì).

---

## 2. Tab `Via` — tài khoản giữ page

| cột | ví dụ | ai ghi | công dụng |
|---|---|---|---|
| `slug` | `duy-hoang` | người | khoá, dùng đặt tên Property |
| `name` | `Duy Hoàng` | người | tên hiển thị |
| `proxy` | `http://user:pass@host:port` | người | proxy riêng (nếu dùng) |
| `status` | `ok` / `locked` / `missing` | script | `debug_token` ghi lại |
| `expires_at` | `2027-02-06` / `never` | script | hạn token |
| `pages_count` | `46` | script | số page truy cập được |
| `last_checked` | `2026-12-08 09:12` | script | lần kiểm tra cuối |
| `note` | `bị khoá 08/12` | người | ghi chú |

---

## 3. Tab `Page` — fanpage

| cột | ví dụ | ai ghi | công dụng |
|---|---|---|---|
| `STT` | `10` | người | **khoá nối với `Story`** |
| `page_id` | `1451550118042491` | script | `asset_id` thật (15–16 số) — **không** dùng `profile.php?id=` |
| `name` | `Roy Beckett` | script | tên page |
| `via_slug` | `duy-hoang` | người | via giữ page |
| `status` | `Đang làm` / `Tạm ngưng` / `Ngưng` | người | chỉ `Đang làm` mới chạy |
| `fan_count` | `18` | script | cập nhật khi health-check |
| `note` | `sheet cũ ghi "Roy Beckett tím"` | người | ghi chú |

---

## 4. Tab `Story` — nội dung (1 page = 1 story)

| cột | ví dụ | ai ghi | công dụng |
|---|---|---|---|
| `STT` | `10` | người | khớp `Page.STT` |
| `page_id` | `1451550118042491` | script | tiện join |
| `title` | `I Fed a Homeless Boy…` | người | tiêu đề truyện (cột C cũ) |
| `doc_id` | `<drive file id>` | người | Google Doc chứa nhiều truyện (theo lô, vd `1-10`) |
| `parts` | `5` | script | số phần CMS đã tạo |
| `caption_goc` | (15k ký tự) | người | caption lấy từ reel nguồn |
| `caption_dang` | (11k ký tự) | người | caption dùng để đăng (đã lược PART 2) |
| `prompt_anh` | (2k ký tự) | người | prompt tạo ảnh bìa |
| `image_file_id` | `<drive image id>` | script | ảnh bìa đã tạo |
| `link_truyen` | `…/stories/part-1-…` | script | link truyện (part 1) |
| `comment_text` | `📖 Full story here…` | script | nội dung comment (ghép từ link) |
| `cms_story_id` | `15` | script | id series bên CMS |
| `status` | `draft`/`created`/`linked` | script | tiến độ |

---

## 5. Tab `Reel` — mỗi reel 1 dòng (dữ liệu + chống trùng)

| cột | ví dụ | ai ghi | công dụng |
|---|---|---|---|
| `ID` | `1` | script | số thứ tự **theo thứ tự hiển thị**, đánh lại 1..n mỗi lần ghi (không dùng làm khoá — khoá là `LINK`) |
| `PAGE_ID` | `10` | script | `Page.ID` của page đăng reel |
| `LINK` | `…/reel/2321363355321647` | script | link reel, chứa id Facebook — **đây mới là khoá chống trùng** |
| `VIEW` | `338` | script | `blue_reels_play_count` lần đo gần nhất |
| `LINKED` | `FALSE` | script | đã comment link truyện chưa |
| `POSTED_AT` | `2026-12-08 07:30:05` | script | giờ đăng reel (chuẩn hoá về giờ VN, cùng dạng với `LAST_STATIS_AT`) |
| `LAST_STATIS_AT` | `2026-12-09 09:00:00` | script | lần đo gần nhất |
| `STATUS` | `🟡` | công thức | `✅` nếu `LINKED`, `🟡` nếu view > 5.000 mà chưa gắn |

Thứ tự dòng: `PAGE_ID` tăng dần, trong mỗi page thì reel mới nhất lên đầu.

---

## 6. Tab `Stats` — chuỗi thời gian (tuỳ chọn nhưng nên có)

| cột | ví dụ | công dụng |
|---|---|---|
| `ID` | `715` | số thứ tự dòng |
| `PAGE_ID` | `10` | `Page.ID` |
| `REEL_ID` | `2321363355321647` | **id Facebook của reel** (không phải số thứ tự) — nhờ vậy đánh lại ID ở tab `Reel` không làm lệch Stats |
| `VIEW` | `338` | play không tính replay |
| `LIKE` | `5` | like |
| `COMMENT` | `0` | số comment |
| `SHARE` | `1` | share |
| `STATIS_AT` | `2026-12-08 09:00:00` | mốc đo |

Dùng để trả lời "reel này tăng bao nhiêu sau 24h" mà `Reel` không lưu được.

---

## 7. Tab `Queue` — hàng đợi việc (menu đẩy vào, trigger 5 phút bốc ra chạy)

Mỗi dòng = **1 đơn vị nhỏ** (1 page hoặc 1 reel), không gói nhiều page vào 1 dòng → lỗi/retry không kéo cả lô.

| cột | ví dụ | ai ghi | công dụng |
|---|---|---|---|
| `ID` | `7` | script | số thứ tự, khoá dòng |
| `JOB` | `ADD_REEL` / `STATS` / `LINK` / `REUP` / `POST` | menu | loại việc |
| `PAGE_ID` | `10` | menu | `Page.ID` (STT) |
| `REF_ID` | `2321363355321647` (reel) hoặc id file Drive (POST) | menu | đối tượng của việc |
| `STATUS` | `PENDING` → `RUNNING` → `DONE` / `ERROR` | script | trạng thái |
| `ATTEMPTS` | `1` | script | số lần lỗi |
| `REQUESTED_AT` | `2026-12-09 20:05` | menu | lúc bấm |
| `STARTED_AT` | `2026-12-09 20:10` | trigger | lúc bắt đầu chạy |
| `FINISHED_AT` | `2026-12-09 20:10` | trigger | lúc xong |
| `ERROR` | `HTTP 400 | code 190` | trigger | lý do lỗi (cắt 300 ký tự) |

Khoá chống trùng: **JOB + PAGE_ID + REF_ID** — đang PENDING/RUNNING thì không xếp lại.

Luồng: menu (Thêm Reels / Thống kê / Gắn link) chỉ **ghi việc vào Queue** rồi thoát. Trigger `runQueueTrigger` chạy **mỗi 5 phút**, mỗi lượt bốc tối đa `PAGE_BATCH` dòng và dừng khi hết `TIME_BUDGET_SECONDS` → không bao giờ chạm giới hạn 6 phút/lần chạy.

---

## 8. Tab `State` — con trỏ chạy (né giới hạn 6 phút)

| cột | ví dụ | công dụng |
|---|---|---|
| `job` | `stats` / `attach-link` / `post-queue` | tên job |
| `cursor` | `12` | STT đã xử lý tới |
| `status` | `idle` / `running` / `done` / `error` | trạng thái |
| `updated_at` | `2026-12-08 07:05` | lần cập nhật |
| `note` | `lo 1/5` | ghi chú |

---

## 9. Tab `Log` — append-only

| cột | ví dụ | công dụng |
|---|---|---|
| `at` | `2026-12-08 07:31:20` | thời điểm |
| `job` | `post-queue` | job |
| `STT` | `10` | page liên quan |
| `action` | `upload_reel` | hành động |
| `result` | `ok` / `error` | kết quả |
| `evidence` | `reel_id=2321…, length=17, desc=11342/11342` | **bằng chứng đọc lại**, không phải "log suông" |
| `version` | `v3` | version tool |

---

## 10. Chuyển dữ liệu từ sheet cũ (MMO)

| Sheet cũ | → | Ghi chú |
|---|---|---|
| `ManagerAccount` A/B/C/D/E | `Page` `STT/status/name/-/via_slug` | `D` (profile id) **bỏ**, thay bằng `page_id` lấy từ Graph |
| `FULL` B (caption gốc) | `Story.caption_goc` | |
| `FULL` C (tiêu đề) | `Story.title` | |
| `FULL` D (link doc) | `Story.doc_id` | lấy file id từ link |
| `FULL` E (caption đăng) | `Story.caption_dang` | |
| `FULL` G (prompt ảnh) | `Story.prompt_anh` | |
| `FULL` I / J | `Story.link_truyen` / `comment_text` | |
| `FULL` L / M | `Reel.link_truyen` / `Reel.linked` | |
| Ảnh `image/<STT>.jpg` | `image/cover/<STT>.jpg` | đổi tên giữ nguyên |

Giữ **STT** làm khoá để migrate 1 lần bằng script, không nhập tay.

---

## 11. Tổ chức project Apps Script

```text
appsscript.json          # scopes, timezone, runtime V8, library (nếu có)
src/
  main.gs                # onOpen -> menu, entry points, LockService, try/catch -> Log
  config.gs              # getConfig/setConfig, ensureFolders(), migrate()
  lib/                   # ⬅ phần này tách thành Library khi có CTV thứ 2
    http.gs              # fetchJson(url, opts): retry theo error.code, timeout, log
    fb.gs                # graphGet/graphPost/uploadBytes, publishReel, comment, insights
    sheet.gs             # readRows, appendRows, updateCell, ensureTab/ensureColumn
    drive.gs             # ensureFolder, saveBlob, moveFile, listFolder
    image.gs             # generate() -> blob -> Drive
    cms.gs               # createStory(doc) -> {seriesId, parts}, checkStory()
    ledger.gs            # reelExists(), countReels24h(), markPosted()
  jobs/
    stats.gs             # đo reel theo lô -> Reel + Stats
    attach-link.gs       # vàng -> ảnh -> CMS -> Story.link -> comment -> Reel.linked
    prep-queue.gs        # tạo queue từ người dùng (dialog)
    post-queue.gs        # READY -> upload reel -> POSTED
    health.gs            # doctor: token, quyền, folder, quota
  ui/
    dialog-reup.html     # chọn page + video + caption
```

### Quy ước code

- Hàm job có chữ ký thống nhất: `runJob(name, ctx)` với `ctx = { config, dryRun, cursor, limit }`.
- Job trả `{ done: boolean, cursor, processed, errors }`; `main.gs` ghi `State` + `Log` rồi quyết định hẹn lần sau.
- **Không throw ra ngoài**: bắt lỗi từng page, ghi `Log` với `result=error` + mã lỗi Graph, đi tiếp.
- Mọi hàm ghi đều nhận `dryRun` và trả về "sẽ làm gì" nếu `dryRun=true`.
- Không truy cập `SpreadsheetApp.getActive()` rải rác — chỉ trong `sheet.gs`.
- `lib/` không import `jobs/`, `jobs/` không import nhau.

### Đường lên Library (khi có CTV thứ 2)

- `lib/` đóng thành Library, version theo `SCHEMA_VERSION`.
- `jobs/` + `main.gs` + `ui/` giữ trong project của từng CTV (wrapper).
- Chỉ cần giữ API của `lib` ổn định: `fb.*`, `sheet.*`, `drive.*`, `image.*`, `cms.*`, `ledger.*`.

---

## 12. Vòng đời một lượt chạy

```text
06:50 trigger  runHealthTrigger   kiểm token/quyền/folder → Log + Telegram

mỗi 2 giờ (phút :05)  enqueueStatsBatch  CHỈ khi ENABLE_ENQUEUE_TRIGGERS=true
mỗi 2 giờ (phút :35)  enqueueLinkBatch   CHỈ khi ENABLE_ENQUEUE_TRIGGERS=true

mỗi 5 phút    runQueueTrigger
  ├─ queue rỗng  → thoát ngay (tiết kiệm hạn mức 90 phút/ngày)
  ├─ ADD_REEL/STATS → nhóm 10 page: 1 batch list reel + 1 batch insights → Reel + Stats
  ├─ LINK           → comment link truyện → GET đọc lại → Reel.LINKED=TRUE
  └─ POST           → upload reel từ Drive → chờ publish → Reel

21:00 (máy anh)  reup-prepare.js  cắt ffmpeg → thêm Queue POST (REF_ID=file id)
```

Menu **Thêm Reels / Thống kê / Gắn link** không chạy trực tiếp nữa — chỉ ghi việc vào `Queue`, trigger bốc ra chạy.

Mỗi bước đều: **làm → GET kiểm chứng → ghi Log có evidence**.

---

## 13. Menu Job (tối giản)

| Lệnh | Việc |
|---|---|
| **Khởi tạo Sheet** | Chỉ hiện khi **chưa đủ 9 tab**: tạo tab + thư mục Drive + ENV mẫu + format chuẩn |
| Thêm Page / Thêm Reels / Thống kê / Gắn link | Ghi việc vào Queue (không gọi Facebook ngay) |
| Chạy Queue | Chạy hàng đợi ngay, không chờ trigger |
| Reup / Đăng bài | Chưa nối worker cắt video — chỉ báo trạng thái |
| **Kiểm tra** | Gọi /me/accounts cho từng via: token còn sống không, bao nhiêu page; đồng bộ PAGE_ID/FOLLOW/BUSINESS_NAME vào tab Page; via lỗi -> STOPPED |
| **Bật hẹn giờ / Tắt hẹn giờ** | Một mục, nhãn đổi theo trạng thái trigger thật |
| **Cập nhật** | Chỉ hiện khi đã đủ 9 tab: thêm tab thiếu · map lại cột theo **tên cột** · format lại toàn bộ |

Cập nhật là đường duy nhất cần dùng khi thêm/sửa/xoá cột hoặc thêm tab: dữ liệu cũ được giữ theo tên cột (kể cả công thức), cột mới để trống, cột bị bỏ thì không ghi lại.

---

## 14. Dọn dữ liệu tự động (03:00 hằng ngày)

| Tab | Giữ | Ghi chú |
|---|---|---|
| Log | 3 ngày | xoá dòng cũ hơn 3 ngày |
| Queue | 3 ngày | luôn giữ PENDING/RUNNING, còn lại xoá theo FINISHED_AT |
| Stats | 30 ngày | xoá theo STATIS_AT |

Trigger unCleanupTrigger chạy 03:00; dọn bằng cách lọc rồi ghi lại 1 lần (1 lần đọc + 1 lần ghi).
