# AGENTS.md — MMO-v2 (v3d: UI + Apps Script, KHÔNG gọi Facebook API)

## 1. Mô tả dự án và vai trò Agent

**MMO-v2 v3c (15/12/2026)**: sau khi Facebook hạn chế Business/app vì automation API, tool **bỏ toàn bộ Graph API**. Từ nay:
- **Apps Script (trigger 5 phút)** làm việc **không cần Facebook**: tạo ảnh bìa (ArgoLink) + tạo truyện 5 phần (CMS qua relay) → ghi `Story.LINK` (cột K) → Telegram. Trigger cũng **quét `Reel` vàng** (view > ngưỡng, chưa LINKED): Story chưa có LINK → xếp job `STORY`; Story đã có LINK → xếp job **`LINK`** PENDING (REF_ID = Reel.ID) chờ agent. Khi job `LINK` được đánh `DONE` → trigger gửi Telegram "✅ Đã gắn link".
- **Job `POST` (16/12/2026)** — đăng **video mới** lên page mới bằng UI (khác `REUP`): `REF_ID = Page.ID`; agent đăng xong → `Queue` `DONE` + `FINISHED_AT` + `NOTE` JSON `{stt, link, note}` → trigger 5 phút gửi Telegram `📝 Đã đăng bài xong N page` (giống REUP).
- **Agent (Hương) làm Facebook bằng UI** (trình duyệt thật, **MateLogin** / Chrome CDP): thống kê view ⭐ (batch + subagent), gắn link reel theo job `LINK` PENDING (comment dưới tên page → `Reel.LINKED=TRUE` + Queue DONE), reup video, đăng bài mới (job `POST`) → ghi lại Sheet bằng MCP `sheets`.
- **Phân công (anh chốt 15/12/2026)**: **anh** chỉ thêm/sửa `Page` + `VIA_NAME` (và Story mới khi có); **em** lo thống kê (Stats/Reel), gắn link (`Reel.LINKED`), reup, đăng bài mới (`POST`).
- **REUP HẰNG NGÀY**: mỗi page `ACTIVE` **1 video/ngày, tối đa 1 lần/ngày** (anh chốt 15/12/2026; hôm 15/12 đã chạy 19/20 page, page 18 Osuna Gregg không có video). Trigger tự xếp job `REUP` cho page chưa reup hôm nay; `run-reup-batch.js` bỏ qua page đã có `done-<Page.ID>.json` hôm nay (trừ `--force`). ✅ **16/12/2026: page hôm nay đã đăng bài mới (`POST` DONE hôm nay) thì KHÔNG reup nữa** — `dailyReupMissingPages` coi `POST DONE` hôm nay là đã phủ; `run-reup-batch.js` bỏ qua page có `post-done-<id>.json` hôm nay (trừ `--force`).
- **LUÔN SPAWN SUBAGENT**: mọi việc UI/lô (thống kê, gắn link, reup, săn story, đăng bài mới…) **luôn giao cho subagent** (agent `thong-ke`/`gan-link`/`reup`/`tim-story`/`post-new`), không tự chạy tay cả lô — ⚠️ **tối đa 5 subagent mỗi lượt** (anh chốt 16/12/2026; nhiều page thì tăng page/lô, vd 48 page → 5 subagent × ~10 page). **Subagent vừa làm vừa giám sát & kiểm chứng** từng mốc; **main agent kiểm chứng thêm 1 lần nữa** sau khi subagent xong (đọc lại Sheet / UI độc lập) rồi mới chốt báo cáo.
- Sheet giữ: `ENV` (bí mật), `Config` (cấu hình), `Page`, `Story`, `Reel`, `Stats`, `Queue` (**đã bỏ `Via`, `Log`**). `Story` giữ **đủ 12 cột** (thêm `DOC_CHECK` sau `FULL_STORY_LINK`); các tab khác gọn cột (xem 2b).

**Vai trò Agent**: bảo trì Apps Script + dashboard, và **vận hành UI** (skills `gan-link-ui`, `thong-ke-ui`, `reup-video`, `dang-bai-moi`; subagent: `thong-ke`, `gan-link`, `reup`, `tim-story`, `post-new` trong `.opencode/agents/`). Luôn **kiểm chứng bằng dữ liệu đọc lại** (sheet / trang công khai / comment thật). Không suy đoán, không báo "xong" khi chưa thấy bằng chứng.
(Tạo truyện là auto bằng trigger STORY — xếp Queue bằng MCP sheets theo `rules/sheet-mcp.md`, không có skill riêng.)

**Ngôn ngữ**: tiếng Việt, xưng "em", gọi người dùng "anh".

---

## 2. Kiến trúc

```
MMO-v2/
├── .opencode/                 # AGENTS, LESSON, EXPLORE, PLAN, TODO, rules/, skills/, agents/
├── appscript/
│   ├── .clasp.json            # scriptId + rootDir=src + filePushOrder
│   └── src/                   # 24 .gs + 4 .html + appsscript.json = 29 file
│       ├── Config.gs            # APP_CONFIG mặc định + getConfig (merge tab Config) + getToken (ENV → Script Properties)
│       ├── Settings.gs          # tab Config: đọc/ghi/seed cấu hình
│       ├── SheetSchema.gs       # khai báo 7 tab (v3f: Story đủ 12 cột, tab khác gọn, Queue chỉ STORY)
│       ├── SheetStore.gs        # readObjects · writeBlock · updateCell · nextId · timeText…
│       ├── SheetLayout.gs       # tạo tab, header, format, validation, banding (resetLayoutAll/ensureAllTabs)
│       ├── QuotaTracker.gs      # đếm runtime theo tài khoản (90 phút/ngày)
│       ├── HttpClient.gs        # fetchJson · urlFetchText (retry/backoff)
│       ├── DriveStore.gs        # folder gốc + image/video/report
│       ├── Notify.gs            # Telegram (token trong ENV) + telegramLong + notifyReport + numText
│       ├── Ui.gs                # popup kết quả + escapeHtml
│       ├── ImageClient.gs       # ArgoLink → Drive image/<StoryID>.jpg
│       ├── CmsClient.gs         # CMS OnePublish qua relay: fetchDoc → buildStoryFromDoc → ensureStoryReady
│       ├── StoryService.gs      # storyById · commentTextFor
│       ├── QueueService.gs      # hàng đợi: enqueueJob · saveQueueRows (tìm dòng theo ID) · jobProcessQueue chỉ chạy STORY
│       ├── JobStory.gs          # JOB=STORY: ảnh + truyện CMS + ghi Story!LINK + Telegram
│       ├── JobCleanup.gs        # dọn Queue 3 ngày · Stats 5 ngày (CLEANUP_KEEP_DAYS_* trong Config)
│       ├── DocCheck.gs          # kiểm tra FULL_STORY_LINK: đủ 5 chương + số từ mỗi chương → Story.DOC_CHECK (F); trigger 1 giờ
│       ├── Setup.gs             # seed tab + key ENV + seed Config
│       ├── MenuSetup.gs         # Khởi tạo / Cập nhật Sheet
│       ├── MenuJobs.gs          # menu: xếp STORY · chạy Queue · trigger-safe runQueueTrigger/runCleanupTrigger
│       ├── DailyReport.gs       # báo cáo 07:00 + link Dashboard cuối tin
│       ├── TriggerService.gs    # 4 nhóm hẹn giờ: queue 5' · doccheck 1h · cleanup 03:00 · report 07:00
│       ├── Menu.gs              # onOpen + menu Job + lock
│       ├── Dashboard.gs         # web app đọc 5 tab: doGet (?api=json | ?api=debug) + dashboardData
│       ├── DashboardPage.html / DashboardCss.html / DashboardJs.html
│       └── TriggerManager.html  # popup hẹn giờ (đọc triggerStatus())
├── docs/dashboard.html        # bản tĩnh dashboard cho GitHub Pages (fetch JSON từ web app)
├── docs/cloudflare-worker-cms-relay.js
├── scripts/reup.js            # v2 (ffmpeg + Graph API) — KHÔNG dùng nữa (reup giờ làm bằng UI)
├── tempt/                     # script nháp/kiểm chứng (gitignore) — xong thì xoá
└── data/                      # gcp-sa.json, env-backup-*.json (gitignore)
```

Nguyên tắc tổ chức: `*Client` (HTTP) → `*Store`/`*Service` → `QueueService`/`Job*` → `Menu`/trigger. Không viết code gọi `graph.facebook.com` nữa.

---

## 2b. Sheet `HOANGSHEET`

ID: `1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U`

| Tab | Cột | Ghi chú |
|---|---|---|
| `ENV` | KEY · VALUE | **Bí mật**: `IMAGE_API_KEY`, `CMS_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |
| `Config` | KEY · VALUE · NOTE | `THRESHOLD_YELLOW_VIEW`, `IMAGE_*`, `CMS_*`, `STORY_BATCH_PER_RUN`, `TIME_BUDGET_SECONDS`, `DASHBOARD_URL`, `TELEGRAM_ENABLED`… |
| `Page` | ID · STORY_ID · NAME · PAGE_ID · LINK · STATUS · **VIA_NAME (G)** | anh nhập tay (kể cả `VIA_NAME`); em chỉ đọc |
| `Story` | ID · STORY_SOURCE · STORY_SAMPLE · **STORY_VERIFIED (D)** · FULL_STORY_LINK (E) · **DOC_CHECK (F)** · CAPTION_FACEBOOK (G) · VIDEO_PROMPT_20S (H) · VIDEO_PROMPT_30S (I) · IMAGE_PROMPT (J) · **LINK (K)** · **COMMENT (L)** | **đủ 12 cột**; tool chỉ ghi `K LINK`, trigger 1 giờ ghi `F DOC_CHECK` (kiểm tra doc đủ 5 chương + số từ mỗi chương; ✅/⚠/❌); `L COMMENT` là công thức từng dòng (`=…&K{r}&…`) |
| `Reel` | ID · PAGE_ID · LINK · **VIEW (D, công thức)** · LINKED (E, checkbox) · **LAST_STATIS_AT (F, công thức)** · **STATUS (G, công thức)** | VIEW = view mới nhất trong `Stats`; STATUS: `✅` nếu LINKED, `🟡` nếu > 5.000 |
| `Stats` | ID · PAGE_ID · REEL_ID · VIEW · STATIS_AT | `REEL_ID` = id reel FB (TEXT); agent ghi mỗi lần đo |
| `Queue` | ID · JOB · REF_ID · STATUS · ATTEMPTS · REQUESTED_AT · STARTED_AT · FINISHED_AT · ERROR | **JOB**: `STORY` (REF_ID = Story ID; trigger tạo ảnh+truyện) · `LINK` (REF_ID = Reel.ID; trigger xếp khi reel vàng; agent gắn link → `DONE` → trigger báo Telegram) · `REUP` (REF_ID = Page.ID; agent reup UI → `DONE` → trigger báo Telegram) · **`POST`** (REF_ID = Page.ID; agent đăng video mới UI → `DONE` + `NOTE {stt, link, note}` → trigger báo Telegram `📝 Đã đăng bài xong`) · `CLEAN` / `REPORT` (trigger chạy dọn dữ liệu / báo cáo 07:00 khi PENDING — cũng có trigger riêng 03:00/07:00) · ID lớn (mới nhất) luôn ở trên |

Công thức trong `Reel` (đã cài sẵn, `tempt/v3-set-reel-formulas.js` đặt lại — 18/12 nâng range lên 100.000 dòng):
- `D2` (VIEW): `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$100000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$D$2:$D$100000));"")`
- `F2` (LAST_STATIS_AT): tương tự nhưng `Stats!$E$2:$E$100000` (`STATIS_AT` = cột E)
- `G2` (STATUS): `=IF($E2=TRUE;"✅";IF(N($D2)>5000;"🟡";""))`

**Format**: chuẩn nằm ở `SheetSchema.gs` + `SheetLayout.gs` (header, width, banding, validation, CF, số). Đã áp lại toàn bộ ngày 15/12 (`resetLayoutAll()`); muốn sửa format = sửa `SheetSchema` + bump `LAYOUT_VERSION` → push → chạy `resetLayoutAll()` (không dùng MCP sheets sửa format).

---

## 2c. Luồng chạy v3c

```
1) Tạo truyện (AUTO): Queue (JOB=STORY, REF_ID=StoryID)  ← menu "Tạo truyện cho Story thiếu link" / trigger tự xếp khi reel vàng thiếu link
      ↓ trigger 5 phút (runQueueTrigger)
   ảnh bìa (ArgoLink ~45s) → truyện 5 phần CMS (verify parts=5, published) → Story.LINK (J) → Telegram
2) Thống kê (UI, batch): em chia lô page ACTIVE → spawn subagent `thong-ke` (browser/cổng riêng)
      → đọc reel + view → main ghi Reel (reel mới + công thức) + Stats → Reel tự cập nhật VIEW/STATUS
3) Trigger quét Reel vàng (view > ngưỡng, chưa LINKED) một cách tự động:
      Story chưa có LINK → xếp job STORY ; Story đã có LINK → xếp job LINK PENDING (REF_ID = Reel.ID)
4) Gắn link (UI): thấy Queue có LINK PENDING → mở đúng profile via → chuyển page → mở reel
      → comment Story.COMMENT (K) → đọc lại kiểm chứng → Reel.LINKED = TRUE + Queue LINK DONE (FINISHED_AT)
      → trigger báo Telegram "✅ Đã gắn link …"
5) Reup (UI): skill reup-video + subagent theo lô, đúng via, đăng 1 lần, kiểm chứng đọc lại
6) Đăng bài mới (16/12/2026): Job `POST` (REF_ID = Page.ID) → skill `dang-bai-moi` + subagent `post-new`:
      Page mới 21–49 (PAUSED tạm, `STORY_ID` 21–49) ↔ Story 21–49 (từ StoryNew STT 496–524) ↔ video `C:\Users\PC\Downloads\story-video-2\<STT>.mp4`
      → đăng UI đúng via (Võ Thanh Yến/Chiêm Quốc Trường/Huy Hoàng), caption Story.CAPTION_FACEBOOK, 1 lần → kiểm chứng
      → Queue POST `DONE` + `FINISHED_AT` + `NOTE {stt, link, note}` → trigger báo Telegram `📝 Đã đăng bài xong N page`
      (chi tiết UI + script: `rules/dang-bai-moi.md` mục 3b · `scripts/via-post-new.js` · `scripts/make-post-captions.js` · verify `scripts/via-verify.js`; đã chạy thật page 21 16/12 13:51 — page 50 Lucila Cordelia chưa có story)
```

Trigger mỗi lượt: tối đa `STORY_BATCH_PER_RUN` (2) truyện, dừng ở `TIME_BUDGET_SECONDS` (240s); lỗi thì tăng ATTEMPTS, ≥3 → ERROR + Telegram.
**Hẹn giờ (4 nhóm)**: `queue` 5 phút · `doccheck` 1 giờ · `report` 07:00 · `cleanup` 03:00.
**Kiểm tra doc (doccheck)**: cột `Story.DOC_CHECK (F)` trống (hoặc ❌ lỗi tạm) + có `FULL_STORY_LINK` → fetch Google Doc, tách chương bằng đúng logic `CmsClient.buildStoryFromDoc`, ghi `✅ 5/5 chương · C1 2.023 từ · … · tổng 17.231 từ` / `⚠ 3/5 chương · …` / `❌ Lỗi: …` (tối đa 40 doc hoặc 240s mỗi lượt; còn dòng trống thì giờ sau làm tiếp). Menu Job → **Kiểm tra doc Story** để kiểm lại toàn bộ.

Via hiện có (`Page.VIA_NAME`): **`Huy Hoàng`** (page 1–10, 41–50) · **`Hoàn Vi Đái`** (11–20) · **`Võ Thanh Yến`** (21–30) · **`Chiêm Quốc Trường`** (31–40). Profile: Huy Hoàng = Chrome **"Work"** (MMO `data/chrome-auto`, cổng **9333** — dùng cho **thống kê** + page 1–10/41–50) · Hoàn Vi Đái = MateLogin `1. Hoàn Vi Đái` (clone, chỉ gắn link) · clone khác: `2. Võ Thanh Yến`, `3. Chiêm Quốc Trường`, `4. Jonathan Rivera`. ⚠️ Không tự navigate/test trên profile via — die via 15/12/2026. **Page 21–50 (thêm 16/12 từ `Page CTV/s_a.boutique1` STT 121–150) đang `PAUSED` tạm** — chờ đăng bài mới xong mới `ACTIVE` (anh chốt); `STORY_ID` 21–49, page 50 (`Lucila Cordelia`) trống.

---

## 3. Constraint bất biến

1. **Không gọi Facebook Graph API** để đăng/comment/đo/reup. Mọi thao tác Facebook = **UI** bằng trình duyệt thật. (GET đọc lại chỉ để kiểm chứng, không dùng để ghi.)
2. **Không tin script, không tin `200`**: bằng chứng là đọc lại sheet / trang công khai / comment thật.
3. **Không retry mù**: comment 1 lần, đọc lại; không comment 2 lần cho cùng reel (`Reel.LINKED=TRUE`); không đăng reel 2 lần.
4. **1 page = 1 story**; ngưỡng vàng **> 5.000 view**; chỉ gắn link khi reel 🟡/đã đủ và page `ACTIVE`.
5. **Story chỉ ghi cột `J`** (LINK); các cột khác read-only.
6. **Không tự ý**: không đổi via, không xoá dữ liệu, không tự mở phiên via/2FA khi chưa được phép.
7. **Bảo mật**: token ở `ENV`/`Script Properties`/`~/.matelogin/local-api.json`; **không in token**; `notes`/`proxy` của MateLogin profile có thể chứa mật khẩu/2FA → **không in ra log/chat**.
8. **Số liệu lệch → mặc định anh đúng**: dump dữ liệu thô, tìm lỗi code trước.
9. **Không dùng dấu `'` ở đầu ô** khi ghi sheet; id dài (`PAGE_ID`, `REEL_ID`, `REF_ID`) ghi dạng chuỗi text.
10. **Ghi Sheet bằng MCP `sheets`** theo `.opencode/rules/sheet-mcp.md`; subagent đọc & trả JSON, **main agent ghi** (tránh đua ID).

---

## 4. Công cụ và lệnh

| Việc | Lệnh / cách |
|---|---|
| Đọc/ghi Sheet | **MCP `sheets`** (project scope, key `data/gcp-sa.json`) — xem `rules/sheet-mcp.md`; hoặc Node + SA (`tempt/v3-*.js`) |
| Push code Apps Script | `cd appscript && clasp push -f` (28 file; scriptId trong `.clasp.json`) |
| Cập nhật deployment web app | `node tempt/update-dashboard-deploy.js` (tạo version mới + PUT deployment, giữ URL) |
| Build lại dashboard tĩnh | `node tempt/build-static-dashboard.js` → `docs/dashboard.html` |
| Format lại toàn bộ Sheet | tạm thêm action gọi `resetLayoutAll()` trong `Dashboard.gs` (đã làm 15/12, đã gỡ) hoặc menu Job → Cập nhật |
| Tạo ảnh bìa | ArgoLink (config IMAGE_*) — chỉ gọi từ Apps Script |
| Tạo truyện | CMS OnePublish qua relay Worker (trigger STORY) |
| Thông báo | Telegram bot (token trong ENV) |
| UI Facebook | **via Huy Hoàng**: Chrome profile `Work` MMO `data/chrome-auto`, CDP **9333** (anh mở/đăng nhập) — dùng cho thống kê + page 1–10 · **via clone**: `matelogin-mcp` (project MCP: `list_profiles`, `launch_profile`, `navigate`, `snapshot`, `click_element`, `type_text`, `get_page_text`, `screenshot`…) hoặc Local API `http://127.0.0.1:51888` (`~/.matelogin/local-api.json`, token **không in ra**) — chỉ dùng để gắn link |
| Skills / subagent | skills: `thong-ke-ui`, `gan-link-ui`, `reup-video`, `tim-story`, **`dang-bai-moi`**; subagent prompt: `.opencode/agents/thong-ke.md`, `.opencode/agents/gan-link.md`, `.opencode/agents/reup.md`, `.opencode/agents/tim-story.md`, **`.opencode/agents/post-new.md`** |
| Đo view reel (thống kê) | `node scripts/measure-reels.js --port 9333 --pages 1-10 [--out tempt/measure-1-10.json]` — mở tab mới `facebook.com/profile.php?id=<PAGE_ID>&sk=reels_tab`, đọc **tối đa 5 reel mới nhất** + view (~3s/page, **không cuộn lấy thêm reel cũ**); **chỉ dùng Chrome via Huy Hoàng cổng 9333**. Ghi Sheet: `node scripts/apply-measure.js --files tempt/measure-*.json` (thêm Reel mới + công thức D/F/G + append Stats USER_ENTERED + đọc lại verify; `--dry`, `--skip-same`, `--fix-formulas`) |

### 4b. Repo Git và quy trình

- Repo: `https://github.com/bexanhtuoi/GoldMine.git`, nhánh `master`. **Không commit**: `.clasp.json`, `.clasprc.json`, `data/`, `tempt/`, token.
- Quy trình: sửa máy → `clasp push -f` → kiểm chứng → `git commit` → `git push`.
- Không sửa trên Apps Script web editor.
- Hướng dẫn: `README.md` (gốc) + `appscript/README.md`.

**Giới hạn đã biết**
- UI automation chỉ chạy khi có phiên trình duyệt (MateLogin mở, profile via). Không treo bot 24/7 khi chưa được phép.
- Apps Script: 6 phút/lần chạy, 90 phút/ngày/tài khoản → trigger chỉ chạy khi còn việc STORY.
- Google bug: mở link web app `/exec` bằng tài khoản Google có thể ra trang Drive "unable to open the file" → dashboard gửi kèm báo cáo là **bản tĩnh GitHub Pages** (`docs/dashboard.html`), dữ liệu fetch JSON (`?api=json`, CORS `*`) từ web app.
- `Queue` #3 (STORY, Story 3) đang **ERROR** do doc có 2 bộ chương → chờ anh xử lý doc.
