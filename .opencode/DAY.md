# DAY.md — Nhật ký lỗi & lưu ý theo ngày

> Mục đích: mỗi ngày ghi lại **việc đã làm, lỗi gặp phải, cách xử lý, việc còn treo** để hôm sau đọc 2 phút là nắm, không tái phát.
> Quy tắc: chỉ ghi cái **mới** hoặc **tái phát**; nếu tái phát ghi rõ "TÁI PHÁT" + nguyên nhân gốc.
> Dọn dẹp: giữ **30 ngày gần nhất**; mục cũ hơn chuyển thành bài học trong `LESSON.md`.

---

## 15/12/2026 (Thứ Ba)

### Kết quả
- **Chuyển v3 → v3d**: bỏ hẳn Graph API; Apps Script trigger 5' làm STORY (ảnh ArgoLink + truyện CMS 5 phần → `Story.LINK` cột J) + **thêm lại job LINK**: trigger tự quét `Reel` vàng (view > ngưỡng, chưa LINKED) → Story chưa có LINK thì xếp `STORY`, có LINK rồi thì xếp `LINK` PENDING (`REF_ID = Reel.ID`); em gắn link xong đánh Queue `DONE` (+FINISHED_AT) → trigger gửi Telegram "✅ Đã gắn link".
- **Sheet HOANGSHEET**: `Story` đủ 11 cột (STORY_VERIFIED + VIDEO_PROMPT_20S/30S khôi phục từ backup); `Page` 7 cột, `Reel` 7 cột (VIEW/LAST_STATIS_AT/STATUS là công thức), `Stats` 5 cột, `Queue` 9 cột (`STORY`·`LINK`). Đã xoá cột dư + format lại bằng `resetLayoutAll()`; Queue sắp ID giảm dần (mới nhất trên đầu).
- **Dashboard v21 (Apple HIG)**: tokens sáng/tối, tab bar nổi mobile có icon, segmented filter, sort = header cột (`aria-sort`) + popover "Sắp xếp" (chiều theo loại cột: Thấp→Cao/Cao→Thấp · Cũ→Mới/Mới→Cũ · A→Z/Z→A), live region. Deploy web app **v23**, GitHub Pages `docs/dashboard.html` cập nhật.
- **Thống kê thật** (Chrome Huy Hoàng 9333, 2 subagent `thong-ke` chạy `scripts/measure-reels.js`): 20 page → 29 reel, ghi `Stats` ID 324–352 (mốc 12:08:31), `Reel` VIEW khớp 29/29 (Reel 1: 50→63). Page 18 Osuna Gregg 0 reel (cần kiểm lại).
- **Gắn link thật (UI)**: reel 1 page 1 Eldridge Bradley (Story 1) và reel 16 page 8 Roxanne Solorio (Story 8 — Story 8 được trigger tạo tự động lúc 12:29:15→12:29:52 sau khi xếp Queue #4 lúc 12:26:42). Comment hiện dưới tên page + link; `Reel!E2=TRUE`, `Reel!E17=TRUE`, `G=✅`.
- **Agents/skills**: MMO-v2 có agents `thong-ke`, `gan-link`, `reup`, `tim-story`; skills `thong-ke-ui`, `gan-link-ui`, `reup-video`, `tim-story` (copy MMO v1); **đã xoá skill `tao-truyen`** (tạo truyện auto). Rule mới `rules/sheet-mcp.md`. Viết lại `LESSON.md` gọn + tạo `DAY.md`.
- **MCP**: bỏ `gpmlogin` khỏi global; project `.opencode/opencode.jsonc` có `sheets` + `matelogin-mcp`; via: thống kê = Huy Hoàng (Chrome profile "Work" = `Profile 1`, `MMO\data\chrome-auto`, CDP 9333), via clone MateLogin chỉ gắn link.

### Lỗi gặp & xử lý
| # | Lỗi | Nguyên nhân | Xử lý |
|---|---|---|---|
| 1 | Migrate Sheet bằng `POST values/{range}` → HTTP 400, 5 tab trắng | `POST` không phải lệnh ghi | Khôi phục từ `tempt/backup-v3/`, ghi lại bằng `PUT`; backup trước khi clear |
| 2 | Bỏ cột xong format vỡ (width/CF/validation lệch cột), còn cột dư | Chỉ ghi header mới, không chạy lại layout; cột cũ còn width/border | Sửa `SheetSchema` + gọi `resetLayoutAll()` (tạm mở action admin trong `Dashboard.gs` rồi gỡ) + `deleteDimension COLUMNS` cột dư |
| 3 | Mở Chrome `--profile-directory=Profile 1` ra profile trống ("Your Chrome") | PowerShell `Start-Process -ArgumentList` dạng mảng tách tham số có dấu cách | Truyền 1 chuỗi có quote `'--profile-directory="Profile 1"'`; kiểm tra `Network\Cookies` bị khoá |
| 4 | Dùng MateLogin navigate/visit để thử đo view → **die via** | Đụng FB trên profile via clone khi chưa được phép | Không bao giờ tự navigate/test profile via; thống kê chỉ dùng Chrome Huy Hoàng 9333 |
| 5 | URL `facebook.com/<PAGE_ID>/reels/` báo "Trang này không hiển thị" | `Page.PAGE_ID` sheet là id cũ (Business), FB redirect sang id mới | Dùng `facebook.com/profile.php?id=<PAGE_ID>&sk=reels_tab` |
| 6 | `Input.insertText` vào ô comment chỉ ra 1 ký tự | Chưa focus contenteditable | `el.focus()` trước rồi `Input.insertText`, kiểm `innerText.length === comment.length` |
| 7 | Đổi danh tính page xong FB nhảy sang reel feed khác | Hành vi FB | `Page.navigate` lại URL reel; dialog "Trang & trang cá nhân của bạn" phải bấm `div[role=button]` chứa tên page |
| 8 | Queue #4 nằm cuối (3,1,4) | Thêm bằng MCP `update-cells` ghi dòng trống cuối | Sắp lại 4,3,1; rule: chèn dòng 2 + ghi lại cả khối |
| 9 | Trigger chạy chậm/lỗi nếu đọc cả tab Story (prompt nặng) | `readObjects('Story')` đọc 11 cột dài | Job LINK dùng `storyLinkMap()` chỉ đọc cột A + J; `queueBrief()` đọc A–E |
| 10 | Dashboard "nhìn lỏ", nút ↑↓ tách rời bị anh chê | UX sort cũ | Sort v21: header sortable + popover + segmented chiều gọi tên theo loại cột |

### Bổ sung cuối ngày (v3e)
- **Queue có 5 loại job**: `STORY` · `LINK` · `REUP` · `CLEAN` · `REPORT`. Trigger xử lý STORY/CLEAN/REPORT khi PENDING; LINK/REUP do agent làm UI rồi đánh `DONE` → trigger gửi Telegram ("✅ Đã gắn link" / "🎬 Đã reup xong"). Đã đẩy **20 job REUP PENDING** (ID 5–24, REF_ID = Page.ID 1–20) chờ reup UI.
- **Sửa lỗi `'` + lệch canh cột `Stats.STATIS_AT`**: 29 dòng (ID 324–352) bị ghi RAW dạng text → hiện dấu `'`, canh trái. Đã ghi lại `USER_ENTERED` → toàn bộ 352 dòng là number/date, canh phải; audit 5 tab: **0 ô có `'`**. Rule mới trong `sheet-mcp.md`: cột ngày giờ phải ghi `USER_ENTERED`/serial, không RAW chuỗi.
- Context `.opencode`: xoá `EXPLORE.md`, `PLAN.md`, `TODO.md` cũ (từ MMO v1); cập nhật AGENTS/rules sang v3d; giữ `AGENTS.md`, `DAY.md`, `LESSON.md` (gọn), `rules/*`, `skills/*`, `agents/*`.

### Reup — thử dry page 1 (16/12/2026)
- Đã port `scripts/via-reup.js` + `gpm-cdp.js` + `focus-gpm-window.ps1` từ MMO; viết `scripts/make-reup-captions.js` sinh caption từ HOANGSHEET (20/20 page đủ caption, lược PART 1/PART 2 sạch: hook=true, bad2=0).
- Chạy **dry page 1** (Chrome 9333 Huy Hoàng, asset 1586145891240280): lần 1 fail `NO_OPTION_LONG` (dropdown gợi ý không mở — chạy lại thì qua như MMO từng gặp); lần 2 qua bước chọn video (29s, >22s → chọn gợi ý 28.2s, cắt 2.72s) → bước "Tiếp → Layout" báo **`NO_NEXT`**, labels chỉ còn `Đóng · Bỏ qua · Bắt đầu` → dừng ở dry, **chưa đăng gì**.
- Nguyên nhân: UI Meta Business Suite hiện tại bước Layout khác so với script MMO v1 (label nút khác / dialog reset), cần soi lại bước 4–5 trong `via-reup.js` (mở dialog, chụp ảnh bước Layout) rồi sửa — chưa thể nhân rộng 20 page. 20 job REUP vẫn PENDING.

### Reup hằng ngày — chốt rule (15/12/2026)
- **Mỗi page ACTIVE 1 video reup/ngày, tối đa 1 lần/ngày** (anh chốt). Hôm 15/12 đã chạy **19/20 page** (verify đủ; page 13 đăng lại 14:41 mới lên; page 18 Osuna Gregg không có video → PENDING + ghi chú).
- Trigger tự xếp job `REUP` mỗi ngày cho page chưa reup hôm nay (`dailyReupMissingPages`/`syncDailyReupJobs`); `run-reup-batch.js` bỏ qua page đã có `done-<Page.ID>.json` hôm nay (trừ `--force`).
- Notify Telegram mới: HTML có icon, đọc `NOTE` JSON `{sec, src, link, note}` (cột J Queue); LINK cũng đổi sang format đẹp.

### Sửa rule độ dài reup (15/12/2026)
- ⚠️ Anh chấn chỉnh: **sàn 15s chỉ cho video gốc ngắn (~20s)**, còn gốc 30s thì phải còn ~**26,8–29,2s** (`[gốc−3,2 ; gốc−0,8]`).
- Lỗi: `via-reup.js` nhánh >22s chọn gợi ý Meta lớn nhất rồi **bỏ qua kiểm tra outSec range** → đã đăng bản quá ngắn ở page 2,4,5,6,7,10,12,13,15,20 (20–22,5s cho gốc 28–30s). Đã sửa: kiểm tra `[gốc−3,2; gốc−0,8]` cho MỌI video (kể cả pickedDur) → ngoài khoảng DỪNG, không đăng.
- **Anh chốt 15/12**: 10 page đã đăng sai chuẩn hôm nay **giữ nguyên, không xoá** — ngày mai rút kinh nghiệm: page nào lệch chuẩn thì cứ **áp dụng đúng quy tắc** (`outSec ∈ [gốc−3,2; gốc−0,8]`) mà đăng; gợi ý Meta ngắn hơn `gốc−3,2` thì không dùng gợi ý đó (kéo tay/bỏ page, báo anh).

### Thống kê chiều 15/12 (17:25) — 4 subagent `thong-ke`, cổng 9333
- Đo 20 page ACTIVE → **48 reel** (mỗi page 20 page: 2–3 reel). Page 18 Osuna Gregg 0 reel: chụp trang xác nhận **không có tab Reels, "Không có bài viết"** → page thật sự chưa có video/reel.
- **19 reel mới** (ID 31–49; mỗi page 1 reel mới trừ page 18) — chính là video reup hôm nay (view 0–359). Đã thêm vào `Reel` (kèm công thức D/F/G r2..r50) + append `Stats` ID 353–400 (`STATIS_AT` 17:25:30 ghi USER_ENTERED → DATE_TIME canh phải). Đọc lại MCP: Reel 49 dòng khớp, VIEW trống 0; Stats 48/48.
- **Không có reel vàng** (max 1.700 view — Reel 29 page 19) → **không có job LINK** để gắn; Queue không có LINK PENDING.
- Script `tempt/apply-measure.js` (gom `measure-*.json` → thêm Reel mới + công thức + append Stats USER_ENTERED) — tái dùng cho lần sau.

### Tối 15/12 — Dashboard tab Page mở rộng reel + nâng cấp đo >5 reel
- **Dashboard**: tab Page giờ **click vào row/card page → mở rộng** xem toàn bộ reel của page: summary (số reel, tổng view, đã gắn link, cao nhất) + link Mở page / Mở truyện; bảng reel (#ID, fbId, View, Xu hướng sparkline + Δ so lần đo trước, Trạng thái, Đo lúc, nút Mở reel). Desktop `.tr-toggle` + `.tr-expand`, mobile `.mcard-expandable` + `.mexp`; bàn phím Enter/Space; giữ trạng thái mở qua tìm kiếm/sắp xếp. Test Chrome headless 9444 OK (desktop 1400px + mobile 390px, 0 lỗi console). Đã build lại `docs/dashboard.html`.
- **Push/deploy**: đã `clasp push -f` + `node tempt/update-dashboard-deploy.js` (v30) + commit/push GitHub (xem mục đêm 15/12).
- **Nâng cấp ghi thống kê**: chuyển `tempt/apply-measure.js` → **`scripts/apply-measure.js`** (chuẩn hoá: đọc Stats tới hết dòng, chỉ đặt công thức cho reel mới, `--dry` / `--skip-same` / `--fix-formulas`, verify đọc lại). Có thử `--limit`/cuộn lấy reel cũ ở `measure-reels.js` nhưng **anh chốt chỉ lấy tối đa 5 reel mới nhất** → đã revert `measure-reels.js` về bản cũ (xem mục đêm 15/12).

### Đêm 15/12 — Cột `Story.DOC_CHECK` (F) + trigger 1 giờ; chốt đo tối đa 5 reel
- **Story thêm cột `F DOC_CHECK`** (sau FULL_STORY_LINK): LINK dời J→K, COMMENT K→L (116 công thức COMMENT đã sửa `&J…&` → `&K…&`). Migrate bằng admin action tạm (ensureAllTabs remap + `migrateStoryCommentFormulas` + `installScope('doccheck')`) rồi gỡ action; đối chiếu backup 116/116 dòng khớp; backup trong tempt đã xoá.
- **`DocCheck.gs`**: dùng chung `buildStoryFromDoc` (đã thêm `words` từng phần) → ghi `✅ 5/5 chương · C1 2.023 từ · … · tổng 17.231 từ` / `⚠ x/5 chương …` / `❌ Lỗi: …`. Trigger 1 giờ `runDocCheckTrigger` chỉ kiểm dòng có FULL_STORY_LINK mà DOC_CHECK trống/❌ (tối đa 40 doc hoặc 240s/lượt); menu Job → **Kiểm tra doc Story** (kiểm lại toàn bộ). Đã chạy: 74 doc có link → **73 ✅ + 1 ⚠** (Story #3: 9/5 chương), 0 lỗi.
- **TriggerService**: 4 nhóm (thêm `doccheck` mỗi giờ); `enableAllScopes`/`installTriggers` theo `Object.keys(TRIGGER_SPECS)`; trigger doccheck đã cài (queue/doccheck/cleanup/report đều bật).
- **Chỉ đo tối đa 5 reel mới nhất** (anh chốt): revert `scripts/measure-reels.js` về bản cũ (không cuộn lấy hết, bỏ `--limit`); reel cũ để nguyên, không đo lại; vẫn giữ `scripts/apply-measure.js`.
- **Đã push + deploy**: `clasp push -f` (29 file), deployment web app **v30**; `docs/dashboard.html` build lại (Page mở rộng reel); commit + push GitHub (repo public, Pages từ /docs).

### 19:33/15/12 — Lượt automation 2 giờ đầu tiên (thống kê + gắn link)
- Automation `aut_2794384e1001WD6x46qRfBBYrw` chạy: 4 subagent `thong-ke` (cổng 9333) đo 20 page ACTIVE → **48 reel**, **0 reel mới**; page 18 vẫn 0 reel (không có tab Reels/bài viết).
- `scripts/apply-measure.js --ts "2026-12-15 19:35:30"` → append `Stats` ID 401–448 (dòng 402–449), đọc lại khớp 48/48 (script vẫn in "LỆCH" do so serial với chuỗi — serial 46371.8163 = 19:35:30, DATE_TIME canh phải OK).
- **Chưa có reel vàng** (max 1.700 view — Reel 29 page 19) → **không có job LINK** → không gắn link. Đáng chú ý: Reel 31 (page 1) tăng 359 → **1.300 view** (+941).

### 21:33/15/12 — Lượt automation 2 giờ thứ 2
- **Page 18 Osuna Gregg → `PAUSED`** (anh đổi trên tab Page) → còn **19 page ACTIVE**; lượt này đo 19 page = **48 reel**, **0 reel mới**, 0 page lỗi (script `measure-reels.js` tự lọc ACTIVE).
- `scripts/apply-measure.js --ts "2026-12-15 21:35:30"` → append `Stats` ID 449–496 (dòng 450–497), đọc lại khớp 48/48; ngày giờ DATE_TIME canh phải OK. (Script vẫn in "LỆCH" do so serial với chuỗi — bỏ qua, serial 46371.8997 = 21:35:30.)
- **Chưa có reel vàng** (max vẫn Reel 29 page 19 = 1.700 view) → không có job LINK → không gắn link. **Reel 31 (page 1) tăng 1.300 → 2.000 view** (+700, đang lên nhanh); kế: page 13 372 · page 4 350 · page 7 335 · page 9 335.
- Queue #22 (`REUP` page 18) vẫn `PENDING` (ERROR "Page chưa có video nào để reup") dù page 18 đã PAUSED — để nguyên, chờ anh quyết định.

### 23:33/15/12 — Lượt automation 2 giờ thứ 3
- 19 page ACTIVE → **48 reel**, **0 reel mới**, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-15 23:35:30"` → append `Stats` ID 497–544 (dòng 498–545), đọc lại khớp; ngày giờ DATE_TIME canh phải.
- **Chưa có reel vàng** → không có job LINK → không gắn link. **Reel 31 (page 1) 2.000 → 2.200 view**; **Reel 29 (page 19) 1.700 → 1.800**; kế: page 13 374 · page 4 350 · page 7 335 · page 9 335.

### 09:33/16/12 — Lượt automation 2 giờ (sáng 16/12)
- 19 page ACTIVE → **54 reel** (**6 reel mới** từ video reup sáng nay: #50 page 1, #51 page 3, #52 page 8, #53 page 9, #54 page 14, #55 page 16 — đều 0 view lúc đo), 0 page lỗi.
- `scripts/apply-measure.js --ts "2026-12-16 09:35:00"` → thêm Reel ID 50–55 (kèm công thức D/F/G), append `Stats` ID 545–598 (dòng 546–599).
- ⚠️ **Lỗi thao tác**: chạy script 2 lần trong 1 lệnh (dùng `Select-Object -First` rồi `Select-Object -Last` đều chạy node) → Stats bị ghi trùng 54 dòng (ID 599–652, dòng 600–653). Đã kiểm tra bản trùng khớp bản gốc (mismatch 0) rồi `deleteDimension` xoá dòng 600–653 (`tempt/fix-stats-dup.js`, đã xoá script); đọc lại Stats hết dòng 599 (ID 598) — sạch. **Rút kinh nghiệm: chỉ chạy node 1 lần, muốn lấy head/tail thì redirect ra file rồi mới cắt — không chạy lại lệnh.**
- **Chưa có reel vàng** (max Reel 31 page 1 = **2.600** view; Reel 29 page 19 = 1.800; page 13 375 · page 4 352 · page 7 343) → không có job LINK → không gắn link.
- Queue: không có job LINK; REUP 16/12 đang chạy song song (DONE sáng nay: page 16, 14, 12, 9, 8…; nhiều page PENDING lỗi outSec/NO_OPTION_LONG/NO_DURATION — luồng reup xử lý, ngoài lượt này).

### Reup 16/12 — kết quả & lỗi đo trackW (cửa sổ gợi ý Meta bị zoom)
- **19/19 page có bài** (page 18 PAUSED) — **11 page ĐẠT chuẩn** (verify danh sách "Đã đăng"): 1(0:26) · 2(0:27) · 3(0:28) · 5(0:27) · 8(0:26) · 9(0:26) · 10(0:27) · 14(0:26, manual) · 16(0:17) · 17(0:26) · 19(0:25).
- **8 page đăng NGẮN CHUẨN** (bản lỗi): 4(0:21) · 6(0:19) · 7(0:19) · **11(0:20)** · 12(0:21) · 13(0:25) · 15(0:21) · 20(0:24) — nguyên nhân: video gốc 30s bị Meta tự thu khung cắt theo "Thời lượng gợi ý tự động" (21.5–26.7s) → thanh thời gian chỉ dài cỡ cửa sổ gợi ý; kéo tay 3.5%/6% ra đúng ~20–24s thật nhưng script đo `trackW/duration gốc` nên tưởng 27.2s. Đã ghi NOTE thật (sec hiển thị thật + cảnh báo) 8 job; **chưa xoá/đăng lại** (chờ anh quyết).
- **Sửa `via-reup-manual.js` (đã dry-test page 12)**: đọc nhãn "Thời lượng gợi ý tự động" từ DOM (bỏ dấu tiếng Việt + normalize NFD vì template CDP) → `windowSec`; `span=windowSec` nếu < duration; `pps=trackW/span`; thêm guard `pxPerSec<14.5` mà không đọc được nhãn → `WINDOW_UNKNOWN` DỪNG. Test page 12: windowSec 22.5 · zoomed true · outSec 20.4 → ngoài khoảng [26.9–29.3] → DỪNG, không đăng.
- **Bài học code**: regex trong template string gửi CDP bị cắt `\d`→`d` (phải dùng `[0-9]`); đừng match mỗi "tự động" (mô tả dialog có "tạo tự động" + timestamp 00:00:02) → match cả cụm "thoi luong goi y". Page 11 đăng bù 10:17 ra 0:20 vì lần chạy trước còn dính lỗi này (dry 26.95s tưởng đạt) — đã ghi NOTE thật 0:20 + gửi Telegram đính chính.
- Bug phụ đã sửa: `run-reup-batch.js` map nhầm job DONE 15/12 khi trùng REF_ID → ưu tiên job PENDING mới nhất; đã hoàn nguyên job 15/12 bị ghi đè (ID 7/12/13/20) và xoá ERROR sót. Job REUP 16/12 (ID 25–43) tất cả DONE (19/19) kèm NOTE.

### Reup 16/12 (chiều) — sửa dứt điểm: kéo tay về gốc được
- Anh chỉ ra: trên UI kéo "Thời lượng gợi ý tự động" về gốc được. Em mở thử UI page 4 (video 0:31, gợi ý 23; Chrome 9333, không đăng): kéo 2 núm ra 2 mép **thanh thật** → khung giãn hết video → Tiếp → Layout hiện `Reels · 29 seconds`; kéo về gốc + cắt 0.7s/1.4s → `Reels · 27 seconds`.
- **Nguyên nhân gốc**: script lấy `hs[0].parentElement` = khung chứa 2 núm (chỉ rộng bằng **cửa sổ gợi ý**, vd 395px) làm thanh thời gian; thanh thật là ô cha rộng hơn (vd 485px) → bước reset chỉ kéo núm về 2 đầu khung gợi ý chứ không về gốc.
- **Đã sửa `via-reup-manual.js`**: leo lên ô cha rộng hơn ≥20px (<200px) → `trackFull`; reset kéo 2 núm về hết thanh thật; `span = duration` gốc; cắt `HEAD_SEC=0.7s` + `TAIL_SEC=1.4s` (đổi bằng `--headsec/--tailsec`); nếu `!trackFull` mà bị thu (windowSec<duration −0.5 hoặc px/s<14.5) → `WINDOW_UNKNOWN` DỪNG. Dry-test page 12: `windowSec 22.5 · zoomed true · trackFull true · trackW 473 · outSec 27.97` → qua kiểm tra range → tới bước share, dừng trước Đăng (chưa publish).
- `run-reup-batch.js` **mặc định** chạy `via-reup-manual.js` (thêm `--standard` mới dùng `via-reup.js` cũ). Cập nhật `rules/reup.md` (mục 2 + 2b + 4), `skills/reup-video/SKILL.md`, `agents/reup.md`, `LESSON.md`.
- Vẫn giữ nguyên 8 page đăng ngắn hôm nay (4,6,7,11,12,13,15,20) — chờ anh quyết giữ/xoá; từ 17/12 chạy theo cách mới cho mọi video.

### 11:33/16/12 — Lượt automation 2 giờ (trưa 16/12)
- 19 page ACTIVE → **67 reel**, **13 reel mới** (#56–68: page 2,4,5,6,7,10,11,12,13,15,17,19,20 — từ video reup sáng 16/12), 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-16 11:35:00"` (chạy 1 lần, log redirect ra file) → thêm Reel ID 56–68 + append `Stats` ID 599–665 (dòng 600–666), đọc lại khớp, ngày giờ DATE_TIME canh phải.
- **Chưa có reel vàng** → không có job LINK → không gắn link. Top: Reel 31 page 1 = **2.600** · Reel 29 page 19 = 1.800 · page 13 375 · page 4 352 · page 7 343 · page 7 cũ 335. Reel mới đang lên: #50 page 1 (reel 1667988298140195) 0 → **334**; #53 page 9 (1495368225868891) 0 → **227**.
- Queue: không có LINK, 0 PENDING (REUP 16/12 đã xong 19/19 DONE).

### 12:35–12:47/16/12 — Thêm 30 page mới + chèn 29 story mới + job POST/notify + rule/skill/agent đăng bài mới
- **Page 21–50** (từ `Page CTV / s_a.boutique1` STT 121–150 = dòng 122–151): 21–30 `Võ Thanh Yến`, 31–40 `Chiêm Quốc Trường`, 41–50 `Huy Hoàng`; `STORY_ID` 21–49, page 50 `Lucila Cordelia` trống; `STATUS = PAUSED` tạm (anh chốt: chờ đăng xong mới `ACTIVE`); `LINK` = `https://www.facebook.com/<PAGE_ID>`; `PAGE_ID` text; 20 page cũ khớp nguồn 20/20 + 30 page mới 30/30. Script `tempt/add-pages-20261216.js` (backup `tempt/backup-page-before-add-20261216.json`).
- **Story**: chèn 29 story ID 21–49 từ `AdsconeTan / StoryNew` STT 496–524 (khớp 29 file `story-video-2/496..524.mp4`) vào dòng 22 bằng `insertDimension`; story cũ 21–116 dời thành 50–145; cập nhật cột ID. Mapping: C←B (Story mẫu), D=FALSE, E←D (doc), F trống (trigger 1h tự check), G←E (Title Facebook), H←I (Video 20s — trống), I←F (Prompt Video 30s), J←G (Prompt image), K←K (Link Mới — trống), L=công thức COMMENT theo dòng. Verify: ID 1..145 liền mạch, 29 story khớp nguồn, 116 story cũ khớp backup (B–L y hệt, ID +29), L trỏ đúng K. Script `tempt/insert-stories-20261216.js` + `tempt/resume-fix-story-ids-20261216.js`. (Lỗi ban đầu: tính nhầm số story cũ cần dời = 116 thay vì 96 → PUT 400; resume ghi A51:A146 = 50..145 + verify OK. Backup `tempt/backup-story-before-insert-20261216.json`.)
- **Apps Script job POST + notify**: `SheetSchema.gs` thêm `POST` vào `TAB_VALIDATION.Queue.JOB` + màu `#E2F0D9` + `LAYOUT_VERSION` 13→14; `QueueService.gs`: `queueWorkState` thêm `postPending` (không tính `actionPending` → trigger không chạy liên tục vì POST PENDING) + `unnotified` tính POST DONE; `notifyDoneLinkJobs()` thêm nhóm POST → Telegram `📝 Đã đăng bài xong N page` (tên page + `#REF_ID`, `📖 Story STT`, `🔗 Mở bài`, `📝 note`; 1 lần/job qua `LINK_NOTIFIED`); `jobProcessQueue` trả thêm `postPending` + note `(N POST chờ đăng)`; `DashboardJs.html` thêm `POST: 'Đăng bài'`. Push 29 file → deploy dashboard **v33** + build `docs/dashboard.html`; chạy `ensureAllTabs` qua admin action tạm (`?api=admin-layout` → `layout:ok` 15.9s) rồi gỡ + deploy lại.
- **Rule / skill / agent**: `rules/dang-bai-moi.md` · `skills/dang-bai-moi/SKILL.md` · `agents/post-new.md` (khung dữ liệu + quy tắc + Queue POST; **chi tiết UI chờ anh hướng dẫn bước sau**); cập nhật `rules/sheet-mcp.md` (POST + mục 2e), `rules/gan-link.md` (bảng via + LINK cột K), `AGENTS.md`.
- **Chưa tạo job POST** — page 21–50 đang `PAUSED` nên trigger không xếp REUP/đo view; Story 21–49 `F DOC_CHECK` trống → trigger 1h sẽ tự kiểm 29 doc.

### 13:33/16/12 — Lượt automation 2 giờ (chiều 16/12)
- 19 page ACTIVE (page 21–50 mới đang PAUSED, không đo) → **67 reel**, **0 reel mới**, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-16 13:35:00"` (1 lần) → append `Stats` ID 666–732 (dòng 667–733), đọc lại khớp, DATE_TIME canh phải.
- **Chưa có reel vàng** → không có job LINK (Queue: không LINK, không POST, 0 PENDING) → không gắn link. Top: Reel 31 page 1 = 2.600 · Reel 29 page 19 = 1.800 · Reel 24 page 13 = 375 · **Reel 60 page 7 = 375** (mới, từ 36) · Reel 50 page 1 = **374** · Reel 8 page 4 = 352 · Reel 37 page 7 = 348 · Reel 14 page 7 = 335.

### 13:44–13:55/16/12 — Thử đăng bài mới (POST) page 21: THÀNH CÔNG
- **Đổi tên video** `C:\Users\PC\Downloads\story-video-2`: 496..524.mp4 → **21..49.mp4** (đúng ID Story, 29 file, không trùng).
- **Caption page 21**: lược từ `Story 21 CAPTION_FACEBOOK` (10.805 → **6.121 ký**, bỏ header `PART 1`, cắt từ `PART 2`, còn hook `🔥 PART 2 IS READY!`) → `data/via/cap-21.txt`; thêm script `scripts/make-post-captions.js --pages 21-49` (sinh đủ 29 caption; #46, #47 không có hook `PART 2 IS READY` trong caption gốc — lưu ý khi đăng).
- **Queue #44**: tạo `POST` / REF_ID `21` / PENDING lúc 13:47:47 (chèn lên đầu bảng) → sau khi đăng xong cập nhật `DONE`, `FINISHED_AT 2026-12-16 13:53:36`, `NOTE {"stt":496,"storyId":21,"sec":31,"link":"https://www.facebook.com/1483043031560821","note":"Story #21 · video 21.mp4 · 0:31 · verify 13:51 16/12"}` → trigger 5' sẽ gửi Telegram `📝 Đã đăng bài xong 1 page`.
- **Đăng thật** page 21 Karma Dana (via Võ Thanh Yến — MateLogin profile `2. Võ Thanh Yến`, CDP **53241**, asset 1483043031560821) bằng script mới **`scripts/via-post-new.js`** (`--page 21 --story 21 --asset … --port 53241 --publish`): `business.facebook.com/latest/posts` → **Tạo thước phim** → `reels_composer` → **Thêm video** (CDP `Page.setInterceptFileChooserDialog` + `Page.fileChooserOpened` → `DOM.setFileInputFiles` file `21.mp4` 40MB) → chờ **100% + "Video của bạn an toàn để đăng"** (~30–45s) → **Mô tả** (contenteditable, `Input.insertText`, khớp 6.121 ký) → **Tiếp** → **Tiếp** → tab **Chia sẻ** → bấm nút **Chia sẻ** 1 lần → dialog "Đang xử lý thước phim". (Dry-run trước đó dừng ở tab Chia sẻ OK; sửa `gpm-cdp.js` thêm `onEvent/offEvent` để bắt fileChooserOpened.)
- **Kiểm chứng** `node scripts/via-verify.js --stt 21 --asset 1483043031560821 --port 53241`: danh sách "Đã đăng" dòng đầu **`0:31 | 16 Tháng 12 13:51 | "Get on your knees." My husband…`** → **BÀI MỚI ĐÃ LÊN**. Ảnh: `data/via/verify-21-1797403988852.png`, `post-21-share.png`, `post-21-after-publish.png`.
- **Lưu ý**: Page 21 vẫn `STATUS = PAUSED` (theo anh: tạm pause chờ đăng xong mới ACTIVE) — chưa chuyển; rule/skill/agent `dang-bai-moi`/`post-new` đã cập nhật quy trình UI thật.

### 14:15–14:56/16/12 — Đăng bài mới TOÀN BỘ page 22–49 (3 subagent, 3 via) + chuyển ACTIVE
- **Sửa caption #46, #47**: caption gốc 2 story này có thân `PART 2` ở giữa rồi **hook `🔥 PART 2 IS READY!` + CTA nằm ở CUỐI** → hàm lược cũ cắt từ dòng `PART 2` làm mất hook. Đã sửa `trimCaption` ở `scripts/make-post-captions.js` + `scripts/make-reup-captions.js`: cắt thân PART 2 nhưng giữ lại khối hook+CTA cuối nếu hook nằm sau; chạy lại 29 caption (`#46` 5.556 ký hook=true, `#47` 5.596 ký hook=true).
- **Queue**: tạo 28 job `POST` PENDING cho page 22–49 (#45→page 22 … #72→page 49, chèn lên đầu Queue); 3 subagent chạy song song: **A** page 22–30 (via Võ Thanh Yến, CDP 53241), **B** page 31–40 (via Chiêm Quốc Trường, CDP 60911), **C** page 41–49 (via Huy Hoàng, CDP 9333) — chia vòng 3 page, mỗi page `run-post-new-batch.js` (post → verify `via-verify.js` thấy `BAI MOI DA LEN` → Queue `DONE`+`FINISHED_AT`+`NOTE` → Page `ACTIVE`), dừng ngay nếu lỗi.
- **Kết quả: 29/29 page (21–49) đăng thành công** (21: 13:51; 22–30: 14:21–14:48; 31–40: 14:21–14:53; 41–49: 14:26–14:51) — tất cả `0:31` trừ **page 45 = 0:28** (video gốc 45.mp4 0:28). Verify đọc lại: `Page` 21–49 `ACTIVE`, 50 `PAUSED`; `Queue` **#44–#72 POST = DONE hết** (29 job, không còn POST PENDING).
- **Sự cố & fix**: (1) page 41 lỗi `NO_BTN` do nút "Tạo thước phim" render chậm + script không parse JSON `conn.evaluate` (sửa `via-post-new.js`: chờ nút tối đa 40s, click retry 3 lần, parse JSON bằng `evalJson`); (2) `run-post-new-batch.js` lỗi `storyNum is not defined` (khai báo trong block `if(q)` nhưng dùng ngoài) → crash SAU khi đã đăng + ghi Queue/Page xong ở page 22 & 31 (subagent đã dời khai báo ra ngoài; marker `post-done-22/31.json` ghi bù tay — không đăng lại). Marker `post-done-21.json` tạo bù cho đồng bộ. Không đăng trùng page nào.
- **Hệ quả**: trigger 5' tự xếp **REUP PENDING** cho page ACTIVE chưa reup hôm nay (28 job — page 21–49 trừ 40, lần sau bổ sung) do luật reup hằng ngày; chưa xử lý (chờ anh quyết). Page 21–49 giờ ACTIVE nên các lượt thống kê/reup sau sẽ gồm các page này.

### 15:33/16/12 — Lượt automation 2 giờ (chiều 16/12) — đo cả 29 page mới 21–49
- **48 page ACTIVE** (page 21–49 vừa đăng bài xong chuyển ACTIVE; page 18 PAUSED) → chia 2 đợt 10 subagent `thong-ke`: đợt 1 page 1–20 (4 lô), đợt 2 page 21–49 (6 lô: 21–25, 26–30, 31–35, 36–40, 41–45, 46–49). Kết quả: **96 reel**, **29 reel mới** (#69–97: mỗi page 21–49 đúng 1 reel video mới đăng, view 0–34), 0 page lỗi.
- Page 28 reel id **17 chữ số** `29088957984119793` — vẫn ghi text đúng trong Reel/Stats, công thức VIEW khớp 0 (không bị làm tròn số).
- `scripts/apply-measure.js --ts "2026-12-16 15:36:00"` (1 lần, 10 file) → thêm Reel ID 69–97 (kèm công thức D/F/G), append `Stats` ID 733–828 (dòng 734–829), đọc lại khớp, DATE_TIME canh phải. (File đo đặt tên `tempt/measure-21-25.json` … `measure-46-49.json`.)
- **Chưa có reel vàng** → không có job LINK (Queue: không LINK; 24 REUP PENDING cho page 21–49 mới ACTIVE do trigger xếp — luồng reup, ngoài lượt này) → không gắn link. Top: Reel 31 page 1 = 2.600 · Reel 29 page 19 = 1.800 · Reel 60 page 7 = **401** · Reel 50 page 1 = **408** · page 13 375 · page 4 352 (mới 351) · page 7 348 · page 7 337.

### 16:48/16/12 — Anh chốt: **tối đa 5 subagent mỗi lượt**
- Đã ghi rule: `AGENTS.md` (mục LUÔN SPAWN SUBAGENT), `rules/thong-ke.md` mục 2.2, `skills/thong-ke-ui/SKILL.md` — nhiều page thì tăng page/lô (48 page → 5 subagent × ~10 page: 1–10, 11–20, 21–30, 31–40, 41–49), KHÔNG vượt 5 subagent/lượt.
- **Tạo lại automation** (prompt cũ ghi 20 page/4 lô đã lỗi thời): xoá `aut_2794384e1001WD6x46qRfBBYrw` → tạo `aut_27e411b46001zNJenClTnvVFI5` (cron `33 1-23/2 * * *` Asia/Ho_Chi_Minh — giữ đúng khung giờ :33 cách 2 tiếng, nextDueAt 17:33 16/12; prompt mới: đọc Page ACTIVE ~48, tối đa 5 subagent, `scripts/apply-measure.js` 1 lần, có bảng via cho gan-link 21–30/31–40/41–49).

### 16:50/16/12 — Gỡ job REUP PENDING của page vừa post hôm nay + sửa luật reup
- **Luật mới (anh chốt 16/12)**: page nào **hôm nay đã đăng bài mới** (`Queue POST DONE` hôm nay) thì **không reup nữa** — `appscript/src/QueueService.gs` `dailyReupMissingPages()` coi `POST DONE` hôm nay là đã phủ (không xếp job REUP); `scripts/run-reup-batch.js` bỏ qua page có `data/via/post-done-<id>.json` hôm nay (trừ `--force`, reason "đã đăng bài mới hôm nay"). Cập nhật `rules/reup.md`, `AGENTS.md`.
- **Gỡ Queue**: xoá 29 dòng `REUP PENDING` (ID 101..73, page 21–49) do trigger xếp chiều nay sau khi post → Queue còn 70 dòng (POST #44–#72 DONE hết); đọc lại không còn REUP PENDING nào. `clasp push -f` 29 file lúc 16:48:57 (code mới push trước khi xoá dòng).

### 17:33/16/12 — Lượt automation 2 giờ (đúng 5 subagent — luật mới)
- 48 page ACTIVE → chia **5 lô ~10 page** (1–10, 11–20, 21–30, 31–40, 41–49) = **5 subagent** `thong-ke` (không vượt 5) → **96 reel**, **0 reel mới**, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-16 17:36:00"` (1 lần, 5 file) → append `Stats` ID 829–924 (dòng 830–925), đọc lại khớp, DATE_TIME canh phải.
- **Chưa có reel vàng** (max 2.700) → không có job LINK (Queue: không LINK, 0 PENDING) → không gắn link.
- Top: Reel 31 page 1 = **2.700** · Reel 29 page 19 = 1.800 · Reel 50 page 1 = **646** · Reel 57 page 4 = 419 · Reel 60 page 7 = 405 · Reel 96 page 48 = 392 · page 13 375 · Reel 82 page 34 = 373. Reel mới (page 21–49) đã lên 0–392 view (page 48 392, page 34 373, page 38 327, page 44 315, page 23 310, page 41 298, page 33 294).
- Lưu ý nhỏ: một lệnh đọc MCP `Queue` báo lỗi "không tìm thấy spreadsheet" (transient) — đọc lại 1 lần OK; file đo đặt tên `tempt/measure-1-10.json` … `measure-41-49.json` (file cũ 16h vẫn còn, sẽ dọn).

### 19:33/16/12 — Lượt automation 2 giờ (đúng 5 subagent)
- 48 page ACTIVE → 5 lô ~10 page (1–10, 11–20, 21–30, 31–40, 41–49) = **5 subagent** → **96 reel**, **0 reel mới**, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-16 19:35:00"` (1 lần, 5 file) → append `Stats` ID 925–1020 (dòng 926–1021), đọc lại khớp, DATE_TIME canh phải.
- **Chưa có reel vàng** → không có job LINK (Queue: không LINK, 0 PENDING) → không gắn link.
- Top: Reel 31 page 1 = **2.700** · **Reel 82 page 34 = 1.900** (từ 373) · Reel 29 page 19 = 1.800 · **Reel 86 page 38 = 1.200** (từ 327) · Reel 50 page 1 = **777** · Reel 96 page 48 = **731** · Reel 92 page 44 = 530 · Reel 57 page 4 = 476 · Reel 78 page 30 = 415 · Reel 60 page 7 = 409. Reel mới page 21–49 lên nhanh (page 34 1.900, page 38 1.200 — 2 reel đầu chạm 4 số).
- Page 26 (view 0) — subagent chạy lại riêng + chụp ảnh xác nhận 0 thật; page 45 cũng 0 (đã chụp xác nhận).

### 21:33/16/12 — Lượt automation 2 giờ (đúng 5 subagent)
- 48 page ACTIVE → 5 lô ~10 page = **5 subagent** → **96 reel**, **0 reel mới**, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-16 21:35:00"` (1 lần, 5 file) → append `Stats` ID 1021–1116 (dòng 1022–1117), đọc lại khớp, DATE_TIME canh phải.
- **Chưa có reel vàng** → không có job LINK (Queue: không LINK, 0 PENDING) → không gắn link.
- Top: **Reel 82 page 34 = 4.600** (sát ngưỡng vàng 5.000!) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = **1.400** · Reel 87 page 39 = **1.000** · Reel 50 page 1 = 824 · Reel 96 page 48 = 775 · Reel 78 page 30 = 699 · Reel 92 page 44 = 562 · Reel 57 page 4 = 521.
- ⚠️ Lưu ý: Story 34 `K LINK` đang trống (Story chỉ 1, 2, 8, 19 có LINK) — khi Reel 82 vượt 5.000, trigger 5' sẽ xếp job `STORY` (tạo ảnh + truyện) chứ chưa có job `LINK`; theo dõi lượt sau.

### 23:33/16/12 — Lượt automation 2 giờ: **REEL VÀNG ĐẦU TIÊN** (Reel 82 page 34 = 13.000 view)
- 48 page ACTIVE → 5 subagent → **96 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-16 23:35:00"` (1 lần, 5 file) → append `Stats` ID 1117–1212 (dòng 1118–1213), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, reel `1185994180625556`) = 13.000 view → 🟡** (lượt trước 4.600; subagent verify lúc 23:36 thấy UI hiện `14K`). Top: Reel 31 page 1 = 2.700 · Reel 87 page 39 = **1.900** · Reel 29 page 19 = 1.800 · Reel 86 page 38 = **1.500** · Reel 50 = 856 · Reel 96 = 788 · Reel 78 = 704 · Reel 92 = 565 · Reel 57 = 557.
- **Trigger 5' tự chạy**: Queue **#73 STORY 34** PENDING→DONE lúc 23:39:22→23:40:17 (tạo ảnh bìa + truyện 5 phần → ghi `Story 34 K LINK` = `.../my-six-year-old-niece-screamed-that-my-bride-had-locked-her-mother-away-then-she-handed-me-the-key`, `L COMMENT` đã có) → **#74 LINK 82 PENDING** (REF_ID 82, 16/12) → đã **spawn subagent `gan-link`** (via Chiêm Quốc Trường = MateLogin `3. Chiêm Quốc Trường`, profile `b3f136ec…`, đang stopped → launch qua `matelogin-mcp`, cdp 54117).
- **GẮN LINK XONG (23:46)**: subagent chuyển page Kortney Dale → kiểm tra chưa có comment (trang "Chưa có bình luận nào") → comment 309 ký tự đúng nguyên văn `Story 34 COMMENT` dưới tên **Kortney Dale** (1 phút · Tác giả, có preview card FAMILYECHOES.HADU.IO.VN) → F5 vẫn thấy, reel 1 bình luận → ảnh `tempt/link-shot-1185994180625556(.png/‑verify.png)` (đã xem); **main kiểm chứng độc lập** trên Chrome 9333 (via Huy Hoàng — khác via đã comment): mở reel → "Bình luận, 1 bình luận" → text có `NEXT PART 2` + `familyechoes.hadu.io.vn` + Kortney Dale → OK → ghi `Reel!E83=TRUE` (Reel 82 → STATUS ✅), `Queue!D2=DONE` + `H2=2026-12-16 23:48:57` (USER_ENTERED), đọc lại xác nhận; trigger 5' sẽ gửi Telegram "✅ Đã gắn link". Đã `stop_profile` sau khi xong.

### 01:33/17/12 — Lượt automation 2 giờ (đầu ngày 17/12)
- 48 page ACTIVE → 5 subagent → **96 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 01:35:00"` (1 lần, 5 file) → append `Stats` ID 1213–1308 (dòng 1214–1309), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, đã gắn link ✅) = 67.000 view** (23:35 là 13.000 → **lên 5x trong 2 giờ**; subagent chụp ảnh xác nhận UI hiện `67K`). Top khác: Reel 31 page 1 = 2.700 · **Reel 87 page 39 = 2.600** (từ 1.900) · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 50 = 863 · Reel 96 = 807 · Reel 78 = 707.
- Không còn reel 🟡 (Reel 82 đã ✅) → **không có job LINK/STORY PENDING** → không gắn link. Queue có 48 job `REUP` PENDING (daily reup 17/12, trigger xếp 00:04 — luồng reup, ngoài lượt này).

### 03:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **96 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 03:35:00"` (1 lần, 5 file) → append `Stats` ID 1309–1404 (dòng 1310–1405), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 124.000 view** (01:35 là 67.000 → gần gấp đôi nữa). Top khác: **Reel 87 page 39 = 3.000** (từ 2.600) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 50 = 888 · Reel 96 = 817 · Reel 78 = 707.
- Không có reel 🟡 → **không có job LINK/STORY PENDING** → không gắn link. Queue vẫn 48 job `REUP` PENDING (daily reup 17/12 — luồng reup, ngoài lượt này).

### 05:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **96 reel**, 0 reel mới (reel `1057503837381663` page 1 đã có sẵn ID 2, không phải mới), 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 05:35:00"` (1 lần, 5 file) → append `Stats` ID 1405–1500 (dòng 1406–1501), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 163.000 view** (03:35: 124.000, +39k). Top khác: **Reel 87 page 39 = 3.300** (từ 3.000) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 50 = 902 · Reel 96 = 830 · Reel 78 = 708.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue vẫn 48 REUP PENDING (17/12 — luồng reup, ngoài lượt này).

### 07:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **96 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 07:35:00"` (1 lần, 5 file) → append `Stats` ID 1501–1596 (dòng 1502–1597), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 307.000 view** (05:35: 163.000 → +144k/2h). Top khác: **Reel 87 page 39 = 3.500** (từ 3.300 — chưa vượt 5.000) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 50 = 903 · Reel 96 = 831 · Reel 78 = 708. (Page 24 lên 637 từ 462.)
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue vẫn 48 REUP PENDING (17/12 — luồng reup, ngoài lượt này).

### 09:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **96 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 09:35:00"` (1 lần, 5 file) → append `Stats` ID 1597–1692 (dòng 1598–1693), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 328.000 view** (07:35: 307.000, +21k). Top khác: **Reel 87 page 39 = 3.600** (từ 3.500 — chưa vượt 5.000) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · **Reel 72 page 24 = 1.000** (từ 637) · Reel 50 = 903 · Reel 96 = 831.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue vẫn 48 REUP PENDING (17/12 — luồng reup, ngoài lượt này).

### 11:33/17/12 — Lượt automation 2 giờ (nhiều reel mới từ reup 17/12)
- 48 page ACTIVE → 5 subagent → **132 reel**, **36 reel mới** (#98–133: reel reup 17/12, view 0–83 — pages 1–9, 11–13, 15–16, 19–21…40), 0 page lỗi. Page 9 có reel mới xuất hiện giữa lúc đo → subagent chạy lại riêng `tempt/measure-1-10-page9.json` (5 reel) → gộp file khi ghi. `scripts/apply-measure.js --ts "2026-12-17 11:35:00"` (1 lần, 6 file) → thêm Reel ID 98–133 (kèm công thức), append `Stats` ID 1693–1824 (dòng 1694–1825), đọc lại khớp, DATE_TIME canh phải. Reel rows = 133.
- **Reel 82 (page 34 Kortney Dale, ✅) = 334.000 view** (09:35: 328.000, +6k — đang chậm lại). Top khác: **Reel 87 page 39 = 3.600** (đứng yên — chưa vượt 5.000) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.100 · Reel 50 = 903 · Reel 96 = 831.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 13 REUP PENDING (reup 17/12 đang chạy — luồng reup, ngoài lượt này; trước lượt là 15).

### 12:00–12:30/17/12 — Reup hằng ngày 48 page (manual) — 47/48 DONE, page 17 lỗi "Meta nuốt lệnh đăng"
- **Chuẩn bị**: 48 page ACTIVE → 48 job REUP PENDING (ID 75–122, trigger 00:04:19); `make-reup-captions.js` 48/48 sạch (hook=true, bad2=0); launch 3 profile MateLogin: Hoàn Vi Đái **54374**, Võ Thanh Yến **60353**, Chiêm Quốc Trường **55109**; Chrome Huy Hoàng **9333**.
- **Chạy 4 lô + bù** (≤5 subagent): 1–10 (9333), 11–17/19/20 (54374), 21–30 (60353), 31–40 (55109), bù 1–10+41–49 (9333), retry 23/29 & 12/14/17.
- **Lỗi 1 — track sai (đã sửa)**: bản 16/12 leo lên ô cha rộng hơn ≥20px → trúng wrapper 517px → `RESET_NOT_EXACT` (page 1,3,9,14,17,23,29) hoặc `WINDOW_UNKNOWN` (page 2,5,10 do gợi ý 29.4s: selEl 498px mà cha 485px chênh <20px). **Sửa 17/12: `trackEl = selEl.parentElement`** (cha trực tiếp luôn 485px = track 30.08s; đã dựng lại DOM xác nhận cả kiểu gợi ý 23s lẫn 29.4s). Dry-test page 1,2: `trackW 473 · outSec 27.99/27.98 · zoomed=true`. Xong, các page fail chạy bù đều OK.
- **Lỗi 2 — Meta thỉnh thoảng "nuốt" lệnh đăng**: click `Đăng thước phim` → URL đổi sang `published_posts` nhưng danh sách không có bài (page 12 lần 1 11:02; page 14 lần 1 11:35; page 17 cả 3 lần 11:40/11:52/12:09). Đã kiểm chứng không có bài bằng 3 nguồn: Business Suite "Đã đăng", public reels (`measure-reels` vẫn đúng 3 reel cũ), các tab Bản nháp/Đã lên lịch/Sắp hết hạn. 12 & 14 đăng lại 1 lần → OK. **Page 17: 3 lần fail → DỪNG, giữ PENDING #91, không đăng lần 4 — chờ anh quyết.**
- **Kết quả (main tự verify `data/via/verify-<id>.json`)**: 47 page có **đúng 1 dòng 17 Tháng 12** (0:27–0:28; page 3/16/45: 0:25/0:18/0:25), 0 dòng trùng; Queue: 47 DONE + 1 PENDING (#91 page 17); job 16/12/15/12 & POST/STORY/LINK nguyên vẹn.
- **Fix phụ**: (a) `run-reup-batch.js` ghi DONE trước đây PUT D:G → xoá cột F `REQUESTED_AT`; đã sửa chỉ PUT D (+H, I:J) và khôi phục F=`2026-12-17 00:04:19` cho 48 job 17/12; (b) lô bù 9333 run1 chết `LOI: fetch failed` khi PUT Queue page 9 → bài page 9 đã đăng 11:35:28 + verify OK nhưng job #83 còn PENDING; đã tự ghi #83 DONE 11:38:10 + NOTE sec 28.02; (c) cập nhật rules/reup.md 2b, skills/reup-video, agents/reup, LESSON.
- **Page 17 sau đó**: thử thêm (11:52, 12:09, 12:34 nguồn gốc 0:31 + 12:47 nguồn khác 0:28 nhờ thêm `--srcdur`) → **tổng 5 lần bấm Đăng đều không tạo ra bài** (Đã đăng / reels công khai / Bản nháp / Đã lên lịch / Sắp hết hạn đều trống; UI không báo lỗi) → **DỪNG, không thử tiếp**; nghi Meta chặn đăng im lặng riêng page 17 (không phụ thuộc nguồn video/cắt/caption — 47 page khác cùng script OK). Anh chốt để mai reup lại → đánh **#91 (page 17) ERROR** kèm lý do (để `dailyReupMissingPages` không coi là đã phủ). ⚠️ Lúc thao tác bị lệch 1 dòng (do vừa có job mới chèn) → tạm làm #90 (page 16) thành ERROR và trigger xếp thêm #123 (REUP 16) — đã khôi phục **#90 DONE**, xoá **#123** thừa; rà lại: REUP 17/12 = 47 DONE + 1 ERROR (#91 page 17).

### 13:33/17/12 — Lượt automation 2 giờ (thêm 11 reel mới từ reup 17/12)
- 48 page ACTIVE → 5 subagent → **143 reel**, **11 reel mới** (#134–144: page 10, 14, 41–49 — reel reup 17/12), 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 13:35:00"` (1 lần, 5 file) → thêm Reel ID 134–144 (kèm công thức), append `Stats` ID 1825–1967 (dòng 1826–1968), đọc lại khớp, DATE_TIME canh phải. Reel rows = 144.
- **Reel 82 (page 34 Kortney Dale, ✅) = 336.000** (11:35: 334.000 — chậm lại). Top: **Reel 87 page 39 = 3.600** (đứng yên) · Reel 31 page 1 = 2.700 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · **Reel 127 page 34 (reup mới) = 1.500** (từ 83 — lên nhanh) · Reel 72 page 24 = 1.200 · Reel 50 = 903.
- Reel reup 17/12 đang lên view: page 48 235 · page 49 101 · page 23 117 · page 44 65 · page 42 50 · page 46 6. Còn page 3/26/35/36/45 new reel 0 view.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 1 REUP PENDING (#22 page 18 cũ) — luồng reup, ngoài lượt này.

### 15:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 15:35:00"` (1 lần, 5 file) → append `Stats` ID 1968–2110 (dòng 1969–2111), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 339.000** (13:35: 336.000, +3k). Top: **Reel 87 page 39 = 3.700** (từ 3.600 — chưa vượt 5.000) · Reel 31 page 1 = 2.700 · **Reel 127 page 34 (reup 17/12) = 2.400** (từ 1.500) · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · **Reel 130 page 37 (reup 17/12) = 1.200** (từ 385).
- Reel reup 17/12 đang lên: page 23 485 · page 49 412 · page 1 402 · page 24 364 · page 41 280 · page 23? … page 42 297 · page 4 304 · page 44 145 · page 16 274 · page 6 117 …
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 1 REUP PENDING (#22 page 18 cũ).

### 17:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 17:35:00"` (1 lần, 5 file) → append `Stats` ID 2111–2253 (dòng 2112–2254), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 342.000** (15:35: 339.000, +3k). Top: **Reel 87 page 39 = 3.700** (đứng yên — chưa vượt 5.000) · Reel 31 page 1 = 2.700 · **Reel 127 page 34 (reup 17/12) = 2.600** (từ 2.400) · **Reel 130 page 37 (reup 17/12) = 2.400** (từ 1.200) · Reel 29 page 19 = 1.800 · **Reel 116 page 23 (reup 17/12) = 1.600** (từ 485) · Reel 86 page 38 = 1.500.
- Reel reup 17/12 khác: page 39 #132 554 · page 24 #117 501 · page 33 #126 495 · page 40 #133 415 · page 1 #98 461 · page 4 #101 381 · page 7 #104 284 · page 5 #102 281 · page 9 #106 280 · page 16 #111 277 · page 22 #115 241 · page 48 #143 237 · page 30 #123 256.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 1 REUP PENDING (#22 page 18 cũ).

### 19:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 19:35:00"` (1 lần, 5 file) → append `Stats` ID 2254–2396 (dòng 2255–2397), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 345.000** (17:35: 342.000, +3k). Top: **Reel 87 page 39 = 3.700** (đứng yên — chưa vượt 5.000) · Reel 31 page 1 = 2.700 · **Reel 130 page 37 (reup 17/12) = 2.700** (từ 2.400) · **Reel 127 page 34 (reup) = 2.600** · **Reel 116 page 23 (reup) = 2.100** (từ 1.600) · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 1 REUP PENDING (#22 page 18 cũ).
- ⚠️ **Cảnh báo cho anh — giới hạn 10.000 dòng của công thức `Reel`**: `Stats` đã tới dòng **2397** (từ 352 hôm 15/12 → +~1.000 dòng/ngày do 48 page + reel reup mới; 143 dòng/lượt × 12 lượt/ngày ≈ 1.700/ngày). Công thức `Reel` (D/F) chỉ quét `Stats!$C$2:$C$10000` → khoảng **~4–5 ngày nữa** (≈ 22–24/12) sẽ vượt, khi đó VIEW các reel mới sẽ không cập nhật. Cách sửa: nâng range công thức lên `$C$2:$C$100000` (sửa `SheetSchema`/`setReelFormulas` + chạy lại) hoặc dọn `Stats` cũ (JobCleanup đang giữ 30 ngày — không đủ). Em chờ anh quyết.

### 21:33/17/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 21:35:00"` (1 lần, 5 file) → append `Stats` ID 2397–2539 (dòng 2398–2540), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 349.000** (19:35: 345.000, +4k). Top: **Reel 87 page 39 = 3.700** (đứng yên — chưa vượt 5.000) · **Reel 130 page 37 (reup 17/12) = 2.800** (từ 2.700) · Reel 31 page 1 = 2.700 · **Reel 127 page 34 (reup) = 2.700** (từ 2.600) · **Reel 116 page 23 (reup) = 2.100** · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500.
- Reel reup 17/12 khác: page 39 #132 1.500 (từ 868 — lên nhanh) · page 24 #117 731 · page 4 #101 627 · page 1 #98 572 · page 33 #126 530 · page 40 #133 505 · page 49 #144 451.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 1 REUP PENDING (#22 page 18 cũ). `Stats` hiện 2.540 dòng (nhắc anh vụ ngưỡng 10.000 dòng công thức Reel ở mục 19:33).

### 23:33/17/12 — Lượt automation 2 giờ (cuối ngày 17/12)
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-17 23:35:00"` (1 lần, 5 file) → append `Stats` ID 2540–2682 (dòng 2541–2683), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 351.000** (21:35: 349.000, +2k). Top: **Reel 87 page 39 = 3.700** (đứng yên — chưa vượt 5.000) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · **Reel 132 page 39 (reup) = 2.100** (từ 1.500) · Reel 29 page 19 = 1.800.
- Reel reup khác: page 24 #117 785 · page 1 #98 747 (từ 572) · page 4 #101 637 · page 5 #102 294 · page 40 #133 514 · page 41 #136 407.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue còn 1 REUP PENDING (#22 page 18 cũ). `Stats` hiện 2.683 dòng (nhắc anh vụ ngưỡng 10.000 dòng công thức Reel — xem mục 19:33).

### 01:33/18/12 — Lượt automation 2 giờ (đầu ngày 18/12)
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 01:35:00"` (1 lần, 5 file) → append `Stats` ID 2683–2825 (dòng 2684–2826), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 353.000** (23:35: 351.000, +2k). Top: **Reel 87 page 39 = 3.700** (đứng yên) · **Reel 132 page 39 (reup 17/12) = 3.100** (từ 2.100 — lên nhanh, sắp chạm 5.000) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800.
- Reel reup khác: page 1 #98 849 · page 24 #117 825 · page 4 #101 637 · page 40 #133 515 · page 41 #136 490 · page 49 #144 456 · page 9 #106 285.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 trigger xếp 00:04 — luồng reup, ngoài lượt này). `Stats` hiện 2.826 dòng (nhắc anh vụ ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12).

### 03:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 03:35:00"` (1 lần, 5 file) → append `Stats` ID 2826–2968 (dòng 2827–2969), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 355.000** (01:35: 353.000, +2k). Top: **Reel 132 page 39 (reup 17/12) = 3.900** (từ 3.100 — sát ngưỡng 5.000) · **Reel 87 page 39 = 3.700** (đứng yên) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800.
- Reel reup khác: page 1 #98 889 · page 24 #117 841 · page 4 #101 642 · page 41 #136 559 · page 40 #133 525 · page 49 #144 456 · page 5 #102 305.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 — luồng reup, ngoài lượt này). `Stats` hiện 2.969 dòng (nhắc anh vụ ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12).

### 05:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 05:35:00"` (1 lần, 5 file) → append `Stats` ID 2969–3111 (dòng 2970–3112), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 357.000** (03:35: 355.000, +2k). Top: **Reel 132 page 39 (reup 17/12) = 4.300** (từ 3.900 — sát ngưỡng 5.000) · **Reel 87 page 39 = 3.700** (đứng yên) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800.
- Reel reup khác: page 1 #98 895 · page 24 #117 850 · page 4 #101 643 · page 41 #136 638 (từ 559) · page 5 #102 313 · page 40 #133 527.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 — luồng reup, ngoài lượt này). `Stats` hiện 3.112 dòng (nhắc anh vụ ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12).

### 07:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 07:35:00"` (1 lần, 5 file) → append `Stats` ID 3112–3254 (dòng 3113–3255), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 359.000** (05:35: 357.000, +2k). Top: **Reel 132 page 39 (reup 17/12) = 4.300** (đứng yên) · **Reel 87 page 39 = 3.700** (đứng yên) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800.
- Reel reup khác: page 1 #98 899 · page 24 #117 851 · page 41 #136 677 (từ 638) · page 4 #101 643 · page 40 #133 527 · page 5 #102 317.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 — luồng reup, ngoài lượt này). `Stats` hiện 3.255 dòng (nhắc anh vụ ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12).

### 09:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 09:35:00"` (1 lần, 5 file) → append `Stats` ID 3255–3397 (dòng 3256–3398), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 361.000** (07:35: 359.000, +2k). Top: **Reel 132 page 39 (reup 17/12) = 4.300** (đứng yên) · **Reel 87 page 39 = 3.700** (đứng yên) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800.
- Reel reup khác: page 41 #136 713 (từ 677) · page 1 #98 899 · page 24 #117 852 · page 4 #101 644.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 — luồng reup, ngoài lượt này). `Stats` hiện 3.398 dòng (nhắc anh ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12). (Đầu lượt MCP sheets timeout 1 lần — gọi lại OK.)

### 11:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 11:35:00"` (1 lần, 5 file) → append `Stats` ID 3398–3540 (dòng 3399–3541), đọc lại khớp, DATE_TIME canh phải.
- **Reel 82 (page 34 Kortney Dale, ✅) = 361.000** (đứng yên). Top: **Reel 132 page 39 (reup 17/12) = 4.300** (đứng yên) · **Reel 87 page 39 = 3.700** (đứng yên) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800.
- Reel reup khác: page 41 #136 765 (từ 713) · page 1 #98 899 (đứng yên) · page 24 #117 856 (đứng yên).
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 — luồng reup, ngoài lượt này). `Stats` hiện 3.541 dòng (nhắc anh ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12).

### 11:53/18/12 — Chạy tay theo lệnh anh (tạm ngắt lịch → chạy → tạo lại lịch)
- Tạm **pause** automation `aut_27e411b46001zNJenClTnvVFI5` lúc 11:53, chạy lượt thống kê thủ công (5 subagent, 48 page ACTIVE) → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 11:55:00"` (1 lần, 5 file) → append `Stats` ID 3541–3683 (dòng 3542–3684), đọc lại khớp, DATE_TIME canh phải.
- Top: Reel 82 (page 34, ✅) = 361.000 (đứng yên) · Reel 132 page 39 = 4.300 (đứng yên) · Reel 87 page 39 = 3.700 · Reel 130 page 37 = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 = 2.700. Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link.
- **Bật lại lịch** (`resume`, active, cron `33 1-23/2 * * *` tz Asia/Ho_Chi_Minh) → nextDueAt **13:33 18/12**. Queue: 48 REUP PENDING (18/12 — ngoài lượt này). `Stats` hiện 3.684 dòng.

### 13:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **143 reel**, 0 reel mới, 0 page lỗi. `scripts/apply-measure.js --ts "2026-12-18 13:35:00"` (1 lần, 5 file) → append `Stats` ID 3684–3826 (dòng 3685–3827), đọc lại khớp 143/143, DATE_TIME canh phải (script vẫn in "LỆCH" do so serial với chuỗi — bỏ qua, serial 46374.56597 = 13:35:00). Reel rows = 144 (ID 1–144 liền mạch, VIEW trống 0).
- **Reel 82 (page 34 Kortney Dale, ✅) = 362.000** (11:55: 361.000, +1k). Top: **Reel 132 page 39 (reup 17/12) = 4.400** (từ 4.300 — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** (đứng yên) · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.100 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500.
- Reel reup khác: page 24 #117 856 · page 48 #96 840 · page 41 #136 792 · page 40 #133 734 · page 30 #123 713 · page 4 #101 644 · page 38 #86 1.500.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING (daily reup 18/12 — luồng reup, ngoài lượt này), LINK #74 DONE + STORY #73 DONE. `Stats` hiện 3.827 dòng (nhắc anh ngưỡng 10.000 dòng công thức Reel — mục 19:33 17/12).

### 15:33/18/12 — Lượt automation 2 giờ (có 20 reel mới từ reup 18/12)
- 48 page ACTIVE → 5 subagent → **155 reel**, **20 reel mới** (#145–164: page 1–6, 8, 9, 11–15, 19, 21–23, 32, 41, 42 — reel reup 18/12 vừa đăng, view 0–100), 0 page lỗi. ⚠️ Cổng 9333 nghẽn đầu lượt (5 subagent cùng lúc + mạng chập chờn 15:35–15:41) → **17 page** (5–8, 12–16, 32–35, 43–46) lần chạy chính trả `reels: []` im lặng (bug `if (!data.ids)` không bắt mảng rỗng) → subagent chạy lại riêng từng page (file phụ `measure-<lô>-<page>.json`), gộp 22 file thành 1 file 155 reel rồi mới ghi. `scripts/apply-measure.js --files tempt/measure-all-1533.json --ts "2026-12-18 15:35:00"` (1 lần) → thêm `Reel` **#145–164** (dòng 146–165, kèm công thức D/F/G), append `Stats` **ID 3827–3981** (dòng 3828–3982), đọc lại khớp 155/155, DATE_TIME canh phải. Reel rows = 164 (ID 1–164 liền mạch, VIEW trống 0).
- **Reel 82 (page 34 Kortney Dale, ✅) = 362.000** (đứng yên). Top: **Reel 132 page 39 (reup 17/12) = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 (reup) = 2.800 · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · **Reel 116 page 23 (reup) = 2.200** (từ 2.100) · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: **34 REUP PENDING** (daily reup 18/12 đang chạy — 13:33 là 48, đã DONE thêm 14 job trong giờ), LINK #74 DONE + STORY #73 DONE. `Stats` hiện **3.982 dòng** (trần 10.000 của công thức `Reel` → còn ~2–3 ngày).
- ⚠️ Lúc dọn `tempt/` lỡ tay xoá `verify-25-run3-fail.json` của luồng reup (file tạm verify, không phải dữ liệu Sheet).

### 17:33/18/12 — Lượt automation 2 giờ (reup 18/12 đã phủ gần hết page)
- 48 page ACTIVE → 5 subagent → **180 reel**, **26 reel mới** (#165–190: page 10, 16, 20, 24–31, 33–40, 43–49 — reel reup 18/12, view 0–288), 0 page lỗi, không page nào rỗng (lần này cổng 9333 chạy êm, 5 file chính đủ). `scripts/apply-measure.js --files tempt/measure-*.json --ts "2026-12-18 17:35:00"` (1 lần) → thêm `Reel` **#165–190** (dòng 166–191, kèm công thức D/F/G), append `Stats` **ID 3982–4161** (dòng 3983–4162), đọc lại khớp 180/180, DATE_TIME canh phải. Reel rows = **190** (ID 1–190 liền mạch, VIEW trống 0).
- **Reel 82 (page 34, ✅) = 362.000** (đứng yên). Top: **Reel 132 page 39 (reup 17/12) = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · **Reel 130 page 37 (reup) = 2.900** (từ 2.800) · Reel 31 page 1 = 2.700 · Reel 127 page 34 (reup) = 2.700 · Reel 116 page 23 (reup) = 2.200 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · Reel 50 page 1 = 909 · Reel 98 page 1 = 899 · Reel 117 page 24 = 856 · Reel 136 page 41 = 850.
- Reel reup 18/12 mới đã lên view: #177 page 34 (116) · #168 page 24 (71) · #189 page 48 (288) · #190 page 49 (242) · #185 page 44 (26) · #184 page 43 (1) … (đa số 0–15).
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: REUP DONE 132, còn **1 REUP PENDING (#123 page 17)** — luồng reup, ngoài lượt này. `Stats` hiện **4.162 dòng** (trần 10.000 của công thức `Reel` → còn ~2 ngày).

### 19:33/18/12 — Lượt automation 2 giờ
- 48 page ACTIVE → 5 subagent → **180 reel**, **0 reel mới**, 0 page lỗi (5 file chính đủ, không page rỗng). Dry-run `apply-measure.js` gặp `fetch failed` 1 lần (mạng chập chờn) → chạy lại dry OK rồi chạy thật 1 lần `--ts "2026-12-18 19:35:00"` → append `Stats` **ID 4162–4341** (dòng 4163–4342), đọc lại khớp 180/180, DATE_TIME canh phải. `Reel` 190 dòng (ID 1–190 liền mạch, VIEW trống 0).
- **Reel 82 (page 34, ✅) = 363.000** (từ 362.000). Top: **Reel 132 page 39 (reup 17/12) = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · **Reel 130 page 37 (reup) = 2.900** · **Reel 127 page 34 (reup) = 2.800** (từ 2.700) · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · Reel 50 page 1 = 912 · Reel 98 page 1 = 902 · Reel 136 page 41 = 870 · Reel 117 page 24 = 856.
- Reel reup 18/12 đang lên view: #177 page 34 = **461** (từ 116) · #189 page 48 = 294 · #183 page 40 = 281 · #176 page 33 = 267 · #190 page 49 = 266 · #180 page 37 = 227 · #185 page 44 = 214 · #168 page 24 = 211.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue y lượt trước: REUP DONE 132, **1 REUP PENDING (#123 page 17)**. `Stats` hiện **4.342 dòng** (trần 10.000 của công thức `Reel` → còn ~2 ngày).

### 21:33/18/12 — Lượt automation 2 giờ (cổng 9333 nghẽn nặng: 13 page rỗng phải chạy lại)
- 48 page ACTIVE → 5 subagent → **180 reel**, **0 reel mới**, 0 page lỗi thật. ⚠️ Giờ này cổng 9333 nghẽn nặng (nhiều tab của luồng khác ai-label/reup + 5 subagent, có lúc ~40 tab) → **13 page** (1, 3, 11, 13, 16, 21, 23, 30, 31, 33, 36, 41, 43) lần chạy chính trả `reels: []`/lỗi `chrome-error://chromewebdata` → subagent chạy lại riêng từng page (có page 1–3 lần, ~21:42–21:53), gộp **18 file** thành `measure-all-2135.json` (48 page / 180 reel) rồi mới ghi. `scripts/apply-measure.js --files tempt/measure-all-2135.json --ts "2026-12-18 21:35:00"` (1 lần) → append `Stats` **ID 4342–4521** (dòng 4343–4522), đọc lại khớp 180/180, DATE_TIME canh phải. `Reel` 190 dòng (ID 1–190 liền mạch, VIEW trống 0). Lượt kéo dài ~25 phút (21:33 → 21:57).
- **Reel 82 (page 34, ✅) = 364.000** (từ 363.000). Top: **Reel 132 page 39 (reup 17/12) = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · **Reel 177 page 34 (reup 18/12) = 1.100** (từ 461 — lên nhanh) · Reel 50 page 1 = 914 · Reel 98 page 1 = 904 · Reel 136 page 41 = 889.
- Reel reup 18/12 khác: #183 page 40 = 310 · #189 page 48 = 300 · #176 page 33 = 283 · #190 page 49 = 275 · #173 page 29 = 273 · #168 page 24 = 262 · #180 page 37 = 242 · #185 page 44 = 217.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue y lượt trước: REUP DONE 132, **1 REUP PENDING (#123 page 17)**. `Stats` hiện **4.522 dòng** (trần 10.000 của công thức `Reel` → còn ~1,5–2 ngày).

### 22:00–22:20/18/12 — Nâng range công thức Reel lên 100.000 + JobCleanup dọn Stats 5 ngày (anh yêu cầu)
- **Công thức `Reel` (D/F)**: `Stats!$C$2:$C$10000` → **`$C$2:$C$100000`** (D/E tương ứng) trong `scripts/apply-measure.js` (áp cho reel mới) + `tempt/v3-set-reel-formulas.js` (đặt lại toàn bộ). Chạy lại script: `Reel!D2:D191`, `F2:F191`, `G2:G191` → 200 OK. Đọc lại MCP `read-formulas` (D2/F2/D191/F191) thấy đúng `$C$2:$C$100000`; `read-values`: 190 dòng, VIEW trống 0, top giữ nguyên (#82 364.000 ✅ · #132 4.400 · #87 3.700 · #130 2.900…).
- **JobCleanup / `pruneOldData`**: Stats 30 → **5 ngày** (Queue 3 ngày giữ nguyên). Đưa số ngày vào config `CLEANUP_KEEP_DAYS_QUEUE` = 3 / `CLEANUP_KEEP_DAYS_STATS` = 5 (`Config.gs`, NOTE ở `Settings.gs`); sửa comment `MenuJobs.gs`. `clasp push -f` OK (Dashboard.gs không đổi).
- **Test thật `pruneOldData()`**: thêm tạm route `?api=admin-cleanup` trong `Dashboard.gs` → push → deploy **v38** → gọi URL (client timeout ~30s nhưng server chạy xong) → gỡ route → push → deploy **v39**; kiểm chứng `?api=debug` 200 (total 1.740ms). Kết quả (đọc lại Sheet): **Queue 164 → 145 dòng** (xoá 19 job REUP DONE cũ, còn min ID 25); **Stats 4.521 → 4.501 dòng** (xoá 20 dòng cũ ID 1–20; còn ID 21–4521 ở dòng 2–4502, liền mạch, dòng đầu `2026-12-14 00:00:43`). `pruneOldData` chạy đúng, không lỗi.
- ⚠️ **Hệ quả**: **Reel #3 (page 1, reel 1842239443360398)** chỉ có dòng Stats cũ (đã bị dọn) → `VIEW`/`LAST_STATIS_AT` nay trống (1 reel trống VIEW duy nhất); từ nay reel không có dòng Stats trong 5 ngày sẽ mất VIEW (bình thường với reel cũ; trigger chỉ xét `N(D)>5000`).
- Cập nhật docs: `README.md`, `docs/TOOL-DESIGN.md`, `docs/privacy.html`, `docs/data-deletion.html`, `.opencode/AGENTS.md`, `rules/thong-ke.md`, `rules/sheet-mcp.md`.

### 23:33/18/12 — Lượt automation 2 giờ (lượt đầu sau khi dọn Stats 5 ngày + nâng range 100.000)
- 48 page ACTIVE → 5 subagent → **180 reel**, **0 reel mới**, 0 page lỗi (page 28 rỗng lần đầu do cổng nghẽn → chạy lại riêng, gộp 6 file → `measure-all-2335.json`). `scripts/apply-measure.js --ts "2026-12-18 23:35:00"` (1 lần) → append `Stats` **ID 4522–4701** (dòng 4503–4682 — sau dọn: dòng = ID − 19), đọc lại khớp 180/180, DATE_TIME canh phải. `Reel` 190 dòng (ID 1–190 liền mạch; VIEW trống **1** = **Reel #3 page 1** — đúng dự kiến vì Stats cũ của reel này đã bị dọn).
- **Reel 82 (page 34, ✅) = 364.000** (đứng yên). Top: **Reel 132 page 39 = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · **Reel 177 page 34 (reup 18/12) = 1.300** (từ 1.100) · Reel 72 page 24 = 1.200 · Reel 136 page 41 = 920.
- Reel reup 18/12 khác: #183 page 40 = 350 · #189 page 48 = 305 · #168 page 24 = 293 · #176 page 33 = 291 · #190 page 49 = 279 · #173 page 29 = 274 · #180 page 37 = 243 · #185 page 44 = 218 · #175 page 31 = 173 · #174 page 30 = 125.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue y lượt trước: REUP DONE 113, **1 REUP PENDING (#123 page 17)**; LINK #74 DONE + STORY #73 DONE. `Stats` hiện **4.681 dòng** (dòng cuối 4682).
- Ghi chú nhỏ: subagent 1–10 lỡ gọi `--help` → script chạy full 48 page (không `--out`), đã kill ngay + đóng 1 tab mồ côi page 14; không ảnh hưởng kết quả.

### 01:33/19/12 — Lượt automation 2 giờ (đầu ngày 19/12)
- 48 page ACTIVE → 5 subagent → **180 reel**, **0 reel mới**, 0 page lỗi (5 file chính đủ, không page rỗng). `scripts/apply-measure.js --ts "2026-12-19 01:35:00"` (1 lần) → append `Stats` **ID 4702–4881** (dòng 4683–4862), đọc lại khớp 180/180, DATE_TIME canh phải. `Reel` 190 dòng (ID 1–190 liền mạch; VIEW trống 1 = Reel #3 page 1 như cũ).
- **Reel 82 (page 34, ✅) = 365.000** (từ 364.000). Top: **Reel 132 page 39 (reup 17/12) = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · Reel 86 page 38 = 1.500 · **Reel 177 page 34 (reup 18/12) = 1.400** (từ 1.300) · Reel 72 page 24 = 1.200 · Reel 136 page 41 = 954. Reel 16 page 8 (LINKED) 3 → 4.
- Reel reup 18/12 khác: #183 page 40 = 396 · #189 page 48 = 311 · #168 page 24 = 308 · #176 page 33 = 296 · #173 page 29 = 289 · #190 page 49 = 282 · #180 page 37 = 248.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: **48 REUP PENDING ngày 19/12** (trigger xếp 00:04, luồng reup — ngoài lượt này), REUP DONE 113; LINK #74 DONE + STORY #73 DONE. `Stats`: 4.861 dòng dữ liệu (dòng cuối 4862).

### 12:15/19/12 — Chạy tay theo lệnh anh (ngắt lịch → mở Chrome → chạy → tạo lại lịch)
- **Chrome via Huy Hoàng 9333 chết** (0 tiến trình chrome, ECONNREFUSED — máy/server restart lúc ~12:11; lượt automation chạy trễ 12:11 bị kẹt) → rule dừng, không tự mở. Anh nhắn "Tự mở đi em" → mở `C:\Users\PC\Downloads\MMO\data\chrome-auto` profile `Profile 1` ("Work") + `--remote-debugging-port=9333` (một chuỗi argument có quote) → 9333 OK (Chrome 159.0.8154.108), tab FB/Business Suite khôi phục, FB đã đăng nhập.
- **Automation `aut_27e411b46001zNJenClTnvVFI5`**: pause 12:12 → sau khi chạy xong **resume** (~12:23) → active, nextDueAt **13:33 19/12**.
- 48 page ACTIVE → 5 subagent → **175 reel**, 0 reel mới, **1 page lỗi thật**. `apply-measure.js --ts "2026-12-19 12:15:00"` (1 lần) → append `Stats` **ID 4882–5056** (dòng 4843–5017 — 03:00 cleanup Stats 5 ngày đã dọn thêm → dòng = ID − 39), đọc lại khớp 175/175, DATE_TIME canh phải. `Reel` 190 dòng (VIEW trống 1 = Reel #3 page 1).
- ⚠️ **Page 16 (Else Pearlene, 1542857018905130) — trang báo "Bạn hiện không xem được nội dung này"** (không redirect sang id mới); retry 3 lần + thử URL trần/`/<id>`/`<id>/reels/` + verify đều vậy (ảnh `verify-16.png`, `verify-16-profile.png`). Lượt 01:35 vẫn đo được 5 reel → bị hạn chế/xoá trong khoảng 01:35→12:16. **Page 16 vẫn `ACTIVE` trong tab Page** — chờ anh xem lại (đã báo anh).
- **Reel 82 (page 34, ✅) = 367.000** (từ 365.000). Top: **Reel 132 page 39 = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · **Reel 136 page 41 = 1.600** (từ 954) · **Reel 177 page 34 (reup 18/12) = 1.600** (từ 1.400) · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200. Reel 145 page 1 = **984**; Reel 167 page 20 = **226** (từ 81); Reel 166 page 16 giữ 128 (không đo được page 16).
- Reel reup 18/12 khác: #183 page 40 = 532 (từ 396) · #168 page 24 = 329 · #189 page 48 = 320 · #173 page 29 = 298 · #176 page 33 = 298 · #190 page 49 = 284.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: 48 REUP PENDING ngày 19/12 (chưa chạy — Chrome mới mở lại), REUP DONE 113.
- ⚠️ Lúc đọc `Local State` Chrome lỡ in tên profile có số điện thoại → nhắc: **không in Local State/info_cache** lần sau.

### 14:15/19/12 — Chạy bù theo nhắc của anh (lịch lại bị paused → resume → chạy tay)
- **Anh báo 14:09** "Bật lịch hẹn chưa sao 1h30 chưa thấy chạy?": kiểm tra thấy automation **`paused`** (dù resume 12:23 báo active; 13:33 không chạy — nghi server restart giữa chừng làm mất trạng thái resume) → **resume lại 14:09** → active, nextDueAt **15:33**. ⚠️ cần kiểm tra lại `automation.list` các lượt sau xem có bị paused lại không.
- Chạy bù tay 14:15: 48 page ACTIVE → 5 subagent → **204 reel** (mỗi page 4 reel — có reel reup 19/12 ở đầu; trừ page 16 chặn), **0 reel mới** (13:26 luồng khác đã đo & thêm **Reel #191–236** = 46 reel reup 19/12 + `Stats` 5057–5257 → `Reel` giờ **236 dòng**). `apply-measure.js --files tempt/measure-all-1415.json --ts "2026-12-19 14:15:00"` (1 lần) → append `Stats` **ID 5258–5461** (dòng 5219–5422), đọc lại khớp 204/204, DATE_TIME canh phải. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- ⚠️ **Page 16 (Else Pearlene)**: vẫn bị chặn "Bạn hiện không xem được nội dung này" (lần 3 liên tiếp 12:15 → 14:15; 01:35 vẫn bình thường). Page vẫn `ACTIVE` trong tab Page.
- ⚠️ **Page 27 (Suzanna Marian)** — Chrome 9333 có thông báo **"Chúng tôi đã đình chỉ Trang của bạn — Suzanna Marian — 19 tháng 12, 2026"** (subagent 31–40 thấy trên chuông Chrome). Lần đo chính của lô 21–30 page 27 trả rỗng 2 lần rồi chạy lại lần 3 OK (0/14/200/313 — khớp 13:22). **Page 27 vẫn `ACTIVE` trong Page** — báo anh xem lại.
- **Reel 82 (page 34, ✅) = 367.000** (đứng yên). Top: **Reel 132 page 39 = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · **Reel 136 page 41 = 1.800** (từ 1.600) · Reel 177 page 34 (reup 18/12) = 1.600 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · Reel 160 page 22 = 1.000 · Reel 145 page 1 = 985.
- Reel reup 19/12 mới (#191–236, 46 reel) đang lên: #197 page 7 = 161 · #227 page 40 = 140 · #210 page 23 = 117 · #226 page 39 = 114 · #221 page 34 = 103 · #199 page 9 = 71 · #228 page 41 = 63 · #211 page 24 = 54 · #229 page 42 = 49 · #191 page 1 = 47 · #212 page 25 = 43 · #218 page 31 = 43 · #194 page 4 = 43; đa số 0–10.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: REUP DONE 159, **2 REUP PENDING** (reup 19/12 còn 2), LINK #74 DONE + STORY #73 DONE.

### 12:30–15:05/19/12 — Reup 19/12 (46/48) + gắn nhãn AI 46 reel mới + gỡ lỗi cookie/UI2/page 27
- **Reup 19/12 — 46/48 page OK** (4 subagent `reup` theo via, dùng cờ mới **`--no-queue`** của `run-reup-batch.js` — subagent không ghi Queue, chỉ chạy + verify + marker `done-<id>.json`): Huy Hoàng 9333 19/19 (1–10, 41–49); Chiêm Quốc Trường 53557 10/10 (31–40); Võ Thanh Yến 54137 10/10 (21–30; #21 lỗi `NO_DURATION` lần đầu → chạy lại 1 lần OK); Hoàn Vi Đái 52049 7/9 (11–15, 19, 20; #11 retry 1 lần OK).
- **FAIL 16, 17**: page 16 bị chặn ("Bạn hiện không xem được nội dung này") — thử lại 13:09 với gốc 0:21, bấm Đăng 1 lần, không lên; page 17 Meta nuốt lệnh đăng 2 lần (12:43, 13:05) → không có bài.
- **Queue chốt (main) 13:19**: 46 job REUP → `DONE` + `FINISHED_AT 13:19:26` + `NOTE {sec, src, link}`; đọc lại: REUP DONE 159, PENDING 2 (**#186 page 16**, **#123 page 17**) — đã ghi ERROR 2 job đó. Trigger 5' gửi 1 list Telegram theo ID giảm dần.
- **Đo + ghi reel mới**: `measure-reels --pages 1-15,19-49` → `apply-measure --ts "2026-12-19 13:26:00"` → thêm **Reel #191–236** (46 reel reup 19/12) + 201 dòng Stats (từ ID 5057).
- **Gắn nhãn AI 46 reel vừa reup** (`via-ai-label.js` 13:24–14:05): **33 reel bật + Lưu + verify OK, tất cả đều có chữ "Nội dung AI" trên reel**; **8 reel "đã bật sẵn" (skip) → không có chữ** (Meta tự phát hiện, khoá công tắc, menu-only "Có khả năng tạo bằng AI"); 5 lỗi (p27, p35, p37, p39, p40).
- **Gỡ lỗi**:
  - **Cookie consent modal** bật lên sau khi Chrome mở lại 12:11 → che dialog, chặn click → `SAVE_TIMEOUT`/`NO_ACC`/`SWITCH_TIMEOUT`. Đã bấm "Từ chối cookie không bắt buộc" + thêm `dismissCookie` vào SWITCH_PREP_JS/REEL_JS/VERIFY_JS.
  - p37, p40 → sau đó đã ON; chip-sweep **CÓ chữ "Nội dung AI"** ✓; p39 → bật lại 14:15 OK (chip CÓ) ✓.
  - **p35 (`1872079650768268`, UI2)**: "Đã hiểu" phải click chuột thật (CDP) mới đóng popup; "Tiếp" → "Cài đặt thước phim" (cao hơn viewport 1280x665) → **wheel-scroll** xuống mới thấy nút "Lưu" → click thật → "Đang đăng" → "Đã chia sẻ bài viết của bạn với EVERYONE" → reload: **chip "Nội dung AI · Camara Lisbeth · Âm thanh gốc"** ✓ (script `tempt/ui2-p35-save.js`).
  - **p27 (`1188535296993212`)**: SAVE_TIMEOUT — page 27 bị Meta đình chỉ → reel không truy cập được (chip-sweep ERR).
- **Chip-sweep 46 reel mới 19/12**: **37 có chữ "Nội dung AI"** · **8 không chữ** (Meta khoá sẵn) · **1 lỗi** (page 27 bị đình chỉ).
- Tạm pause automation 13:20 (nhường 9333) — 14:09 luồng khác resume lại (next 15:33).

### 15:33/19/12 — Lượt automation 2 giờ (45 page ACTIVE — 16, 17, 27 đã STOPPED)
- Automation **tự chạy đúng 15:33** (sau resume 14:09). Anh đã đổi 16, 17, 27 → `STOPPED` (18, 50 `PAUSED`) → còn **45 page ACTIVE** → 5 subagent (lô 1–10; 11–15,19,20 = 7 page; 21–26,28–30 = 9 page; 31–40; 41–49) → **197 reel**, **0 reel mới**, 0 page lỗi thật. Page 31 và 41 lần đầu bị FB redirect `facebook.com/hacked-protection/details/?ids=…` → chạy lại riêng OK (file phụ) → gộp 7 file (`measure-all-1533.json`) rồi ghi.
- `scripts/apply-measure.js --ts "2026-12-19 15:35:00"` (1 lần) → append `Stats` **ID 5462–5658** (dòng 5423–5619), đọc lại khớp 197/197, DATE_TIME canh phải. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- **Reel 82 (page 34, ✅) = 367.000** (đứng yên). Top: **Reel 132 page 39 = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · **Reel 136 page 41 = 1.900** (từ 1.800) · Reel 29 page 19 = 1.800 · Reel 177 page 34 (reup 18/12) = 1.600 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · Reel 160 page 22 = 1.000 · Reel 145 page 1 = 985.
- Reel reup 19/12 (#191–236, 46 reel) đang lên nhanh: **#226 page 39 = 392** (từ 114) · #209 page 22 = 385 · #197 page 7 = 355 · #224 page 37 = 348 · #210 page 23 = 332 · #203 page 13 = 294 · #221 page 34 = 292 · #227 page 40 = 289 · #228 page 41 = 276 · #199 page 9 = 274 · #191 page 1 = 205 · #234 page 47 = 195 · #235 page 48 = 177.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue: REUP DONE 159, **2 REUP PENDING (#186 page 16, #123 page 17)** — 2 page đó đã STOPPED, job còn treo (luồng reup). LINK #74 DONE + STORY #73 DONE.
- ⚠️ **FB redirect `hacked-protection/details`** gặp 1 lần khi mở page 31 & page 41 (cảnh báo bảo mật tạm thời của phiên?) — chạy lại + verify đều bình thường; theo dõi tiếp.

### 17:33/19/12 — Lượt automation 2 giờ (45 page ACTIVE)
- Automation tự chạy đúng 17:33. 45 page ACTIVE → 5 subagent (lô 1–10; 11–15,19,20 = 7 page; 21–26,28–30 = 9 page; 31–40; 41–49) → **197 reel**, **0 reel mới**, 0 page lỗi (không page rỗng — không gặp lại `hacked-protection`). `apply-measure.js --ts "2026-12-19 17:35:00"` (1 lần) → append `Stats` **ID 5659–5855** (dòng 5620–5816), đọc lại khớp 197/197, DATE_TIME canh phải. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- **Reel 82 (page 34, ✅) = 368.000** (từ 367.000). Top: **Reel 132 page 39 = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · Reel 116 page 23 = 2.200 · **Reel 136 page 41 = 2.200** (từ 1.900) · Reel 29 page 19 = 1.800 · Reel 177 page 34 = 1.600 · Reel 86 page 38 = 1.500 · **Reel 221 page 34 (reup 19/12) = 1.400** (từ 292) · Reel 72 page 24 = 1.200 · Reel 160 page 22 = 1.000.
- Reel reup 19/12 (#191–236) đang lên nhanh: **#221 page 34 = 1.400** · #210 page 23 = 765 · #224 page 37 = 754 · #226 page 39 = 650 · #209 page 22 = 526 · #197 page 7 = 388 · #203 page 13 = 295 · #227 page 40 = 295 · #199 page 9 = 294 · #228 page 41 = 276 · #191 page 1 = 249 · #234 page 47 = 216 · #235 page 48 = 204 · #232 page 45 = 2.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue y lượt trước: REUP DONE 159, 2 REUP PENDING (#186 page 16, #123 page 17); LINK #74 DONE + STORY #73 DONE.

### 19:33/19/12 — Lượt automation 2 giờ (45 page ACTIVE)
- Automation tự chạy đúng 19:33. 45 page ACTIVE → 5 subagent (lô 1–10; 11–15,19,20 = 7 page; 21–26,28–30 = 9 page; 31–40; 41–49) → **197 reel**, **0 reel mới**, 0 page lỗi. `apply-measure.js --ts "2026-12-19 19:35:00"` (1 lần) → append `Stats` **ID 5856–6052** (dòng 5817–6013), đọc lại khớp 197/197, DATE_TIME canh phải. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- **Reel 82 (page 34, ✅) = 368.000** (đứng yên). Top: **Reel 132 page 39 = 4.400** (đứng yên — chưa vượt 5.000) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · **Reel 136 page 41 = 2.500** (từ 2.200) · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · Reel 177 page 34 = 1.600 · **Reel 221 page 34 (reup 19/12) = 1.600** (từ 1.400) · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200 · **Reel 224 page 37 = 1.200** (từ 754).
- Reel reup 19/12 (#191–236) đang lên mạnh: **#221 page 34 = 1.600** · **#224 page 37 = 1.200** · **#226 page 39 = 1.000** · #210 page 23 = 940 · #209 page 22 = 632 · #197 page 7 = 415 · #219 page 32 = 362 · #199 page 9 = 306 · #191 page 1 = 251 · #228 page 41 = 276 · #229 page 42 = 263 · #234 page 47 = 217 · #235 page 48 = 207.
- Không có reel 🟡 → không có job LINK/STORY PENDING → không gắn link. Queue y lượt trước: REUP DONE 159, 2 REUP PENDING (#186 page 16, #123 page 17); LINK #74 DONE + STORY #73 DONE.

### 21:33/19/12 — Lượt automation 2 giờ (45 page ACTIVE)
- Automation tự chạy đúng 21:33. 45 page ACTIVE → 5 subagent (lô 1–10; 11–15,19,20 = 7 page; 21–26,28–30 = 9 page; 31–40; 41–49) → **197 reel**, **0 reel mới**, 0 page lỗi. `apply-measure.js --ts "2026-12-19 21:35:00"` (1 lần) → append `Stats` **ID 6053–6249** (dòng 6014–6210), đọc lại khớp 197/197, DATE_TIME canh phải. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- **Reel 82 (page 34, ✅) = 368.000** (đứng yên). Top: **Reel 224 page 37 (reup 19/12) = 4.800** (từ 1.200 — nhảy mạnh, **SÁT NGƯỠNG**, chưa vượt 5.000) · **Reel 132 page 39 = 4.400** (đứng yên) · **Reel 87 page 39 = 3.700** · Reel 130 page 37 = 2.900 · **Reel 136 page 41 = 2.900** (từ 2.500) · Reel 127 page 34 = 2.800 · Reel 31 page 1 = 2.700 · **Reel 221 page 34 = 2.500** (từ 1.600) · Reel 116 page 23 = 2.200 · Reel 29 page 19 = 1.800 · Reel 177 page 34 = 1.600 · Reel 86 page 38 = 1.500 · Reel 72 page 24 = 1.200.
- Reel reup 19/12 (#191–236) đang lên mạnh: **#224 page 37 = 4.800** · #221 page 34 = 2.500 · #226 page 39 = 1.000 · **#236 page 49 = 981** (từ 299) · #210 page 23 = 958 · #209 page 22 = 640 · #219 page 32 = 472 · #197 page 7 = 439 · #199 page 9 = 314 · #227 page 40 = 305 · #191 page 1 = 255.
- Không có reel 🟡 (4.800 ≤ 5.000) → không có job LINK/STORY PENDING → không gắn link. ⚠️ **Reel 224 (page 37) sát ngưỡng** — khi vượt 5.000, trigger 5' sẽ xếp job (kiểm nhanh: **Story 37 `K LINK` đang trống** → sẽ xếp `STORY 37` trước rồi mới `LINK 224`). Queue y lượt trước: REUP DONE 159, 2 REUP PENDING (#186 page 16, #123 page 17); LINK #74 DONE + STORY #73 DONE.

### 23:33/19/12 — Lượt automation 2 giờ (2 reel vàng + gắn link 2 reel ✅; STORY 37)
- Automation tự chạy đúng 23:33. 45 page ACTIVE → 5 subagent → **197 reel**, **0 reel mới**, 0 page lỗi. `apply-measure.js --ts "2026-12-19 23:35:00"` (1 lần) → append `Stats` **ID 6250–6446** (dòng 6211–6407), đọc lại khớp 197/197, DATE_TIME canh phải. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- **2 reel vàng mới** (> 5.000): **Reel 221 (page 34 Kortney Dale, reup 19/12) = 5.100** (từ 2.500) và **Reel 224 (page 37 Jena Langston, reup 19/12) = 6.200** (từ 4.800). Top khác: Reel 82 (page 34, ✅) 368.000 · Reel 132 page 39 4.400 · Reel 87 page 39 3.700 · **Reel 136 page 41 3.600** · Reel 130 page 37 2.900 · Reel 127 page 34 2.800 · Reel 31 page 1 2.700 · Reel 116 page 23 2.200 · Reel 29 page 19 1.800.
- **Trigger 5'** (23:39–23:40): xếp `STORY 37` (#218) → DONE 23:40:19 (tạo ảnh + truyện, ghi `Story 37 LINK` = `.../my-son-ordered-me-out-of-the-house-i-paid-for-over-34-years-then-a-black-limousine-pulled-up`) → xếp `LINK 221` (#219, 23:39:29) và `LINK 224` (#220, 23:40:28).
- **Gắn link (UI, via Chiêm Quốc Trường = MateLogin `3. Chiêm Quốc Trường`)** — chạy tuần tự 2 subagent `gan-link` (cùng profile, không chạy song song):
  - **LINK #219 → Reel 221 (page 34)**: comment 1 lần 23:45:20 dưới tên **Kortney Dale** (bình luận 5→6, preview FAMILYECHOES) → **main kiểm chứng độc lập trên Chrome 9333** thấy "NEXT PART 2…" + Kortney Dale + 23:45 → ghi `Reel!E222=TRUE` (status ✅) + `Queue #219 DONE` (H=2026-12-19 23:47:58).
  - **LINK #220 → Reel 224 (page 37)**: comment 1 lần 23:53:48 dưới tên **Jena Langston** (bình luận 3→4, preview) → main kiểm chứng độc lập 9333 thấy "NEXT PART 2…" + Jena Langston + 23:53 → ghi `Reel!E225=TRUE` (✅) + `Queue #220 DONE` (H=2026-12-19 23:55:24).
- Đọc lại: `Reel` 236 dòng, **không còn reel 🟡**, VIEW trống 1 (#3 page 1); LINKED = 1, 2, 16, 82, **221**, **224**. Queue: REUP DONE 159, 2 REUP PENDING (#186 page 16, #123 page 17); LINK DONE 3 (#74, #219, #220), STORY DONE 2 (#73, #218); POST DONE 29.
- ⚠️ Ghi chú nhỏ: prompt subagent 224 ghi ước lượng comment dài "311 ký tự" — thực tế chuỗi Story 37 COMMENT dài **303 UTF-16**; subagent so `innerText === comment` đúng nguyên văn nên không ảnh hưởng.

### 12:16/20/12 — Chạy tay theo lệnh anh (Chrome 9333 tắt → mở lại; 3 reel vàng; FB CHẶN comment)
- Đầu lượt Chrome 9333 tắt (0 tiến trình chrome) → em mở lại `chrome-auto` profile `Profile 1` (Work) + `--remote-debugging-port=9333` → 9333 OK (Chrome 159.0.8154.108, FB đăng nhập "(18) Facebook").
- 45 page ACTIVE → 5 subagent → **197 reel**, **0 reel mới**, 0 page lỗi. `apply-measure.js --ts "2026-12-20 12:17:00"` (1 lần) → append `Stats` **ID 6447–6643** (dòng 6212–6408 — 03:00 cleanup Stats 5 ngày lại dọn thêm), đọc lại khớp 197/197. `Reel` 236 dòng (VIEW trống 1 = Reel #3 page 1).
- **3 reel vàng mới**: **#136 page 41 = 8.300** · **#192 page 2 = 9.300** · **#236 page 49 = 20.000** (cạnh #82 369.000 ✅ · #224 11.000 ✅ · #221 7.800 ✅ · #132 4.400 · #87 3.700).
- **Trigger 12:24–12:25**: xếp LINK 192 (#268) ngay (Story 2 có LINK); chạy **STORY 41** (#266) DONE 12:25:02 & **STORY 49** (#267) DONE 12:25:36 (ghi LINK) → xếp **LINK 136** (#269) & **LINK 236** (#270) PENDING lúc 12:25:39.
- ❌ **FB CHẶN comment với via Huy Hoàng (Chrome 9333)** — subagent `gan-link` cho #268 (Reel 192, page 2) chuyển đúng danh tính Georgianne Oldham, nhập đúng comment (328 ký tự, exact), bấm "Đăng bình luận" **1 lần** 12:29:19 → báo đỏ **"Không thể đăng bình luận của bạn."** + popup **"Tính năng này tạm thời bị chặn…"**; F5 verify: **chưa có comment nào**. KHÔNG thử lại.
- ⚠️ **Hàng loạt thông báo hạn chế trên Chrome 9333 (20/12)**: tài khoản Huy Hoàng bị **không thể đăng hoặc nhắn tin — đến 19/1/2027**; **không thể tạo/quản lý Nhóm và Sự kiện — 20/12/2027**; **không thể tạo/quản lý Trang — 20/12/2027**; **nhiều Trang bị đình chỉ: Mandie Matthew (page 5), Sharma Regan (page 26), Eldora Moen (page 31)**.
- Xử lý Queue: **#270, #269, #268 giữ PENDING + ghi ERROR (cột I)** ("FB hạn chế tk Huy Hoàng đăng/nhắn tin… chờ anh"), KHÔNG thử comment thêm cho 136/236.
- **Lịch**: anh tắt lịch ~00:56 20/12 → em **resume** theo lệnh anh (~12:29); tạo lại automation (id mới **`aut_291ee7658001BT11b1hws9RTwI`**, xoá id cũ `aut_27e411b46001zNJenClTnvVFI5`) bổ sung ghi chú: job LINK PENDING có ERROR "FB hạn chế/FB chặn comment" → **không thử gắn link lại**, chỉ đo + báo anh. Active, nextDueAt **13:33 20/12**.

### 13:03–13:16/20/12 — Test reup 1 page mỗi via (theo lệnh anh, nghi toàn bộ via bị hạn chế): **4/4 FAIL**
- Mở 3 profile MateLogin (51268/56094/65493) + Chrome 9333; 4 subagent `reup` test 1 page/via (`run-reup-batch.js --pages <id> --port <p> --publish --no-queue`; tránh 5/26/31 đình chỉ + 16/17/27 STOPPED):
  - Huy Hoàng 9333 → **page 2**: bấm Đăng 1 lần 13:05:40 → **không có bài** (verify 3 lần + 13:11 vẫn dòng đầu `0:23 · 19 Tháng 12 12:34`).
  - Hoàn Vi Đái 51268 → **page 11**: lần 1 tab trắng 0 dòng (chưa bấm) → lần 2 bấm 1 lần 13:07:27 → không có bài (13:10:54 "Đã đăng" vẫn 6 dòng cũ; nháp 0; reels cũ).
  - Võ Thanh Yến 56094 → **page 21**: bấm 1 lần 13:05:37 → không có bài (13:08:32 vẫn `19 Tháng 12 12:57`).
  - Chiêm Quốc Trường 65493 → **page 32**: lần 1 tab trắng 0 dòng (chưa bấm) → lần 2 bấm 1 lần 13:09:06 → không có bài (13:15:16 vẫn `0:27 · 19 Tháng 12 12:32`; nháp/lịch trống; reels 4 id cũ).
- **Cả 4 via cùng banner đỏ**: *"Đã xem xét lại trang quản lý tài sản doanh nghiệp — Sau khi xem xét đơn kháng nghị bạn gửi, chúng tôi vẫn hạn chế trang quản lý tài sản doanh nghiệp s_a.boutique1 của bạn."* → hạn chế ở cấp **tài sản doanh nghiệp `s_a.boutique1`** (dùng chung mọi via) → đăng bị "nuốt lệnh" im lặng (URL → published_posts, không có bài, không popup lỗi).
- Xử lý: đã kiểm chắc chắn không có bài (Đã đăng + nháp/lịch + reels công khai) — KHÔNG bấm Đăng lần 2; **đã xoá 4 marker `data/via/done-{2,11,21,32}.json`** (script tự ghi dù verify fail — khỏi bị skip sai hôm nay); không ghi Sheet/Queue.
- Bằng chứng: `tempt/test-20-{huyhoang,hoanvidai,vothanhyen,chiemquoc}-*.png` + `tempt/reup-20-test-*.log`. Queue: 45 REUP PENDING 20/12 + 3 LINK PENDING (#268–270) giữ nguyên. ⇒ chờ anh xử lý hạn chế tài sản doanh nghiệp.

### Việc còn treo
- **Story 3** (Queue #3 ERROR): doc 9 tiêu đề phần → `DOC_CHECK` = `⚠ 9/5 chương …` — chờ anh sửa doc.
- **Page 18 Osuna Gregg**: đã chuyển `PAUSED` (15/12 tối) — page chưa có bài viết/reel nào; Queue #22 REUP vẫn PENDING.
- **Reup 17/12**: 47/48 page DONE (verify đủ 1 bài 17/12/page); **page 17** PENDING (#91) — 3 lần bấm Đăng (11:40, 11:52, 12:09) không tạo ra bài (Meta nuốt lệnh đăng; đã kiểm Business Suite + reels công khai + Bản nháp/lên lịch); chờ anh quyết (thử lại sau / đổi nguồn / bỏ). Script đã sửa track = cha trực tiếp (`via-reup-manual.js`) + không xoá cột F (`run-reup-batch.js`).
- **Skill `tim-story`**: scripts còn phụ thuộc bridge/sheet-bg của MMO — cần adapt sang HOANGSHEET + CDP 9333.
- Chưa test luồng trigger tạo job LINK thật (hiện chưa có reel nào > 5.000 view).
- **Đăng bài mới (job `POST`)**: **xong 29/29 page 21–49** (16/12; Queue #44–#72 DONE; Page 21–49 ACTIVE, page 50 `Lucila Cordelia` vẫn `PAUSED` — chưa có story/video); Story 21–49 `DOC_CHECK` chờ trigger 1h điền; **đã gỡ 29 job REUP PENDING** (page 21–49) theo luật mới: hôm nay post thì không reup nữa.
