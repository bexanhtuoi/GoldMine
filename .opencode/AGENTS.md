# AGENTS.md — MMO-v2 (v3: UI + Apps Script, KHÔNG gọi Facebook API)

## 1. Mô tả dự án và vai trò Agent

**MMO-v2 v3b (15/12/2026)**: sau khi Facebook hạn chế Business/app vì automation API, tool **bỏ toàn bộ Graph API**. Từ nay:
- **Apps Script (trigger 5 phút)** chỉ làm việc **không cần Facebook**: tạo ảnh bìa (ArgoLink) + tạo truyện 5 phần (CMS qua relay) → ghi `Story!LINK` → Telegram. Queue **chỉ còn 1 loại việc `STORY`** (đã bỏ `LINK`/`MEASURE`).
- **Agent (Hương) làm Facebook bằng UI** (trình duyệt thật, **MateLogin**): đo view reel (page công khai — mở profile nào cũng được) ghi `Stats`; comment link dưới tên page → `Reel.LINKED = TRUE`; đăng reel… Các việc này **không có job trong Queue** — agent tự đọc Sheet (Page/Story/Reel/Stats) rồi làm.
- Sheet giữ: `ENV` (bí mật), `Config` (cấu hình), `Page`, `Story`, `Reel`, `Stats`, `Queue` (**đã bỏ `Via`, `Log`**); các cột dư (`FOLLOW`, `POSTED_AT`, `VIDEO_PROMPT_*`, `STORY_VERIFIED`, `LIKE/COMMENT/SHARE` ở Stats…) đã bỏ.

**Vai trò Agent**: bảo trì Apps Script + dashboard, và **vận hành UI** (xem skills `gan-link-ui`, `thong-ke-ui`, `tao-truyen`). Luôn **kiểm chứng bằng dữ liệu đọc lại** (sheet / trang công khai / GET Graph chỉ để đọc lại comment nếu còn token). Không suy đoán, không báo "xong" khi chưa thấy bằng chứng.

**Ngôn ngữ**: tiếng Việt, xưng "em", gọi người dùng "anh".

---

## 2. Kiến trúc

```
MMO-v2/
├── .opencode/                 # AGENTS, EXPLORE, PLAN, TODO, LESSON, rules/, skills/
├── appscript/
│   ├── .clasp.json            # scriptId + rootDir=src + filePushOrder
│   └── src/
│       ├── Config.gs            # APP_CONFIG mặc định + getConfig (merge tab Config) + getToken (ENV → Script Properties)
│       ├── Settings.gs          # tab Config: đọc/ghi/seed cấu hình
│       ├── SheetSchema.gs       # khai báo 7 tab (ENV, Config, Page, Story, Reel, Stats, Queue) — v3b: cột gọn, Queue chỉ STORY
│       ├── SheetStore.gs        # readObjects · writeBlock · updateCell · nextId · timeText…
│       ├── SheetLayout.gs       # tạo tab, header, format, validation, banding
│       ├── QuotaTracker.gs      # đếm runtime theo tài khoản (90 phút/ngày)
│       ├── HttpClient.gs        # fetchJson · urlFetchText (retry/backoff)
│       ├── DriveStore.gs        # folder gốc + image/video/report
│       ├── Notify.gs            # Telegram (token trong ENV) + telegramLong + notifyReport + numText
│       ├── Ui.gs                # popup kết quả + escapeHtml
│       ├── ImageClient.gs       # ArgoLink → Drive image/<StoryID>.jpg
│       ├── CmsClient.gs         # CMS OnePublish qua relay: fetchDoc → buildStoryFromDoc → ensureStoryReady
│       ├── StoryService.gs      # storyById · commentTextFor
│       ├── QueueService.gs      # hàng đợi: enqueueJob · saveQueueRows (tìm dòng theo ID) · jobProcessQueue chỉ chạy STORY
│       ├── JobStory.gs          # JOB=STORY: ảnh + truyện CMS + ghi Story!LINK + Telegram (không xếp LINK nữa)
│       ├── JobCleanup.gs        # dọn Queue 3 ngày · Stats 30 ngày
│       ├── Setup.gs             # seed tab + key ENV + seed Config
│       ├── MenuSetup.gs         # Khởi tạo / Cập nhật Sheet
│       ├── MenuJobs.gs          # menu: xếp STORY · chạy Queue · trigger-safe runQueueTrigger/runCleanupTrigger
│       ├── DailyReport.gs       # báo cáo 07:00 + link Dashboard cuối tin
│       ├── TriggerService.gs    # 3 nhóm hẹn giờ: queue 5' · cleanup 03:00 · report 07:00
│       ├── Menu.gs              # onOpen + menu Job + lock
│       ├── Dashboard.gs         # web app đọc 5 tab: doGet (?api=json | ?api=debug) + dashboardData
│       ├── DashboardPage.html / DashboardCss.html / DashboardJs.html
│       └── TriggerManager.html  # popup hẹn giờ (đọc triggerStatus())
├── docs/dashboard.html        # bản tĩnh dashboard cho GitHub Pages (fetch JSON từ web app)
├── docs/cloudflare-worker-cms-relay.js
├── scripts/reup.js            # reup local (Node + ffmpeg) — chưa nối UI
├── tempt/                     # script nháp/kiểm chứng (gitignore) — xong thì xoá
└── data/                      # gcp-sa.json, env-backup-*.json (gitignore)
```

Nguyên tắc tổ chức: `*Client` (HTTP) → `*Store`/`*Service` → `QueueService`/`Job*` → `Menu`/trigger. Không viết code gọi `graph.facebook.com` nữa (trừ verify comment nếu cần — chỉ đọc).

---

## 2b. Sheet `HOANGSHEET`

ID: `1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U`

| Tab | Cột | Ghi chú |
|---|---|---|
| `ENV` | KEY · VALUE | **Bí mật**: `IMAGE_API_KEY`, `CMS_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (đã bỏ token FB) |
| `Config` | KEY · VALUE · NOTE | Cấu hình: `THRESHOLD_YELLOW_VIEW`, `IMAGE_*`, `CMS_*`, `STORY_BATCH_PER_RUN`, `TIME_BUDGET_SECONDS`, `DASHBOARD_URL`, `TELEGRAM_ENABLED`… |
| `Page` | ID · STORY_ID · NAME · PAGE_ID · LINK · STATUS · VIA_NAME | Via chỉ còn tên (cột G) — không còn tab Via |
| `Story` | ID · STORY_SOURCE · STORY_SAMPLE · FULL_STORY_LINK · CAPTION_FACEBOOK · IMAGE_PROMPT · **LINK** · COMMENT | tool **chỉ ghi cột `LINK` (G)**; `COMMENT` (H) = công thức ghép từ G |
| `Reel` | ID · PAGE_ID · LINK · **VIEW (công thức từ Stats)** · LINKED (checkbox) · **LAST_STATIS_AT (công thức)** · STATUS (công thức) | VIEW = view mới nhất của reel trong `Stats`; LAST_STATIS_AT = mốc đo mới nhất |
| `Stats` | ID · PAGE_ID · REEL_ID · VIEW · STATIS_AT | `REEL_ID` = id reel Facebook (TEXT); agent ghi mỗi lần đo |
| `Queue` | ID · JOB · REF_ID · STATUS · ATTEMPTS · REQUESTED_AT · STARTED_AT · FINISHED_AT · ERROR | chỉ JOB=**STORY** (REF_ID = Story ID) — trigger xử lý |

Công thức trong `Reel` (đã cài sẵn):
- `D2` (VIEW): `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$10000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$D$2:$D$10000));"")`
- `F2` (LAST_STATIS_AT): `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$10000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$E$2:$E$10000));"")` (Stats `STATIS_AT` = cột E)
- `G2` (STATUS): `=IF($E2=TRUE;"✅";IF(N($D2)>5000;"🟡";""))`
- Thêm reel mới: chèn dòng và kéo 3 công thức xuống (hoặc chạy `tempt/v3-set-reel-formulas.js`).

---

## 2c. Luồng chạy v3

```
1) Tạo truyện:  Queue (JOB=STORY, REF_ID=StoryID)   ← menu "Tạo truyện cho Story thiếu link" hoặc agent thêm
      ↓ trigger 5 phút (runQueueTrigger, chỉ khi còn STORY PENDING)
   ảnh bìa (ArgoLink ~45s) → truyện 5 phần CMS (verify parts=5, published) → Story!LINK → Telegram
2) Gắn link (UI, không cần job): agent đọc Page (ACTIVE) + Story.LINK đã có + Reel 🟡 chưa LINKED
      → mở đúng profile via giữ page → comment text Story.COMMENT (H) dưới tên page
      → đọc lại kiểm chứng → Reel.LINKED=TRUE
3) Thống kê (UI, không cần job): agent mở link page công khai (profile nào cũng được) → 5 reel mới nhất
      → ghi Stats (ID, PAGE_ID, REEL_ID, VIEW, STATIS_AT) → Reel tự cập nhật VIEW/LAST_STATIS_AT/STATUS
```

Trigger mỗi lượt: tối đa `STORY_BATCH_PER_RUN` (2) truyện, dừng ở `TIME_BUDGET_SECONDS` (240s); lỗi thì tăng ATTEMPTS, ≥3 → ERROR + Telegram.

**Hẹn giờ (3 nhóm)**: `queue` 5 phút · `report` 07:00 · `cleanup` 03:00. Cài/gỡ ở menu Job → Hẹn giờ (hoặc `reinstallTriggersSilent()`).

---

## 3. Constraint bất biến

1. **Không gọi Facebook Graph API** để đăng/comment/đo (hướng cũ đã bị hạn chế Business). Mọi thao tác Facebook = **UI** bằng trình duyệt thật. (GET đọc lại comment chỉ để kiểm chứng, không dùng để ghi.)
2. **Không tin script, không tin `200`**: bằng chứng là đọc lại sheet / trang công khai / comment thật.
3. **Không retry mù**: comment 1 lần, đọc lại; không comment 2 lần cho cùng reel (`Reel.LINKED=TRUE`).
4. **1 page = 1 story**; ngưỡng vàng **> 5.000 view**; chỉ gắn link khi reel 🟡/đã đủ và page `ACTIVE`.
5. **Story chỉ ghi cột `G`** (LINK); các cột khác read-only.
6. **Không tự ý**: không đăng bài, không đổi via, không xoá dữ liệu, không tự mở phiên via/2FA khi chưa được phép.
7. **Bảo mật**: token ở tab `ENV` (hoặc Script Properties); **không in token** ra log/báo cáo; không đưa vào URL public.
8. **Số liệu lệch → mặc định anh đúng**: dump dữ liệu thô, tìm lỗi code trước.
9. **Không dùng dấu `'` ở đầu ô** khi ghi sheet (writeBlock/updateCell tự strip).

---

## 4. Công cụ và lệnh

| Việc | Lệnh / cách |
|---|---|
| Push code Apps Script | `cd appscript && clasp push -f` (42→29 file; scriptId trong `.clasp.json`) |
| Cập nhật deployment web app | `node tempt/update-dashboard-deploy.js` (tạo version mới + PUT deployment, giữ URL) |
| Build lại dashboard tĩnh | `node tempt/build-static-dashboard.js` → `docs/dashboard.html` |
| Đọc/ghi Sheet để kiểm chứng | Node + service account `data/gcp-sa.json` (script trong `tempt/`) |
| Tạo ảnh bìa | ArgoLink (config IMAGE_*) — chỉ gọi từ Apps Script |
| Tạo truyện | CMS OnePublish qua relay Worker |
| Thông báo | Telegram bot (token trong ENV) |
| UI Facebook | **MateLogin** (project MCP `matelogin-mcp`: `list_profiles` → `launch_profile` → `wsUrl`/`cdp_port`; hoặc Local API `http://127.0.0.1:51888` — token trong `~/.matelogin/local-api.json`, **không in ra log**) + `chrome-devtools` MCP (hoặc CDP thuần, xem `.opencode/rules/ui-trinh-duyet.md`) |

### 4b. Repo Git và quy trình

- Repo: `https://github.com/bexanhtuoi/GoldMine.git`, nhánh `master`. **Không commit**: `.clasp.json`, `.clasprc.json`, `data/`, `tempt/`, token.
- Quy trình: sửa máy → `clasp push -f` → kiểm chứng → `git commit` → `git push`.
- Không sửa trên Apps Script web editor.
- Hướng dẫn: `README.md` (gốc) + `appscript/README.md`.

**Giới hạn đã biết**
- UI automation chỉ chạy khi có phiên trình duyệt (MateLogin mở, profile via). Không treo bot 24/7 khi chưa được phép.
- Apps Script: 6 phút/lần chạy, 90 phút/ngày/tài khoản → trigger chỉ chạy khi còn việc STORY.
- Google bug: mở link web app `/exec` bằng tài khoản Google có thể ra trang Drive "unable to open the file" → dashboard gửi kèm báo cáo là **bản tĩnh GitHub Pages** (`docs/dashboard.html`), dữ liệu fetch JSON (`?api=json`, CORS `*`) từ web app.
