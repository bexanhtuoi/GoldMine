# LESSON.md — MMO-v2 (v3d, rút gọn 15/12/2026)

> Bản rút gọn để đỡ chiếm context. Chi tiết lịch sử MMO v1 (GPMLogin/CDP cũ, ChatGPT stats…) xem `..\MMO\.opencode\LESSON.md` — **không áp dụng cho v2**. Nhật ký theo ngày ở `DAY.md`.

## 1. Nguyên tắc bất biến
1. **Không tin script / HTTP 200**: bằng chứng là đọc lại Sheet / trang thật / comment thật.
2. **Chia vòng + dừng báo cáo**: chạy 1–3 đối tượng đầu chậm, kiểm chứng từng bước; mỗi 3–4 đối tượng hoặc ~5 phút dừng kiểm lại; cuối lượt kiểm tất cả.
3. Số liệu lệch → **mặc định anh đúng**: dump dữ liệu thô, tìm lỗi code trước.
4. Sai thì nhận lỗi, không đổ cho script/UI/API.
5. Kiểm tra ngày máy trước mỗi lượt báo cáo (`Get-Date`).
6. Gặp checkpoint / UI lạ / trang bảo mật → **dừng ngay**, chụp ảnh, báo anh.
7. **Không tự ý**: không mở/đổi phiên via, không 2FA, không xoá dữ liệu, không đăng/comment 2 lần.

## 2. Bảo mật & repo
- Token ở tab `ENV` / Script Properties / `~/.matelogin/local-api.json` → **không in ra log/chat**.
- `notes` profile MateLogin và `Local State` của Chrome (`chrome-auto`) chứa mật khẩu/2FA → **không in**.
- `.gitignore` ở gốc dự án; không commit `data/`, `tempt/`, token, `.clasp.json`.
- Quét secret trước commit (tên file + chuỗi thật).

## 3. Nghiệp vụ đã chốt
- **1 page = 1 story**; ngưỡng vàng **> 5.000 view**; chỉ page `STATUS=ACTIVE`; `Story.LINK` = cột **J**, `COMMENT` = **K** (công thức ghép từ J).
- **Via**: thống kê = **Huy Hoàng** (Chrome profile `Work` = `Profile 1` trong `MMO\data\chrome-auto`, CDP **9333** — anh mở/login); **via clone (MateLogin) chỉ gắn link**. `Page.VIA_NAME` hiện: 1–10 Huy Hoàng, 11–20 Hoàn Vi Đái.
- **Không đụng/navigate/test trên profile via clone** — đã làm die via 15/12/2026.
- **Tạo truyện = auto** (Queue `STORY` → trigger 5' tạo ảnh ArgoLink + truyện 5 phần CMS → ghi `Story.LINK`); không có skill tạo tay.
- **Trigger quét reel vàng**: Story chưa LINK → xếp `STORY`; Story có LINK → xếp `LINK` PENDING (REF_ID = Reel.ID). Em gắn link UI xong → `Reel.LINKED=TRUE` + Queue LINK `DONE` (+FINISHED_AT) → trigger báo Telegram "✅ Đã gắn link" (id đã báo lưu Script Property `LINK_NOTIFIED`).
- **Queue luôn ID lớn (mới nhất) ở trên**; thêm bằng MCP phải chèn lên đầu (dòng 2) rồi ghi lại cả khối; menu GAS tự sort.
- **Reup** (chưa chạy thật): UI Meta Business Suite, chọn video nguồn ≥ gốc−4s / sàn 15s / gốc >22s vẫn làm; cắt đầu 0,5–1s + đuôi 1–2s; không Stories; caption `Story.CAPTION_FACEBOOK` bỏ header PART 1, cắt từ dòng PART 2 đứng riêng / tiêu đề `PART 2:`/`CHAPTER 2:` (KHÔNG cắt dòng hook 🔥 PART 2 IS READY!); đăng 1 lần.
- **Docs story**: link doc phải có `&tab=`; CMS chia phần theo `Part/Chapter`; phải đúng 5 phần; doc nhiều truyện/tiêu đề dính cuối đoạn → không tự bịa, báo anh (Story 3 đang ERROR).

## 4. Sheet / Apps Script / Dashboard
- **Ghi values phải dùng `PUT`**, `POST values/{range}` trả 400 (đã từng làm trắng 5 tab → khôi phục từ backup). Luôn backup trước khi clear.
- `writeBlock`/`updateCell` tự bỏ dấu `'` đầu ô; id dài (`PAGE_ID`, `REEL_ID`, `REF_ID`) ép định dạng text/ghi chuỗi.
- Ô checkbox trống đọc ra `false` → `readObjects` bỏ qua `false`; đừng dựa `getLastRow()` cho tab có checkbox (Reel/Story).
- `lastDataRow()` trả số dòng dữ liệu → dòng mới = `+2` (header dòng 1).
- **Đổi schema/cột**: sửa `SheetSchema.gs` + bump `LAYOUT_VERSION` → push → gọi `resetLayoutAll()` (cách nhanh: mở tạm action admin trong `Dashboard.gs:doGet` → deploy → GET → gỡ & deploy lại). **Phải xoá hẳn cột dư** (`deleteDimension COLUMNS`) vì cột cũ còn width/border/CF làm vỡ format.
- CF/dropdown/checkbox do GAS `SheetLayout` cấp; MCP sheets chỉ ghi dữ liệu, không sửa format.
- `sortQueueSheet` xoá + ghi lại Queue → `saveQueueRows` phải tìm dòng **theo ID** (không dùng `__row`).
- `sortQueueSheet` + `Queue` ID giảm dần là chuẩn.
- Trigger: 4 nhóm (`queue` 5', `doccheck` mỗi giờ, `cleanup` 03:00, `report` 07:00); trigger chạy dưới tài khoản đã cài; `runQueueTrigger` thoát sớm nếu không có việc (STORY/LINK pending, LINK DONE chưa báo, reel vàng chưa có job); `runDocCheckTrigger` thoát sớm nếu không còn dòng `Story.DOC_CHECK` trống; `ensureAllTabs` nặng — đừng gọi mỗi lượt trigger khi không cần.
- Switch vào trigger không mở popup được; việc hẹn giờ phải có hàm riêng + Telegram.
- Google bug: mở web app `/exec` bằng tài khoản Google có thể lỗi Drive → dashboard gửi báo cáo là bản tĩnh **GitHub Pages** (`docs/dashboard.html`) fetch JSON `?api=json` (CORS `*`) từ web app. Deploy: `node tempt/update-dashboard-deploy.js`; build tĩnh: `node tempt/build-static-dashboard.js`.
- Dashboard (Apple HIG): tokens sáng/tối tự động, tab bar nổi mobile, sort = header cột + popover "Sắp xếp" (chiều gọi tên theo loại cột), `aria-sort`/live region. Không dùng font/ảnh ngoài. Tương phản ≥4.5:1.
- **Chèn dòng giữa bảng (16/12)**: dùng Sheets API `insertDimension` (startIndex 0-based → dòng 22 = index 21), công thức tự dịch theo dòng nhưng cột ID tĩnh phải tự đổi lại. Số dòng cũ cần dời = tổng − số dòng đứng trước (116 − 20 = **96**, không phải 116 → lần đầu PUT `A51:A146` báo 400 "tried writing to row 147"). Luôn backup values + formulas ra `tempt/` trước, verify đọc lại + so backup.
- **Job POST (16/12)**: thêm `POST` vào `SheetSchema` (validation JOB + màu + bump `LAYOUT_VERSION` 14) và `QueueService`: `queueWorkState` tách `postPending` khỏi `actionPending` (POST PENDING không kéo trigger chạy mỗi 5'), thêm POST DONE vào `unnotified` + nhánh `notifyDoneLinkJobs`; chạy `ensureAllTabs` qua admin action tạm `?api=admin-layout` (15.9s) rồi gỡ + deploy lại.
- **Cột `Story` sau khi thêm `DOC_CHECK`**: `K LINK` / `L COMMENT` — rule/doc cũ nhắc "cột J" là lệch, đọc kỹ kẻo ghi nhầm.

## 5. UI / CDP / MateLogin / Chrome
- **Đo view**: `node scripts/measure-reels.js --port 9333 --pages 1-10 --out ...` (~3s/page). ⚠️ URL phải `facebook.com/profile.php?id=<PAGE_ID>&sk=reels_tab` — `PAGE_ID` sheet là id cũ, FB redirect sang id mới; `/<id>/reels/` → "Trang này không hiển thị".
- **Gắn link UI** (Chrome Huy Hoàng 9333):
  1. Mở `facebook.com/reel/<reelId>` (tab mới qua CDP `PUT /json/new?about:blank`).
  2. Đổi danh tính page: menu tài khoản (`aria-label="Tài khoản, trang cá nhân của bạn"`) → "Xem tất cả trang cá nhân" → dialog → **bấm `div[role="button"]` chứa tên page (width>300)**; FB nhảy sang reel feed khác → `Page.navigate` lại URL reel.
  3. Panel bình luận có thể đóng → bấm icon `[aria-label="Bình luận"]` trên action bar (x≈1201,y≈776).
  4. Composer `div[contenteditable="true"]` aria `Bình luận dưới tên <Page>`; **`el.focus()` trước rồi `Input.insertText`**, kiểm `innerText.length === comment.length` mới gửi.
  5. Nút gửi `aria-label="Đăng bình luận"` (bấm `Input.dispatchMouseEvent` toạ độ từ `getBoundingClientRect`); chờ ~7s; đọc lại thấy comment dưới tên page + link → chụp ảnh; rồi ghi `Reel.LINKED=TRUE` + Queue LINK DONE.
- **Thống kê**: `scripts/measure-reels.js`, chia lô qua subagent `thong-ke`; main agent ghi `Stats` (append cuối) + thêm Reel mới kèm công thức D/F/G. Trang reels page hiện chỉ có 1–2 reel (không phải 5). Page 0 reel (Osuna Gregg ở lần đo 15/12) = cảnh báo, kiểm lại.
- PowerShell `Start-Process -ArgumentList` dạng mảng không quote tham số có dấu cách → `--profile-directory=Profile 1` bị tách thành `Profile` → mở nhầm profile "Your Chrome" (trống). Truyền 1 chuỗi có quote: `'--user-data-dir="..." --profile-directory="Profile 1" ...'`.
- Chrome headless không đăng nhập: `/reels/` bị login wall; reel trực tiếp có caption nhưng không có số view → đo view cần Chrome via Huy Hoàng (9333).
- `matelogin-mcp`: `navigate` không đổi URL (dùng `visit_url`); `get_page_text` có thể trả `[object Object]`. Không tự ý dùng cho via clone.
- **Reup UI (Meta "Tạo thước phim") — CHỐT 17/12/2026**: "Thời lượng gợi ý tự động" chỉ là preset, KHÔNG khoá — kéo 2 núm ra 2 mép **thanh thời gian thật** thì giãn hết video gốc. ⚠️ Thanh thật = **cha trực tiếp của khung chứa 2 núm** (`selEl.parentElement`; vd 485px cho video 30.08s; khung chọn có thể 395px hoặc 498px do 2 núm tràn — leo thêm 1 cấp là trúng wrapper 517px → `RESET_NOT_EXACT`). Sau reset về 2 mép cha: `span = duration`, `pps = trackW / duration`; cắt **NGẪU NHIÊN** đầu 0,5–1s + đuôi 1–2s (`--headsec/--tailsec` ép cố định nếu cần) → out ∈ [gốc−3,2; gốc−0,8] cho mọi video. ⚠️ **18/12: anh chấn chỉnh cắt cố định 0,7+1,4 hôm 17/12 làm video nào cũng ~28s → dễ bị bóp xu hướng; phải random mỗi video.** Script: `via-reup-manual.js` (mặc định `run-reup-batch.js`; `--standard` mới dùng `via-reup.js`).
- **Notify Telegram (anh chốt 18/12/2026)**: từ sau, subagent chỉ ghi NOTE (không tự DONE Queue); main đánh DONE đồng loạt khi xong hết lượt → trigger gửi **1 list theo ID giảm dần (Queue trên→dưới)**. Code đã sửa: `notifyDoneLinkJobs` sort `fresh` theo ID giảm + `telegramListChunks` (chia tin dài <3400 ký tự).
- **Nhãn AI (18/12/2026)**: sau khi reup phải gắn nhãn AI cho reel vừa đăng (không gắn dễ bóp xu hướng). **CHỈ dùng Chrome Huy Hoàng (9333)** — tuyệt đối không dùng profile via clone (dễ die via). Kiểm chứng UI 18/12 (page 8): phải **chuyển sang đúng danh tính page** (menu tài khoản → chọn page; để danh tính cá nhân thì 3 chấm KHÔNG có "Chỉnh sửa thước phim"); mở `facebook.com/reel/<id>` → bấm nút 3 chấm (aria "Lựa chọn khác") → menu có **"Chỉnh sửa thước phim"** → trang edit (UI 1) có switch **"Thêm nhãn AI"** (aria-checked false) → bật → **Lưu** → mở lại kiểm tra checked=true ✓. (UI 2: chip "Nhãn AI đang tắt" → bật → Tiếp.) Hôm 18/12 gắn 5 reel gần nhất mỗi page; từ 19/12 chỉ reel vừa đăng trong ngày.
- **Bài học 16/12 (đừng tái phạm)**: (1) 8 page (4,6,7,11,12,13,15,20) đăng ngắn 0:19–0:25 vì tưởng "gợi ý Meta là giới hạn" + script lấy nhầm khung gợi ý làm thanh thời gian → đo sai; (2) **NOTE ghi số của script → Telegram báo 27.2s trong khi bài thật 0:19** (đã gửi đính chính); (3) regex trong template string gửi CDP eval: `\d`,`\s` bị cắt thành `d`,`s` → dùng `[0-9]`/`\\d`; match cả cụm `thoi luong goi y` (Meta gõ "gơi ý", bỏ dấu NFD), đừng match mỗi "tự động"; (4) **luôn verify độ dài hiển thị ở danh sách "Đã đăng"** (UI Meta hiển thị thấp hơn thực ~1s) rồi mới ghi NOTE/Telegram.
- **Đăng bài mới UI (16/12/2026 — đã chạy thật page 21, 13:51)**: `business.facebook.com/latest/posts?asset_id=<PAGE_ID>` → bấm nút **Tạo thước phim** (click element; nút phải trong viewport) → trang `reels_composer/?asset_id=…` (KHÔNG phải dialog; kiểm tra URL) → **Thêm video** phải click chuột thật (`Input.dispatchMouseEvent`) + CDP `Page.setInterceptFileChooserDialog({enabled:true})` + bắt event `Page.fileChooserOpened` (đã thêm `onEvent/offEvent` vào `gpm-cdp.js`) → `DOM.setFileInputFiles({files:[…], backendNodeId})` → chờ chữ `100%` + `Video của bạn an toàn để đăng` (file 40MB ~30–45s). Ô **Mô tả** là `div[contenteditable=true]` aria "Hãy viết vào ô hộp thoại để thêm văn bản vào bài viết." → `el.focus()` + `Input.insertText` (khớp đủ 6.121 ký) → **Tiếp** × 2 lần (cách ~5s) → tab **Chia sẻ**: bấm nút **Chia sẻ** xanh dưới cùng phải (KHÔNG bấm tab "Chia sẻ" ở header hay nút "Chia sẻ ngay") → dialog "Đang xử lý thước phim" → verify `scripts/via-verify.js --stt <StoryID> --asset <PAGE_ID> --port <CDP>`. Script: `scripts/via-post-new.js` (mặc định dry tới Chia sẻ, `--publish` mới bấm).
- **Video story-video-2 đổi tên theo Story ID** (496..524 → `21..49.mp4`) — không dùng STT nữa tránh nhầm; caption `node scripts/make-post-captions.js --pages 21-49` (lược giống reup; **#46, #47 caption gốc có thân PART 2 đứng trước, hook `PART 2 IS READY` + CTA nằm CUỐI** → trim phải giữ lại khối hook+CTA cuối; đã sửa cả make-post-captions + make-reup-captions).
- **Script post-new (16/12)**: (1) `conn.evaluate(...)` trả **chuỗi JSON** → phải dùng `conn.evalJson` (nếu không, `if (res.err)` luôn false, không phát hiện lỗi); (2) nút "Tạo thước phim" có thể render chậm (>10s, nhất là Chrome 9333 nhiều tab) → phải **poll tối đa 40s** + click retry 3 lần, không click 1 lần rồi chờ composer; (3) `run-post-new-batch.js` khai báo `storyNum` phải nằm ngoài block `if (q)` (bug scope làm crash SAU khi đã đăng + ghi Queue/Page xong → subagent phải ghi bù marker `post-done-<id>.json` để không đăng trùng); (4) chia lô 3 subagent theo via, mỗi vòng 3 page, verify từng page trước khi sang vòng kế; (5) khi page chuyển ACTIVE, trigger 5' tự xếp REUP PENDING cho page đó (đúng luật reup hằng ngày).
- **Kết quả post 16/12**: 29/29 page 21–49 đăng thành công (21 chạy tay; 22–30/31–40/41–49 bằng 3 subagent) — mọi bài 0:31 trừ page 45 = 0:28 (video gốc 0:28).
- **Luật reup 16/12**: page hôm nay đã `POST` (Queue POST DONE hôm nay) → **KHÔNG reup nữa** trong ngày (`dailyReupMissingPages` coi POST DONE hôm nay là covered; `run-reup-batch.js` bỏ qua `post-done-<id>.json` hôm nay trừ `--force`); đã gỡ 29 job REUP PENDING page 21–49.
- **Nhãn AI — 19/12/2026 (thực chiến 46 reel reup mới)**: Quy trình: reup xong → `measure-reels` → `apply-measure` (thêm Reel mới) → `via-ai-label.js --pages ... --reels <rid mới>` → `tempt/chip-sweep.js` kiểm chứng chữ "Nội dung AI" trên reel.
  - **Chỉ reel có công tắc TẮT (mình bật ON + Lưu + tải lại verify) mới hiện chữ "Nội dung AI" trên reel** (dòng "Nội dung AI · ♪ <page> · Âm thanh gốc" ngay dưới tên page; menu 3 chấm có "Nội dung AI" → "<Page> đã thêm nhãn AI vào nội dung này"). 33/33 reel vừa bật 19/12 đều có chữ ✓.
  - Reel **đã bật sẵn + bị khoá** (`aria-disabled=true`; hover: "Chúng tôi phát hiện thấy tín hiệu AI trong nội dung của bạn nên bạn không thể gỡ nhãn AI") = **Meta tự phát hiện** → nhãn chỉ nằm trong **menu 3 chấm** ("Giới thiệu về nội dung do AI tạo" → "Có khả năng tạo bằng AI — Nhãn này dựa trên hệ thống phát hiện của Meta"), **KHÔNG có chữ trên reel**; click công tắc không có tác dụng, bấm Lưu thêm cũng không làm chữ hiện → chịu, không gắn kiểu này được. (19/12: 46 reel mới → 37 có chữ, 8 bị khoá không chữ, 1 page 27 bị đình chỉ.)
  - **Kiểm chứng nhãn hiện thật = mở `facebook.com/reel/<rid>` đọc body text tìm "Nội dung AI"** (không tin mỗi `aria-checked` của công tắc trong editor).
  - **Cookie consent modal** ("Cho phép sử dụng cookie của Facebook trên trình duyệt này?") xuất hiện sau khi Chrome mở lại → che dialog, chặn click → gây `SAVE_TIMEOUT`/`NO_ACC`/`SWITCH_TIMEOUT`/`NO_MENU` hàng loạt. Xử lý: click "Từ chối cookie không bắt buộc" 1 lần; đã thêm `dismissCookie` đầu SWITCH_PREP_JS / REEL_JS (openEdit) / VERIFY_JS của `via-ai-label.js`. Gặp lỗi lạ hàng loạt trên 9333 sau khi Chrome khởi động lại → soi cookie modal trước tiên.
  - **UI2 (chip "Nhãn AI đang tắt") — bài học 19/12 (p35 1872079650768268)**: (1) sau khi bật công tắc trong popup "Gắn nhãn nội dung", nút **"Đã hiểu" phải click chuột thật** (CDP `Input.dispatchMouseEvent`) — JS `.click()` không đóng popup; (2) nút **"Tiếp"** (dialog "Chỉnh sửa bài viết") → mở dialog **"Cài đặt thước phim"** (cao hơn viewport 1280x665) → phải **wheel-scroll** (`Input.dispatchMouseEvent type=mouseWheel`) xuống cuối mới thấy nút **"Lưu"** → click thật → toast "Đang đăng"/"Đã chia sẻ bài viết của bạn với EVERYONE" → reload thấy chip "Nội dung AI" ✓. Script mẫu đã chạy được: `tempt/ui2-p35-save.js` (nhánh UI2 trong `via-ai-label.js` CHƯA xử lý được vụ scroll + click thật này).
  - **`--no-queue` cho `run-reup-batch.js`** (thêm 19/12): subagent không ghi Queue (chỉ chạy + verify + marker `done-<id>.json`); main chốt Queue DONE đồng loạt cuối lượt (đọc `done-<id>.json` + `Page.LINK` → ghi D= DONE, H= FINISHED_AT, I:J= ""+NOTE JSON).
  - **Page 27 (Suzanna Marian) bị Meta đình chỉ 19/12** ("Chúng tôi đã đình chỉ Trang của bạn — Suzanna Marian — 19 tháng 12, 2026") → lưu/ điền editor SAVE_TIMEOUT, reel không mở được (chip-sweep ERR); Page vẫn ACTIVE trong Sheet → báo anh quyết.
- CDP: bật `Emulation.setFocusEmulationEnabled`; mỗi cổng 1 script/lượt; cuối script set `process.exitCode`/`process.exit(0)`; bẫy DOM FB: nút dịch chuyển khi switch identity, panel bình luận toggle, comment box cần focus.
- Preview dashboard: chạy Chrome headless **cổng riêng 9444** (temp dir `Temp\opencode\chrome-dash2`) — KHÔNG đụng Chrome 9333 của MMO.

## 6. CMS / ảnh / Telegram
- CMS 3 request: `POST /api/media` → `POST /api/stories` → `GET /api/stories?q=`; `part_keywords = Part, Chapter`; verify 2 lớp (API parts=5 + bám `Next →` 5 trang, trang 5 "This is the last part"); thiếu/thừa → xoá truyện vừa tạo.
- Ảnh: ArgoLink (config `IMAGE_*`), chỉ gọi từ Apps Script.
- Telegram: `notifyReport` (JobStory), `telegram` (lỗi), `telegramLong` (báo cáo 07:00 + link Dashboard).

## 7. Đã bỏ (lịch sử v1/v2 — không dùng nữa)
- Graph API Facebook (đăng/comment/đo), token FB, job cũ `MEASURE`/`POST`/`REUP`/`ADD_REEL`/`SETUP`, tab `Via`/`Log`, sheet `StoryifyHoang`/`FULL`/`ManagerAccount` (đã chuyển hết sang `HOANGSHEET`), GPMLogin, ChatGPT `/stats-fanpage`, `scripts/reup.js` (ffmpeg+API).
- Skill `tao-truyen` đã xoá (tạo truyện auto bằng trigger).
- Skill `tim-story`: copy từ MMO v1 (scripts còn phụ thuộc bridge/sheet-bg cũ — cần adapt sang HOANGSHEET + CDP 9333 trước khi chạy thật).
