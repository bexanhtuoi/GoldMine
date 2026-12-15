# LESSON.md

> ⚠️ **Lưu ý phạm vi (13/12/2026)**: các mục nhắc UI / CDP / DOM / profile Chrome / anti-detect / dashboard `fbtool` là **bài học lịch sử của bản MMO cũ**, KHÔNG áp dụng cho v2. v2 chỉ dùng API: Graph, CMS (qua relay), ArgoLink, Sheets/Apps Script, Telegram.

> Bài học đúc kết từ bản `..\MMO` (ngày ghi trong ngoặc).
> **Đã lọc bỏ** toàn bộ bài học thuần UI/CDP/selector/CKEditor/toạ độ chuột — bản v2 không dùng UI.
> **Giữ lại**: nguyên tắc vận hành, nghiệp vụ đã chốt, bài học API, và các lỗi công cụ vẫn gặp khi chạy bằng code.

---

## 1. Nguyên tắc vận hành (đọc trước mọi việc)

1. **Không tin script, không tin response API** (06/12/2026). `200 OK`, log `ok`, "script báo thành công" đều **không phải** bằng chứng. Bằng chứng là đọc lại dữ liệu thật: `GET` lại object, mở trang công khai, đọc lại ô sheet.
2. **Chia vòng + dừng báo cáo** (07/12/2026). Subagent/session con không xem được live → chia việc thành mốc, mỗi mốc phải kết thúc và báo "đọc lại dữ liệu thật thấy gì". Giao kiểu "làm hết rồi báo" là sai; lượt 10:03 đã mắc và phải kiểm chứng sau khi đã xong.
3. **Kiểm chứng độc lập** (07/12/2026): người giao việc phải tự mở lại dữ liệu (sheet/dashboard/link) rồi mới cho chạy tiếp. Lệch là chặn ngay.
4. **Khi số liệu của em lệch với anh → mặc định anh đúng** (07/12/2026). Dump dữ liệu thô (`rows[0]`, số dòng, cột A) ra để tìm lỗi ở code trước khi kết luận "dữ liệu sai".
5. **Không kết luận thất bại sớm** (07/12/2026). Trước khi báo hỏng: đọc lại phần cuối của dữ liệu/chat, thử parse lại (`--parse-only`), chờ thêm. Đã nhiều lần báo timeout trong khi kết quả đã về.
6. **Không dựng lại pipeline từ đầu khi đã có code chạy đúng** (06/12/2026). Bản UI đã mất một ngày vì viết lại `reup.js` → lặp đúng 5 lỗi cũ. Đọc lại code cũ, chỉ thay tầng vận chuyển.
7. **Test 1 trước, chạy nhiều sau; tăng lô dần** (07/12/2026). Bắt đầu 3–4 page/lô; lô 0 lỗi → +1 page; lô 1 lỗi → giữ cỡ; ≥2 lỗi hoặc lỗi mới → lùi 1 bước + báo.
8. **Thứ tự kiểm tra rẻ trước, đắt sau** (06/12/2026): điều kiện rẻ (thời lượng, số like) → rồi mới tới bước tốn thời gian (mở comment, gọi API tốn quota).
9. **Sai thì em chịu trách nhiệm**, không đổ cho script/UI/API (06/12/2026).
10. **Kiểm tra ngày máy trước mỗi lượt** (`Get-Date`) (08/12/2026) — bài học từ việc lẫn ngày khi ghi báo cáo.

---

## 2. Bảo mật và repo

11. `env.txt` chứa tài khoản FB + 2FA: **không đọc/in nội dung vào log, không commit, không copy sang file khác**.
12. **`.gitignore` phải ở GỐC dự án** (06/12/2026) — `.opencode/.gitignore` chỉ áp dụng cho thư mục đó. Nhờ gitignore gốc, repo từ 1.694 MB xuống 479 KB.
13. ⚠️ **Token từng bị hard-code trong 5 script** (phát hiện 07/12/2026). Quy tắc: token đọc từ `$env:*` → `data/<tên>-token.txt` (đã gitignore); **không hard-code, không in ra log/PDF/report**.
14. **Quét secret bằng chuỗi thật khi commit**: `git add -A` rồi quét **staged** (`git diff --cached --name-only`), tìm cả `env.txt`, `.exe`, `.log`, `ghp_`, `sk-`, `Bearer …`. Regex `Bearer …` **bỏ sót** token nằm sau `process.env.X ||` → phải `Select-String -SimpleMatch '<chuỗi token>'`.
15. **Log phải che thông tin nhạy cảm**: tiêu đề cửa sổ của browser anti-detect chứa `<pass>|<2FA>|<email>` → cắt từ dấu `|` trở đi.
16. File lưu dữ liệu thật (`env.txt`, `data/`, `image/`, `Video/`, `tempt/`) không được để lẫn trong commit; máy có Git Credential Manager nên `push` không hỏi mật khẩu, nhưng **không cài `gh` CLI**.

---

## 3. Nghiệp vụ đã chốt (không tự diễn giải lại)

17. **1 page = 1 story**; **STT trong `ManagerAccount` = STT story trong `FULL`** (05/12/2026). Lấy STT từ sheet, **không** đếm thứ tự trên dashboard (dashboard chỉ đếm page `Đang làm` → lệch; dashboard #5 là Russell Cartwright nhưng sheet STT 5 là Stuart Montgomery).
18. **Tab `ManagerAccount` và `FULL` KHÔNG có dòng header** (07/12/2026). Dòng đầu là STT 1; code kiểu `if (i===0) return` làm **mất 1 page** (đếm 43 thay vì 44) và suýt kết luận sai "sheet bị xoá dòng". Lọc bằng "cột A là số".
    - ⚠️ **Đính chính 08/12/2026** (đọc trực tiếp bằng MCP Sheets): `ManagerAccount` **CÓ** dòng header `STT | Status | Tên fanpage | /stats-fanpage: | Face` ở dòng 1, dữ liệu bắt đầu dòng 2. Bài học đúng là: **đừng đoán có/không header — đọc dòng 1 rồi quyết định**, và luôn lọc theo "cột A là số" để an toàn cả 2 trường hợp.
19. **Cột I/J đã có link thì dùng lại, KHÔNG tạo truyện mới** (05/12/2026). Một page đăng nhiều reel → reel đầu gắn link, các reel sau dùng chung. Tạo mới = bài trùng lặp + tốn thời gian.
20. **Mô hình Business → Page → Via** (05/12/2026): 1 Business là kho page, page gán cho các via (tài khoản cá nhân), cột E ghi via đang giữ page. **Quyền trên page thuộc via đó** — khác via thì không comment/đăng được, phải dừng và báo anh. 44 page `Đang làm` **không phải** toàn bộ của 1 via (Duy Hoàng 40 · Tuấn 4 · Trúc Lan Trinh 0).
21. **`asset_id` của page = `page_id`** (06/12/2026). Cột D trong sheet là `profile.php?id=` — **id tài khoản via**, không dùng làm page_id được. Đã xác định: STT 2 = `1506787049182457`, STT 39 = `1446178088577464`.
22. **Ý nghĩa sticker** (04/12/2026 + 07/12/2026): ✅ đã gắn link · ❌ chưa lên xu hướng (< 5.000 view) · 🟡/☣️ > 5.000 view nhưng chưa gắn link.
23. ⚠️ **Chỉ gắn link khi báo cáo có sticker vàng — không tự suy "vàng" từ số view** (07/12/2026, em đã làm sai). Ngưỡng của ChatGPT là **> 5.000** (đúng 5.000 là ❌). Ca thật 20:05: reel Lillian Logan đúng 5.000 view, `yellow.js` tự lọc `>= 5000` → em đi comment trong khi lẽ ra không được làm gì. Reel đó để nguyên.
24. ⚠️ **ChatGPT chỉ đo 5 reel đầu mỗi page** (06/12/2026). Khi top-5 đổi: tổng view **tụt** dù không mất view, số ✅ giảm, số reel đổi (210 → 219) → **không dùng tổng view/✅ để báo xu hướng**, chỉ dùng để phát hiện reel vàng. Báo cáo phải nói rõ "artefact của cách lấy mẫu top-5".
25. **Chống comment trùng bằng sổ** (07/12/2026): dashboard là snapshot, có thể chưa kịp đánh ✅ → ghi `data/stats/commented.json` sau mỗi comment và bỏ qua reel đã có trong sổ. Bài học phụ: file JSON ghi bằng PowerShell 5.1 `-Encoding UTF8` **có BOM** → `JSON.parse` fail âm thầm; ghi JSON bằng Node, hoặc strip `\uFEFF` khi đọc.
26. **Quy tắc duyệt story** (06/12/2026): **không cần** kiểm tra link truyện của tác giả còn sống (FB rút gọn link → fetch không đáng tin); chỉ cần comment của tác giả **≤ 7 ngày**.
27. **Đuôi caption bị cắt giữa câu là lỗi từ nguồn** (06/12/2026) — ghi chú, không loại reel.
28. **Cắt caption để đăng reup** (05/12/2026): bỏ dòng header `PART 1`, cắt từ dòng **`PART 2` đứng riêng** (`^part\s*2\s*$`) trở đi, giữ hook "🔥 PART 2 IS READY!". Cắt theo chuỗi `PART 2` sẽ ăn mất dòng hook.
29. **Đăng/reup chỉ 1 lần** (05/12/2026): đã tạo 2 bài trùng vì tưởng thất bại rồi đăng lại. Bài mới cần **2–5 phút** mới hiện; phải chờ + kiểm tra lại, **tuyệt đối không bấm/ gọi lại lần 2**.
30. **Không xoá bài, không đổi proxy/via, không đăng nhập via khác** khi chưa được anh cho phép.
31. **Via dễ bị khoá khi automation**: Grace Cox dính checkpoint 06/12 khi tự mở lại browser anti-detect bằng dòng lệnh; Phạm Bình Tuấn bị khoá tài khoản 08/12 ("do có thể đã bị hack") → 4 page không chạy được. **Không tự mở lại browser/phiên của via, không tự xác minh 2FA.**
32. **Sàn 15s khi reup** (08/12/2026): clip tính ra < 15s → bắt buộc quay về video gốc; gốc cũng < 15s → bỏ page. Bảng Meta **làm tròn lên** (0:17 thật 16,34s) → phải trừ hao ~0,7s khi tính sàn.

---

## 4. Bài học API (đã kiểm chứng — dùng lại được ngay)

33. **CMS OnePublish: Bearer token là bắt buộc** (07/12/2026). Cookie phiên admin **không** dùng được cho `/api/*` (`fetch` same-origin `credentials:'include'` → 401). Token tạo tay 1 lần ở `/admin/users/1/edit#api-tokens`.
34. **3 request đủ 1 truyện 5 phần**: `POST /api/media` (multipart `file`) → `POST /api/stories` (`title` cột C + `content` HTML từ doc cột D + `image_path`) → `GET /api/stories?q=` lấy `url`. Đã chạy thật STT 31: series 15, 5 phần id 69–73, `published`.
35. **Chia phần do `part_keywords` = `Part, Chapter`** (không phân biệt hoa/thường) trong `/admin/settings`. `CHAPTER 1: The Uninvited Owner` → phần 1, tiêu đề `The Uninvited Owner`, URL `part-1-the-uninvited-owner`. Muốn thử parser an toàn: `POST /stories` nội dung tí xíu rồi `DELETE /series/{id}`.
36. ⚠️ **Kiểm tra đúng 5 phần ở 2 lớp** (07/12/2026): (1) `GET /stories?q=` → `parts=5`, `next_part=6`, `published`; (2) **bám chuỗi `Next →` trên trang công khai** → phải ra 5 trang, trang 5 có "This is the last part", mỗi phần ≥ 300 từ. Sai thì **xoá truyện vừa tạo, không ghi link, không comment**.
37. **`GET /api/series/{id}` không tồn tại** (07/12/2026) và danh sách `/stories` chỉ trả **số phần**, không trả mảng `parts` → muốn xem lại truyện đã tạo phải dùng `parts`/`next_part` + bám link `Next →`, hoặc đọc `created-<STT>.json` lưu ngay sau khi tạo.
38. ⚠️ **Google Doc ở cột D có thể chứa NHIỀU truyện** (07/12/2026): STT 31 = 10 truyện × 5 chương = 47.438 dòng, 1,13 MB. Ranh giới truyện = **dòng tiêu đề đứng riêng**, phía sau có ≥2 dòng trống rồi tới `CHAPTER 1`/`PART 1`. **Đừng** cắt tới `CHAPTER 1` kế tiếp (dính tiêu đề truyện sau vào phần 5). Kiểm tra dòng đầu = tiêu đề cột C, không khớp thì dừng.
39. **`export?format=txt` của Doc đọc được không cần cookie** nếu doc public → `fetch` thẳng từ Node. Gọi trong context `docs.google.com` thì **CORS chặn** (`googleusercontent` trả wildcard `*`).
40. **`content` là HTML**: mỗi đoạn 1 `<p>` (escape `& < >`), ~113k ký tự vẫn chạy, video/iframe bị loại, ảnh ≤ 5 MB.
41. **OpenLux (api.openlux.ai) là gateway chuẩn OpenAI**: `POST /v1/images/generations`. Model chạy được: `doubao-seedream-4-5-251128` (17,3s, 2848×1600) · `doubao-seedream-3-0-t2i` (10,2s) · `z-image-turbo` (6,5s) · `qwen-image-3.0` (76,2s). Trả **`url`**, không phải b64.
42. ⚠️ **`doubao-seedream-5-5` mặc định in watermark "AI生成"** → phải gửi `watermark: false`. Bản 4.5 không bị. `gpt-image-1` → 503 `upstream_unavailable`; `gemini-*-image` → 400 không hỗ trợ qua route này.
43. **Lỗi 403 `user quota is not enough`** trả trong 0,3–1,4s = **hết số dư**, không phải sai param/model. Đừng thử 5 model khác.
44. **Đọc Google Sheet bằng gviz CSV** (`/gviz/tq?tqx=out:csv&sheet=<tab>`) — nhanh, sạch, không phụ thuộc DOM.
45. ⚠️ **Ghi/xoá sheet bằng UI là bẫy** (07/12/2026): dán luôn **lệch −1 dòng**; **không xoá được nội dung ô** bằng bất kỳ cách nào (Delete/Backspace/menu Chỉnh sửa→Xoá/paste rỗng — 6 cách đều fail). Kiểm tra ô: **tin gviz**, đừng tin thanh công thức (đọc ngay sau khi chuyển range hay ra rỗng giả). → v2 nên chuyển sang Sheets API.
46. **Đừng test trên dữ liệu thật**: đã ghi `TESTXX` vào `AB1` của sheet thật rồi không xoá được, phải nhờ anh dọn. Muốn thử thì dùng bản copy.
47. **Lỗi API thường gặp**: 401 token thiếu/sai · 403 không đủ quyền · 422 thiếu trường (đọc `errors`) · 429 gửi nhanh → chờ rồi thử lại. **Không retry mù lệnh ghi** (xem #29).
48. **Idempotency là bắt buộc với mọi lệnh ghi**: trước khi tạo, kiểm tra đã tồn tại chưa (truyện trùng tên, link cột I đã có, reel đã comment trong sổ). Sau khi tạo, `GET` lại để chốt.

---

## 5. Nếu buộc phải dùng UI (phương án hybrid)

49. **Nếu buộc phải dùng UI cho một bước (hybrid)**: nguyên tắc không đổi — giao diện lạ thì **dừng** chứ không chạy "thử xem sao"; kết quả vẫn phải xác nhận bằng **API `GET`**, không lấy ảnh chụp màn hình làm bằng chứng duy nhất; không chạy 2 job cùng lúc trên cùng cửa sổ/tab; không tự mở lại browser của via (#31). Bài học UI chi tiết để ở `..\MMO\.opencode\LESSON.md` — chỉ đọc khi thực sự cần, không mang sang v2.
50. **Thứ tự trong một job hybrid**: bước API trước, bước UI sau, và bước UI phải ghi kết quả lại (id/link) để bước sau kiểm chứng được bằng API — tránh "làm tay xong không ai biết đúng sai".

---

## 6. Lỗi công cụ hay gặp (khi chạy bằng code)

51. **Thoát tiến trình đúng cách** (cập nhật 08/12/2026): thời dùng WebSocket thì phải `process.exit(0)` mới thoát; nhưng **Node 24 + `fetch`: gọi `process.exit()` ngay sau fetch làm crash libuv** (`Assertion failed ... uv async.c`, exit code `-1073740791`) — đã tái hiện 3/3 lần. Cách đúng hiện nay: `process.exitCode = code`; helper `src/exit.js` → `finish()`; event loop tự thoát (~0,7s, exit 0).
52. **Không sửa file `.js`/`.md` tiếng Việt bằng PowerShell `-replace`** (06/12/2026): ghi sai encoding → chữ thành ký tự rác, regex không khớp mà không báo lỗi. Dùng editor UTF-8 hoặc `fs.readFileSync(...,'utf8')`.
53. **Không dùng `Tee-Object` cho log chạy dài** (06/12/2026): file bị khoá bởi tiến trình trước → ghi stdout lỗi, job treo im lặng. Cho script tự ghi log + ghi từng kết quả ra `.jsonl` ngay (crash giữa lô không mất dữ liệu).
54. **JSON ghi bằng PowerShell 5.1 có BOM** → `JSON.parse` fail âm thầm (#25).
55. **ChatGPT/LLM không trả lời theo mẫu cố định** (05–07/12/2026): mẫu câu đổi 4 lần (`Đã đo đủ` → `Đã kiểm tra đủ` → `Đã thống kê đủ` → `Cập nhật lúc…`). Nếu còn dùng nguồn này: pattern phải rộng, số có thể ở dạng `565,16 nghìn`, sticker có thể là 🟡 hoặc ☣️, và luôn có đường **đọc lại** kết quả (`--parse-only`) thay vì gửi lại.
56. **Mốc thời gian phải bám đúng câu của lần đo hiện tại** (07/12/2026): câu "so với báo cáo lúc 22:14 ngày 05/12" nằm sau sẽ ghi đè mốc nếu lấy match cuối cùng.
57. **Đơn vị chữ khi parse số**: `triệu / nghìn / ngàn / K / M`. Regex `([\d.,KM]+)` **bỏ mất "triệu"** → 3,3 triệu thành 3. Bắt theo ngữ cảnh.
58. **Preflight môi trường trước mỗi lượt**: token/quyền có thể bị thu hồi, app có thể bị hạn chế, file `data/` có thể mất. Kiểm tra trước bằng 1 lời gọi `GET /me` hoặc `GET /me/accounts`; fail thì **báo anh**, không cố vòng vo bằng code.
59. **Đừng hard-code id/port/đường dẫn token**: page_id, via, thư mục dữ liệu thay đổi theo phiên. Truyền qua tham số/env, đọc từ `data/`.
60. **`skill-creator`**: `quick_validate.py` đọc file bằng encoding mặc định → Windows báo `UnicodeDecodeError` với tiếng Việt; chạy kèm `$env:PYTHONUTF8="1"`.

60b. **`clasp` 3.4.1**: `appsscript.json` phải nằm **trong `rootDir`** (không phải cạnh `.clasp.json`), nếu không báo *"Project contents must include a manifest file named appsscript"*. Đã sửa: manifest đặt ở `appscript/src/appsscript.json`, `rootDir: "src"`. Lệnh đúng: `clasp push -f`.

60c. **Apps Script API signature**: `Range.setBorder(top, left, bottom, right, vertical, horizontal, color, style)` — **đúng 8 tham số**, truyền 10 sẽ lỗi *"Tham số ... không khớp với chữ ký"*. `applyRowBanding(theme, showHeader, showFooter)` — dòng đầu của range bị tô màu riêng nếu `showHeader=true`, nên để `false` khi range bắt đầu từ dòng 2. Ngoài ra: format 1000 dòng × 9 tab mỗi lần mở menu rất chậm → phải cache bằng Script Property (`LAYOUT_<tab>`) và chỉ format khi header đổi.

60d. **Phân vai MCP vs Job** (bài học 08/12/2026): MCP Sheets **chỉ được ghi DỮ LIỆU** (append/update values). **Cấu trúc tab, header, độ rộng, viền, dropdown, màu** phải do job (`SETUP`/`FORMAT`) làm — vì đó là nguồn sự thật duy nhất. Lần đầu em ghi cả giá trị lẫn format bằng script ngoài → lệch với `COLUMN_WIDTHS`/banding của job, sheet trông "vỡ" (cột bị bóp, nền xanh cũ). Muốn em chạy được job thì phải deploy Web App, không thì MCP chỉ ghi value.

---

## 7. Những gì bản v2 phải làm khác (tổng kết)

61. Bỏ hẳn: điều khiển trình duyệt (DOM/selector/toạ độ chuột/clipboard OS/SendKeys) — thay bằng HTTP.
62. Thay: ChatGPT bằng API ảnh (đã chứng minh); CKEditor bằng CMS API (đã chứng minh); ghi sheet bằng UI → Sheets API (chưa làm).
63. Phải làm ngoài API: **cắt video** (ffmpeg) và **tìm reel** (API không có feed khám phá).
64. Giữ nguyên: nghiệp vụ (mục 3), nguyên tắc kiểm chứng (mục 1), quy tắc "1 lần ghi duy nhất" và "không tự suy vàng từ số view".

---

## 8. Bài học công cụ mới (09/12/2026)

65. ⚠️ **Ô checkbox trống đọc ra `false`, không phải rỗng**. Cột `LINKED`/`STORY_VERIFIED` có validation cho 1.000–10.000 dòng → `getLastRow()` trả về ~5.000, và `readObjects` tưởng mọi dòng đều có dữ liệu (Sheet `Reel` hiện ra 4.999 dòng trong khi chỉ có 330 reel thật). Hệ quả kép: (a) ghi lại bảng Reel sẽ kéo theo hàng nghìn dòng rỗng; (b) `appendRow` chèn dữ liệu mới xuống **dưới đáy 5.000 dòng FALSE**. Đã sửa: `readObjects` bỏ qua ô `false` khi xét "dòng có dữ liệu", và `upsertReel` ghi vào dòng `số reel thật + 2` thay vì `appendRow`.
66. **Trigger mỗi 5 phút phải thoát trước khi `ensureAllTabs`**: `ensureAllTabs` áp validation cho 9 tab (chậm), nhân 288 lượt/ngày là ăn hết hạn mức 90 phút. Cách đúng: đọc 1 cột `Queue.STATUS`, rỗng thì `return` ngay.
67. **Appsscript không có trigger 6 phút**: chỉ nhận `everyMinutes(1|5|10|15|30)` → dùng 5 phút + `TIME_BUDGET_SECONDS` để tự dừng trong lượt.
68. **Hàm gọi từ trigger không được mở popup**: `showResult` chỉ chạy trong context menu. Mọi việc hẹn giờ phải có hàm riêng (`runQueueTrigger`, `runHealthTrigger`, `enqueueDailyStats`…) chỉ dùng `writeLog` + Telegram.
69. **`clasp push` xoá file trên remote khi file local đã xoá** (đã kiểm chứng bằng `clasp pull` sang thư mục khác: remote còn đúng 17 file). Nhưng phải cập nhật `filePushOrder` trong `.clasp.json`, nếu không push báo lỗi thứ tự.
70. **`clasp run` không dùng được** với project này (`Error code NOT_FOUND` — chưa có deployment kiểu API executable). Muốn chạy hàm từ CLI phải bật `executionApi` + `clasp deploy`; hiện phải bấm menu trong Sheet để kiểm chứng.
71. ⚠️ **Đừng gọi Graph 1 HTTP/page.** Lượt 14:18 ngày 09/12: code gọi `video_insights` riêng cho từng page → 23/40 dòng Queue lỗi *"Không thể tìm nạp url vì quá nhiều lưu lượng truy cập"* (giới hạn tần suất theo host của UrlFetch). Cách đúng: gộp insights của **cả nhóm 10 page vào 1 batch** (50 sub-request/call), chờ ~0,8s giữa các call, và thử lại 4 lần với backoff. Lỗi tạm thời phải để `PENDING` (tự chạy lại) chứ không đánh `ERROR` ngay; `ATTEMPTS` phải tăng ở **mọi** loại job, không chỉ LINK/POST.
72. **ID hiển thị vs khoá chống trùng**: `Reel.ID` đánh lại 1..n theo thứ tự hiển thị (anh muốn 1,2,3…) thì **không được** dùng nó làm tham chiếu — `Stats.REEL_ID` phải lưu **id Facebook của reel**. Đổi lại: 715 dòng Stats cũ đã map id nội bộ → id Facebook, sau đó `Reel` mới được đánh lại số.
73. **Giờ phải cùng một dạng**: Facebook trả `2026-12-09T05:30:43+0000` còn tool ghi `2026-12-09 12:30:43`. Luôn chuẩn hoá bằng 1 hàm (`timeText`) về `yyyy-MM-dd HH:mm:ss` theo `Asia/Saigon` trước khi ghi sheet, nếu không mỗi cột một kiểu.
74. ⚠️ **Đổi header tab là phải xoá data validation cũ.** Queue đổi layout nhưng cột F vẫn còn dropdown cũ (`PENDING_TRIM/READY/POSTED/ERROR`) sót lại → ô hiện giá trị cũ trông như dữ liệu rác. `ensureSheet` giờ gọi `clearValidations` + có `LAYOUT_VERSION` để ép format lại 1 lần khi nâng cấu trúc.
75. **Chiều cao dòng phải tự canh, không set lại mỗi lượt.** `setRowHeights(2, total-1, 50)` kéo cả 1.000 dòng → sheet dài. Đúng: chỉ dòng **có dữ liệu** mới cao; và chỉ ghi khi **số dòng dữ liệu thay đổi** (lưu stamp vào Script Property), nếu không mỗi lần chạy lại "dãn" sheet.

---

## 9. Bài học tách file / refactor (13/12/2026)

76. **Tách file lớn phải verify bằng số, không bằng mắt.** Cách làm đúng: tách theo "block khai báo cấp cao nhất" (`function|const|let` ở cột 0), rồi so **số định nghĩa trước và sau** (lúc tách: 247 → 247) + quét **trùng tên hàm/hằng** toàn project (phải 0). Lần tách đầu đã sai ranh giới: lấy mốc là **dòng khai báo của block kế** thay vì **dòng comment đầu block kế** → comment của hàm sau bị dính vào cuối hàm trước, sinh comment lặp 2 lần và comment mồ côi cuối file (code vẫn chạy, nhưng bẩn).
77. ⚠️ **Đừng dùng regex `[\s\S]*?` + `\s*$` để dọn comment.** Regex `/\s*(\/\*\*[\s\S]*?\*\/)\s*$/` tưởng là "xoá comment ở cuối file", thực tế `\s*$` buộc nó **bung từ comment đầu file tới comment cuối** và xoá sạch code ở giữa: 12 file bị hỏng, định nghĩa tụt 247 → 170. Muốn dọn comment: **xử lý theo dòng** (line-based), tìm block comment bằng vị trí dòng, và sau mỗi lần sửa hàng loạt **bắt buộc** chạy lại: `node --check` · đếm định nghĩa · harness mô phỏng.
78. **Đã push `clasp` trước khi refactor nên khôi phục được trong 1 phút**: `clasp pull -f` sang thư mục khác là có lại đúng bản vừa push. Quy tắc: **trước mọi thao tác refactor hàng loạt, `clasp push -f` (+ `git commit`) trước**, đừng tin "chỉ sửa comment thôi".
79. **Đổi tên file trong Apps Script an toàn, đổi tên hàm mới nguy hiểm.** `clasp push` xoá file remote không còn ở local, nhưng hàm vẫn còn nên code vẫn chạy; **trigger lưu tên hàm** → đổi tên hàm phải cài lại trigger. `filePushOrder` trong `.clasp.json` phải cập nhật theo tên file mới, không thì push báo lỗi thứ tự.
80. **`clasp run` vẫn không dùng được** (xem #70) → kiểm chứng tĩnh trước khi nhờ anh bấm menu:
    - `node --check` từng file `.gs` (copy sang `.js`)
    - đếm định nghĩa + quét trùng tên
    - quét hàm HTML gọi qua `google.script.run` xem có định nghĩa không
    - chạy harness node mô phỏng `jobProcessQueue` (LINK phải ra `LINKED = true`, job lạ phải `ERROR` chứ không treo)
81. **Đọc số từ Sheet phải hiểu định dạng người Việt.** Ô ghi `5.000` mà `Number('5.000')` = **5** → ngưỡng vàng sai 1000 lần. `coerceConfig` giờ nhận dạng `^\d{1,3}(\.\d{3})+$` là dấu ngăn nghìn trước khi parse.

---

## 10. Nhập dữ liệu hàng loạt vào Sheet (13/12/2026)

82. **Sheet nguồn 16 MB đọc bằng gviz** (`/gviz/tq?tqx=out:csv&gid=<gid>`) — không cần service account, không cần cookie. Nhưng CSV có ô nhiều dòng + escape `""` → **phải parse bằng state machine**, không dùng `split(',')`. Script dùng lại: `tempt/import-stories.js` (`node tempt/import-stories.js` chạy khô, `--go` ghi thật).
83. **Link Doc của story BẮT BUỘC có `&tab=`**: doc nhiều truyện, thiếu `tab` thì `buildStoryFromDoc` export cả file → tạo truyện sai. Script import **chặn ngay** nếu link không có `tab=`. (`tab=t.0` là tab đầu tiên — hợp lệ.)
84. **Đếm video thật trước khi quyết số story.** Anh nói 20 nhưng thư mục chỉ có 19 file (thiếu 409/410/414) → phải hỏi lại chứ không tự bịa story thứ 20. ID mới = thứ tự STT tăng dần (408→1, 411→2, …, 466→19).
85. **Xoá dòng trống dư để `row = ID + 1`** rồi mới ghi: dòng 2 = ID 1. Công thức cột `COMMENT` (K) phải ghi **theo từng dòng** (`&J2`, `&J3`…), không kéo 1 công thức cho cả cột. Sau khi xoá 1 dòng, Google tự dời tham chiếu của các công thức cũ (`J22` → `J21`) — đã kiểm chứng.
86. **Trạng thái sheet 13/12/2026 (sau khi anh dọn)**: `Page` / `Reel` / `Stats` / `Queue` **trống**; `Story` có 116 dòng — 19 story mới (ID 1–19, đủ Doc/Caption/Prompt) + 97 story cũ (ID 20–116), trong đó **42 story ID 75–116 chỉ có Story mẫu, thiếu Doc + Caption + Prompt** → chưa gắn link được cho tới khi bổ sung. Video `story-video` đã đổi tên 1..19 khớp ID.
87. ⚠️ **Luôn chạy preflight 19 doc trước khi gắn link** (`tempt/test-build.js` — nạp thẳng `buildStoryFromDoc` từ `CmsClient.gs` rồi chạy trên doc thật). Batch 13/12 phát hiện 2 doc lỗi mà nhìn sheet không thấy:
    - **ID 1 (STT 408)**: tiêu đề `CHAPTER 2` bị **dính vào cuối đoạn** ("...answered for meCHAPTER 2: The Empty Seat") → đếm chỉ 4 phần. Đã sửa bằng hàm `splitGluedHeadings()` trong `CmsClient.gs` (tách dòng trước `PART|CHAPTER n:`/`–`); sau khi sửa: 5 phần.
    - **ID 3 (STT 412)**: doc chứa **2 bộ chương** (CHAPTER 1–5 rồi CHAPTER 2–5 bản khác) → 9 phần. Không thể tự sửa, phải sửa doc.
88. **Không tự bịa dữ liệu khi thiếu**: thấy doc chỉ 4 phần hay 9 phần thì dừng và báo anh, không cắt bừa cho đủ 5 — vì truyện sai sẽ được publish công khai.

## 11. Cột id dài trong Sheet (13/12/2026)

89. ⚠️ **Đọc giá trị thật trước khi kết luận "mất chữ số"**. Anh báo ô `PAGE_ID` hiện `1,57995E+15`, em kết luận ngay "đã mất 6 số cuối" → **SAI**. Đọc `valueRenderOption=UNFORMATTED_VALUE` thì giá trị vẫn đủ `1579953365198230`, chỉ là kiểu **number**. Lý do: page id 16 chữ số ≈ 1,6×10^15 < 2^53 (≈9,007×10^15) nên **float64 biểu diễn chính xác**; chỉ hiển thị bị đổi sang ký pháp khoa học. Nhưng **reel id 17 chữ số (~6×10^17) thì mất số thật**. → Muốn biết có mất hay không: đọc UNFORMATTED + so độ dài chuỗi, đừng suy từ ảnh chụp.
90. **Nguyên nhân gốc**: `NUM_FORMATS` khai `Reel/Stats/Queue.PAGE_ID = '0'` (số) trong khi `Page.PAGE_ID = '@'`. Đã sửa cả 3 về `'@'`, thêm `textColumns(name)` và cho `writeBlock()` **ép `setNumberFormat('@')` trước khi `setValues`**, `updateCell()` ép text nếu là cột id.
91. **`appendObject` bỏ `appendRow`**: đổi sang `writeBlock(name, lastDataRow(sheet, maxRows) + 1, [row])` để không bị trượt xuống dưới vùng checkbox `FALSE` (đúng bài học #65) và được hưởng luôn việc ép định dạng text.
92. **Sửa dữ liệu cũ phải ghi lại giá trị, không chỉ đổi format**: `repeatCell` numberFormat TEXT không chuyển số → text. Phải `PUT values` với `valueInputOption=RAW` và **chuỗi** id. Đã sửa 10 dòng `Page.PAGE_ID`, đọc lại thấy `"1579953365198230" (string)`.

## 12. Cắt caption để đăng reel (13/12/2026)

93. **Caption đăng reel = bỏ header "PART 1" + GIỮ khối hook & CTA, cắt từ tiêu đề "PART 2:"**. Hàm `captionForPost()` trong `JobPost.gs`: `isPartOneHeader` (chỉ bỏ khi nằm trong **2 dòng có chữ đầu tiên**, ≤120 ký tự), `isPartTwoStart` (cắt khi dòng **bắt đầu** bằng `PART|CHAPTER 2` **và không phải hook**; fallback: `NEXT PART IN/BELOW`, `FULL/WHOLE STORY IN/BELOW`, `LINK IN (FIRST) COMMENT`).
    - ⚠️ Yêu cầu đã đổi **2 lần** (14/12/2026): lần 1 "cắt từ 🔥 PART 2 IS READY" → lần 2 "giữ dòng hook" → lần 3 (chốt) **"giữ cả dòng `Still following along? Drop a ❤️ or comment YES…`"**, chỉ cắt từ `PART 2:` trở xuống.
    - Vì hook chứa "PART 2 IS READY" nên `isPartTwoStart` phải loại trừ hook (`isHeading && !isHook`), nếu không sẽ cắt ngay ở dòng hook.
    - Kết quả ID 3: 7141 → **3732 ký tự**, 3 dòng cuối đúng: câu kết truyện · dòng hook · dòng CTA. Test 10 ca biên + 74 caption thật: 0 lỗi.
    - Caption trong Sheet chứa **cả phần 2** sau CTA (ID 3: 51 dòng, ID 6: 126 dòng) → nếu không cắt thì bài đăng lẫn truyện phần 2.
94. **Đo trước khi viết regex**: quét 74 caption thật trong sheet → **74/74 đều có mốc `PART 2`**, 63 cái header `PART 1` đứng riêng, 2 cái dạng `PART 1: Tên chương`, 0 cái dùng `NEXT PART`. Nhờ vậy biết chắc mẫu chính là `PART 2` và giữ các mẫu còn lại làm dự phòng.
95. **Test 2 lớp**: 11 ca biên nhân tạo (không có PART 1, PART 1:, PART 1: Tên, chữ thường, PART 2 giữa câu, không có mốc, NEXT PART, link in first comment, PART 1 ở dòng 4 phải **giữ nguyên**, rỗng) + chạy trên 74 caption thật, kiểm 3 điều: không còn header, không còn CTA, không ngắn bất thường (< 500 ký tự). Kết quả 0 lỗi.
96. **Đăng bài từ Drive**: menu `Job → Đăng bài` gọi `postQueuePlan()` — quét thư mục `video/`, tên file phải là `<STORY_ID>.mp4`, khớp với `Page.STORY_ID`; bỏ qua page đã có POST `DONE`, đang `PENDING/RUNNING`, hoặc chưa có video. Hiện **xem trước + hỏi Yes/No** rồi mới `enqueueJob('POST', ...)`. **Đăng bài mới KHÔNG cắt video** — chỉ reup mới cắt; ffmpeg ở đây chỉ dùng để scale video dưới 540×960.
97. ⚠️ **`Exception: Những hàng đó nằm ngoài giới hạn`** (13/12/2026): Google tự **co số dòng** của tab khi xoá dòng — `Story` còn **955** trong khi schema cần 1.000 → mọi `getRange(..., 1000, ...)` trong `applyLayout`/`clearValidations` nổ. Fix: thêm `ensureCapacity(sheet, totalRows, totalColumns)` (tự `insertRowsAfter`/`insertColumnsAfter`) và gọi ở `ensureSheet`, `applyLayout`, `writeBlock`, `updateCell`. Đã nới `Story` lên 1.000 dòng bằng API. → Bài học: **đừng tin tab còn đủ dòng**, luôn kiểm `getMaxRows()` trước khi getRange theo `rowsFor(name)`.

## 13. Log và Queue (13/12/2026)

98. ⚠️ **Log bị lộn thứ tự trong cùng 1 lô**: `flushLogBuffer` gom 10 dòng rồi `insertRowsBefore(2, n)` + `setValues(rows)` theo **thứ tự ghi** → dòng cũ nhất của lô nằm trên. Fix: `LOG_BUFFER.slice().reverse()` trước khi ghi. Đã sắp lại 26 dòng Log cũ bằng API (sort theo cột A giảm dần).
99. **Đăng reel: mỗi lượt trigger chỉ 1 việc POST** (anh chốt lại 13/12/2026 — bỏ phương án giãn cách 2 phút vì tốn hạn mức 90 phút/ngày). `jobProcessQueue` cắt `postJobs.slice(0, 1)`; trigger 5 phút đăng 1 reel → cách nhau ≥ 5 phút. Đã bỏ `POST_SPACING_MINUTES`, `runPostTrigger` và nhóm trigger `post`.
    - Ban đầu em làm 2 phút + trigger 1 phút: đúng ý "cách 2 phút" nhưng chạy 1 phút/lượt suốt ngày sẽ ăn hạn mức → **anh sửa lại**, đây là quyết định của anh, không tự ý đổi lại.
100. **Popup chọn page (`PostPicker.html`)**: bảng page + video + dung lượng + trạng thái, tick từng page, tìm kiếm, chọn tất cả. Server: `postPickerData()` (kế hoạch đăng) và `enqueuePostSelection(items)` → `enqueueJob('POST', ...)`.
101. ⚠️ **"Mất format" ô STATUS dòng đầu Queue**: không phải mất dropdown (validation vẫn còn) mà **conditional format bị lệch 1 dòng** — rule `TEXT_EQ DONE` có `startRowIndex = 2` (dòng 3) nên dòng 2 không được tô. Sửa bằng `updateConditionalFormatRule` đưa `startRowIndex` về 1, đồng thời bump `LAYOUT_VERSION` 5 → 6 để lần "Cập nhật" sau tự áp lại màu. Bài học: **kiểm rule CF bằng API** (`sheets(...conditionalFormats)`) chứ đừng đoán theo ảnh.
102. ⚠️ **Popup Đăng bài báo "chưa đăng" dù đã đăng**: `postQueuePlan` so `page.page_id` (id Facebook 16 số) với `Queue.PAGE_ID` (id **nội bộ** 1..n) → không bao giờ khớp. Đúng phải dùng `page.id`. Đồng thời frontend đọc `DATA.posted` mà server **không trả** → luôn hiện "chưa đăng".
    - Sửa: hàm mới `postPageList()` trả **mọi page ACTIVE** kèm `status` (`posted` + giờ đăng · `pending` · `ready` · `nofile`) và `note`; popup chỉ cho tick `ready`/`pending`, page đã đăng thì khoá.
    - Test bằng harness `tempt/test-postplan.js` (nạp thẳng `postPageList` + dữ liệu thật Page/Queue + tên file) → 10/10 page ra `posted`, đúng như thực tế.
103. **UI popup Đăng bài** theo phong cách `PagePicker` (biến CSS `--brand/--accent`, `.head/.bar/.body/.foot`, `.tag`): checkbox chọn tất cả nằm ở **header bảng** (bỏ 2 nút "Chọn tất cả"/"Tải lại"), tìm kiếm ngay trên bảng, nút chính bo góc + đổ bóng, badge đếm page ngay trên header.

## 14. Hạn mức và mốc đăng (13/12/2026)

104. ⚠️ **Bộ đếm hạn mức hiện `unknown`**: `appsscript.json` khai `oauthScopes` **thiếu** `https://www.googleapis.com/auth/userinfo.email` → `Session.getActiveUser().getEmail()` trả chuỗi rỗng, `getEffectiveUser()` cũng rỗng. Fix: thêm scope đó vào `appsscript.json` (phải **uỷ quyền lại**), và chuỗi dự phòng: active → effective → Script Property `OWNER_EMAIL` → `'chủ sheet'`; `runWithLock` gọi `rememberOwnerEmail()` để lưu 1 lần.
    - Lưu ý: bộ đếm cũ nằm ở key `RUNTIME_<ngày>_unknown` → bấm **Đặt lại bộ đếm** một lần cho sạch.
105. ⚠️ **Google Sheets serial date**: `serial × 86400000 + Date.UTC(1899,11,30)` đã là giờ **hiển thị** (naive). Em cộng thêm +7h nên backfill ra `02:41` trong khi log là `19:41` → phải sửa lại. Khi đọc số serial, **không cộng offset múi giờ**.
106. **`Page.POSTED_AT` (cột J)**: thêm cột để mốc "đã đăng" **không phụ thuộc Queue** (JobCleanup xoá Queue sau 3 ngày). `publishQueuedReel` ghi `Page.POSTED_AT` + truyền `postedAt` cho `upsertReel`; `postPageList` ưu tiên `Page.POSTED_AT`, Queue chỉ là dự phòng. Đã backfill 10 page (19:41 → 19:50 ngày 13/12).
107. **Hạn mức khi share Sheet cho người khác** (anh hỏi 13/12/2026): script gắn trong Sheet chạy **dưới tài khoản người bấm menu**, sau khi người đó uỷ quyền lần đầu → mỗi người có 90 phút/ngày riêng, bộ đếm ghi `RUNTIME_<ngày>_<email>`.
    - **Ngoại lệ quan trọng**: **trigger chạy dưới tài khoản đã cài trigger**, không phải người đang mở Sheet. Vì vậy phải chia nhóm hẹn giờ cho từng tài khoản (popup Hẹn giờ có cột "người bật").
    - Google có thể **không trả email** cho người được share (tài khoản khác domain) → `accountKey()` dùng email nếu có, không thì ID riêng lưu ở `UserProperties`; khi đó bộ đếm hiện `tài khoản <id>` (anh không muốn thêm mục menu đặt tên → đã bỏ).
    - Chỉ người có quyền **Sửa** mới bấm được menu; người chỉ Xem thì không chạy được.

## 15. App Development vs Live — nguyên nhân reel "chỉ admin thấy" (14/12/2026)

108. ⚠️ **Reel/comment do API tạo nhưng chỉ admin thấy** (page "Trang không có vấn đề gì", API báo `published: true`, `privacy: EVERYONE`, `video_status: ready`): nguyên nhân là **app đang ở Development mode**, không phải page bị phạt, không phải token, không phải add Business. Meta: nội dung do app dev tạo **chỉ hiển thị với người có role trong app**.
    - Cộng đồng xác nhận: [thread 1042511105429821](https://developers.facebook.com/community/threads/1042511105429821), [1556556113153679](https://developers.facebook.com/community/threads/1556556113153679), [1557772012737709](https://developers.facebook.com/community/threads/1557772012737709), [SO 79143708](https://stackoverflow.com/questions/79143708/facebook-reels-published-privately-using-the-video-api).
109. ✅ **Cách sửa ĐÃ KIỂM CHỨNG (14/12/2026)**: **chỉ cần bật app sang Live** — KHÔNG cần App Review, KHÔNG cần Business Verification, khi chỉ dùng token của chính mình (system user).
    - Điều kiện bật: App settings → Basic điền đủ **Contact Email, Privacy Policy URL, Terms of Service URL, User Data Deletion, App Icon, Category, App Domain**; rồi vào menu **Đăng (Publish)** → phát hành. Dashboard mới **không có công tắc "App Mode"**, thay bằng mục **Đăng** (badge "Chưa đăng" → "Đã đăng").
    - Bằng chứng: trước Live, embed `plugins/video.php?href=/reel/<id>/` trả **"Unavailable — This video can't be embedded"** (HTML 1,5 KB). Sau Live, embed render **`<video>` thật, duration 30,0s, videoWidth 720**, tiêu đề đúng tên page → reel đã công khai.
    - Bài học phụ: **đừng kết luận "2 object khác nhau"** chỉ vì `facebook.com/<page-id>` redirect sang `facebook.com/people/<slug>/<615…-id>/` — đó là **URL kiểu mới của CÙNG một page**, không phải profile cá nhân.
110. **Icon app là trường bắt buộc để bật Live**, và Meta có **bug thật** hay từ chối icon hợp lệ: *"Settings saved, but your app icon couldn't be saved"* (mã `1357032`). Workaround đã có người thành công: **mở link App Settings bằng cửa sổ ẩn danh + đăng nhập lại**, dùng **Chrome** thay Firefox/Brave, tắt adblock/VPN, kéo crop hết cỡ → Apply → Save.
    - File icon chuẩn: **1024×1024, PNG/JPG, không alpha, không ICC, < 5 MB**. Bộ file dựng sẵn trong `C:\Users\PC\Downloads\GoldMine-icon-*.{jpg,png}` (baseline JPG 47KB là bản dễ qua nhất).
111. **Trang pháp lý cho App Live**: `docs/privacy.html`, `docs/terms.html`, `docs/data-deletion.html`, `docs/index.html` → bật GitHub Pages (Settings → Pages → branch `master` + folder `/docs`) → `https://bexanhtuoi.github.io/GoldMine/...`. Đã kiểm 4 URL trả 200, có email liên hệ thật.

## 16. Stats ghi VIEW rỗng (14/12/2026)

112. ⚠️ **`Reel.VIEW` và dòng `Stats` bị trắng dù reel vẫn có view**: `fbReelStatsMany` nuốt lỗi insights (rate limit / 80001 / không trả metric) → `view = null` → `applyPageReels` ghi `view = ''` **đè lên số cũ** và vẫn tạo dòng `Stats` rỗng; job vẫn `DONE` nên không ai biết.
    - Đã thấy thật: 12:01 ngày 14/12, 10 page ra VIEW trống + `Stats` 10 dòng rỗng, trong khi 10:00 cùng ngày có số (1/19/21/41…).
113. **Sửa 3 lớp**: (1) `fbReelStatsMany` trả `failed/error` khi sub-request có `error` hoặc thiếu `blue_reels_play_count`; `like/comment` = `null` thay vì `''`/`0`; (2) `applyPageReels` **bỏ qua reel lỗi** — không đè `VIEW`, không tạo dòng `Stats`, trả `{failed,error}`; (3) `runMeasureGroup` nếu **mọi reel của page đều lỗi** → `retryOrError(..., true)` để `PENDING` chạy lại (tối đa 3 lần) thay vì chốt `DONE`.
    - Dọn dữ liệu: điền lại `VIEW` cho 10 reel (0/1/19/21/41…), **xoá 10 dòng `Stats` rỗng** (dòng 82–91). Đọc lại: `Stats 80 dòng · VIEW trống còn 0`.
    - Còn 2 dòng `Reel` mồ côi (chờ anh quyết xoá): ID 2 = reel `1842239443360398` đã bị Facebook xoá; ID 12 = reel `1695647435449252` của page 11 (page 11 đã xoá khỏi tab `Page`).

## 17. Cờ khai báo AI khi đăng reel (14/12/2026)

114. **Đã gửi `is_ai_generated: true` khi finish reel** (trước đó tool **không** gửi — đã kiểm bằng grep: 0 chỗ trong 33 file).
    - `fbPublishReel` thêm `is_ai_generated: config.AI_LABEL_REELS !== false`; `Config.gs` thêm `AI_LABEL_REELS: true`; `Settings.gs` thêm NOTE; tab `Config` thêm dòng `AI_LABEL_REELS | true | ...`.
115. ⚠️ **`is_ai_generated` là field CHỈ GHI, không đọc lại được**: `GET /{video}?fields=is_ai_generated` → `(#100) Tried accessing nonexisting field`. Muốn biết Meta có nhận cờ thì phải xem nhãn trên giao diện/insights, không có API để kiểm.
    - Test chấp nhận cờ: đăng **DRAFT** (không công khai) 2 lần, cả `x-www-form-urlencoded` + `"true"` và **JSON + boolean `true`** (đúng payload `graphPost`) đều trả **200 success**. Draft xoá được bằng `DELETE /{video_id}` → **200**. Không để lại rác trên page.
    - Cờ chỉ áp cho reel đăng **sau** khi sửa; reel cũ không cập nhật được qua đường này.

## 18. Reup — chốt lại: làm LOCAL, không qua Apps Script (14/12/2026)

116. ⚠️ **Đã bỏ hướng reup qua Sheet**: em từng thêm (a) `postPageList` ưu tiên `video/reup/<ID>-reup.mp4` và (b) `captionForPost(raw,'reup')` bỏ hook/CTA. Anh chốt **reup chạy local bằng script** → **đã revert cả 2** về trạng thái cũ (GAS chỉ đăng bài thường).
117. **`scripts/reup.js`** (Node, chạy máy anh): đọc Sheet (SA) → page ACTIVE + `Story.CAPTION_FACEBOOK` → cắt `ffmpeg` → `ffprobe` kiểm → đăng bằng **system user token trong `data/fb-token.txt`** → đọc lại `publish_status`/`length` → ghi `data/reup-log.jsonl`. **Không ghi Sheet** (Thống kê hẹn giờ tự đo).
    - **Cắt ngẫu nhiên mỗi ngày**: đầu `0,5–1,0s`, đuôi `1,0–2,0s` (anh yêu cầu, không cố định 0,8s) → các ngày khác nhau về thời lượng. Ràng buộc: `≥15s` và nằm trong `[gốc−3,2 ; gốc−0,8]`.
    - Cache `story-video/reup/<STORY>-<ngày>.mp4`: trong ngày dùng lại, sang ngày cắt khung mới.
    - Chế độ A (anh chốt): **mỗi page reup chính video của page** (giữ 1 page = 1 story).
    - Chống trùng: đọc log, page đã `published` hôm nay thì bỏ qua (trừ `--force`).
    - Caption dùng đúng rule đăng bài (giữ hook + CTA, cắt từ `PART 2:`).
    - Chạy khô in kế hoạch; `--go` mới đăng; `--gap <phút>` giãn cách.
118. **Đã test chạy khô 10 page**: 0 lỗi; khung cắt random thực tế `0,55–0,73s` đầu, `1,02–1,63s` đuôi; file ra `27,7–28,4s`, `720×1280`; caption kết đúng dòng CTA. Cache 10 file ~60 MB trong `story-video/reup/`.
119. ⚠️ **Lỗi cache khi đăng thật**: lần `--go` đầu tiên báo *"file cắt không đạt"* vì code so thời lượng file **cache hôm nay** với khung random **vừa bốc lại** (mỗi lần chạy random mới → lệch). Fix: kiểm theo **khoảng cho phép** `[gốc−3,2 ; gốc−0,8]` (và `≥15s`), chỉ so chính xác khi vừa cắt mới.
120. ✅ **Page 1 (Eldridge Bradley) đăng thành công**: reel `1552887743345362`, `length 28.457`, `published: true`, `privacy: EVERYONE`, `from: Eldridge Bradley`, caption 5.269 ký tự (cache cắt đầu 0,59/đuôi 1,02 hôm nay). Kiểm bằng Graph độc lập, không dựa console.
    - Ghi chú vận hành: script chạy nền `--pages 2-10 --go --gap 5` (cách 5 phút) để tránh đăng dồn; log ở `data/reup-log.jsonl`.
121. ✅ **Chạy thật 10/10 page (14/12/2026, 17:17–17:57)**: mỗi page có **2 reel** (bản gốc + bản reup). Kiểm bằng Graph: `published: true`, `privacy: EVERYONE`, `from` đúng page, `length` **27,708–28,457s** (random cắt khác nhau mỗi page), `publish_status: published`.
    - View đo ngay sau đăng: **0** (riêng 1 page được 1) — insights trễ, phải đo lại sau 1–2 giờ mới có nghĩa.
    - ⚠️ **Job nền bị kill ở 60s** nếu đặt `timeout` nhỏ: shell nền vẫn áp timeout. Phải đặt timeout ≥ thời lượng dự kiến (10 page × gap 5 phút ≈ 50 phút → timeout 3.000.000ms).
    - Token đặt ở `data/fb-token.txt`, `git check-ignore` xác nhận đã bị ignore (không lọt Git).

## 19. `appendObject` ghi đè dòng cuối (14/12/2026)

122. ⚠️ **Thêm page bị ghi đè lên dòng cuối (Page ID 10)**: hôm trước em đổi `appendObject` từ `appendRow` sang `writeBlock(lastDataRow(...) + 1)` để né vùng checkbox `FALSE`. Nhưng **`lastDataRow()` trả SỐ DÒNG có dữ liệu**, không phải số dòng cuối:
    - 10 dòng dữ liệu (dòng 2–11) → hàm trả `10` → `+1 = 11` → **ghi đè đúng dòng cuối**.
    - Đúng phải là `+2` (dòng 1 là header).
123. **Fix**: `writeBlock(name, lastDataRow(sheet, sheet.getMaxRows()) + 2, [row])`. Test harness `tempt/test-append.js` (3 ca: tab trống → dòng 2 · 10 dòng → dòng 12 · 1 dòng → dòng 3) — pass cả 3.
    - Ảnh hưởng mọi chỗ dùng `appendObject`: thêm Page, thêm key ENV (`setToken`), thêm Via (seed), thêm key Config (`setConfigValue`).
    - Kiểm dữ liệu sau lỗi: `Page` 10 dòng nguyên vẹn (Wanda Jae vẫn ở dòng 11), `Via` 2 dòng, `ENV` 7 key, `Config` 29 key → **không mất dữ liệu**.
    - Cần anh thêm lại page đã định thêm (nếu trước đó bị đè) — lần này sẽ ghi đúng dòng 12.

## 20. Dashboard web app + quy tắc ghi Sheet (14/12/2026)

124. ⚠️ **Không bao giờ ghi dấu `'` ở đầu ô** (anh chốt 14/12/2026). Đã thêm `stripLeadingApostrophe()` trong `writeBlock()` + `updateCell()` (SheetStore.gs) → mọi chữ/số rơi vào ô đều bị bỏ `'` đầu. Cột id dài vẫn ép định dạng `@` trước khi ghi (không dùng mẹo `'`).
125. ⚠️ **`clasp push` báo "A file with this name already exists"** khi có `.gs` và `.html` **trùng tên** (`Dashboard.gs` vs `Dashboard.html`). Cách tránh: đặt tên khác nhau — server `Dashboard.gs`, trang `DashboardPage.html`, CSS `DashboardCss.html`, JS `DashboardJs.html`; nhớ thêm cả 4 vào `filePushOrder` trong `.clasp.json`.
126. ⚠️ **`include()` + `<?!= include('X') ?>`**: `include()` dùng `HtmlService.createHtmlOutputFromFile()` → file phải là **HTML hợp lệ**. CSS/JS để thuần (không có `<style>`/`<script>`) → lỗi *"Malformed HTML content: (function () {…"*. Đúng: `DashboardCss.html` mở `<style>` đóng `</style>`, `DashboardJs.html` mở `<script>` đóng `</script>`, còn `DashboardPage.html` chỉ đặt `<?!= include('DashboardCss') ?>` (không bọc lại thẻ).
127. ⚠️ **Mobile cho web app GAS phải dùng `.addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')` trên HtmlOutput** (trong `doGet`). Meta `<meta name="viewport">` viết trong file HTML **bị GAS strip mất**; thiếu `addMetaTag` → wrapper mở ở layout viewport 980px → chữ bé tí trên điện thoại. Đã kiểm: sau khi thêm, outer `innerWidth = 390` và iframe `= 390` (DPR 1).
    - Lưu ý khi test headless: emulation `mobile + deviceScaleFactor > 1` báo `iframe innerWidth = deviceWidth / DPR` (ảo giác của DevTools cho OOPIF, không phải lỗi trang) — test DPR1 để so.
128. **Deploy web app bằng Apps Script REST API** (không cần bấm UI):
    - `appsscript.json` thêm `"webapp": {"executeAs":"USER_DEPLOYING","access":"ANYONE_ANONYMOUS"}` → `clasp push`.
    - `POST projects/{id}/versions {description}` → `POST projects/{id}/deployments` với body là **DeploymentConfig phẳng** `{scriptId, versionNumber, manifestFileName:'appsscript', description}` (không bọc `deploymentConfig`, không có field `webapp` trong API này — webapp lấy theo manifest). Response có `entryPoints[0].webApp.url`.
    - Cập nhật: `POST versions` mới → `PUT projects/{id}/deployments/{deploymentId} {deploymentConfig:{...versionNumber mới}}` — entryPoints (webapp config) giữ nguyên, URL không đổi.
    - Script phụ: `tempt/update-dashboard-deploy.js` (dùng token trong `~/.clasprc.json`, deploymentId lưu `tempt/deploy-result.json`).
129. ⚠️ **`dashRows` chậm 10,9s → còn 3,4s** vì đọc cột A của Queue 30.001 dòng = **5,5s** (Reel/Stats/Log mỗi tab 10.000 dòng ≈ 1,1s). Fix: `dashLastRow()` dùng `sheet.getLastRow()` cho tab **không có checkbox** (Queue/Stats/Log/Page…) và **quét cột A theo khối 500 dòng** cho `Reel`/`Story` (checkbox FALSE kéo dài cả tab làm getLastRow = 10.000). Web app response ~4–5s (gồm overhead GAS ~1s).
130. **Dashboard** = `Dashboard.gs` (`doGet` + `dashboardData()` + `doGet?api=json` để test) + `DashboardPage.html` + `DashboardCss.html` + `DashboardJs.html`; gọi server qua `google.script.run.dashboardData()`, không dùng template cho dữ liệu.
    - **8 tab**: Tổng quan · Page · Story · Reel · Stats · Queue · Log · Via (**đã bỏ tab Cấu hình 14/12/2026** — payload cũng không còn `config`/`env`, chỉ đọc 7 tab dữ liệu).
    - Thiết kế: mobile-first (sidebar → tab cuộn ngang, bảng → thẻ `.mcard`, breakpoint 820px), sáng/tối theo `prefers-color-scheme`, font hệ thống, số `tabular-nums`, 1 màu nhấn `#1d4e76`, chart SVG tự vẽ (view luỹ kế, gom lần đo cách nhau ≤4 phút, mỗi reel lấy max đã thấy), hover tooltip.
    - **Lọc + sắp xếp + tìm kiếm ở mọi tab dữ liệu**: mỗi tab có `.tools` (ô tìm kiếm + select cột sắp xếp + nút đổi chiều) và chip lọc (Page: ACTIVE/PAUSED/STOPPED · Story: Đủ/Thiếu/Có link · Reel: Chưa đủ/Vàng/Đã gắn · Queue: Chờ/Lỗi/Xong · Log: Lỗi). Tìm kiếm `fold()` bỏ dấu tiếng Việt; gõ tới đâu chỉ vẽ lại `#listArea` (giữ focus ô tìm kiếm), khi có từ khoá thì bỏ giới hạn 50 dòng. **Sắp xếp mặc định theo ID tăng dần** (Queue ID giảm = mới nhất trước, Log theo thời gian) — anh yêu cầu 14/12/2026 vì để View desc thì ID nhảy lộn xộn.
    - Link Dashboard: `dashboardUrl()` = `Config!DASHBOARD_URL` (bản tĩnh GitHub Pages, dòng 31 tab Config). Link gửi kèm **cuối báo cáo Telegram 07:00** (`telegramLong(title, lines, footerHtml)` — tham số thứ 3 chèn HTML ở tin cuối).
    - ⚠️ **Bug Google với web app mới deploy (Oct–Dec 2026)**: mở link `/exec` bằng tài khoản Google (nhất là máy đăng nhập nhiều tài khoản) → trang Drive *"Sorry, unable to open the file at this time"* (access-layer trả 400, `doGet` không chạy); mở ẩn danh / không đăng nhập thì chạy. Issue Tracker 574946511, 578317472. **Cách xử lý đã chọn (anh chốt 14/12/2026)**: làm bản tĩnh `docs/dashboard.html` trên GitHub Pages (`https://bexanhtuoi.github.io/GoldMine/dashboard.html`), dữ liệu `fetch()` từ `.../exec?api=json` vì endpoint có **`access-control-allow-origin: *`** → mở được trên mọi máy, không phụ thuộc đăng nhập. Build lại: `node tempt/build-static-dashboard.js` (chèn shim `window.google.script.run` bằng fetch). Web app vẫn giữ để làm **nguồn dữ liệu JSON**.
    - **Đã bỏ** mục menu `Job → Mở Dashboard` và key `DASHBOARD_APP_URL` (anh yêu cầu 14/12/2026) — chỉ còn 1 link tĩnh gửi kèm báo cáo.
    - Preview local để soi UI: `node tempt/build-preview.js` → `tempt/preview/dashboard.html` (chèn dữ liệu thật + stub `google.script.run`), mở bằng Chrome + DevTools MCP (cần `chrome --remote-debugging-port=9333 --headless=new`).
    - Web app mở bằng link là ai cũng xem được (ANYONE_ANONYMOUS, quyền chỉ đọc dữ liệu) — không chứa token nào trong payload.

## 21. v3 — Bỏ Graph API, chuyển UI (15/12/2026)

131. ⚠️ **Facebook hạn chế Business/app vì automation API** (anh báo 15/12/2026, business đối tác cấp page cũng bị) → chốt **bỏ hướng API**, làm UI bằng trình duyệt thật. Đã xoá khỏi `appscript/src`: GraphClient, PageTokenStore, JobMeasure/JobLink/JobPost/JobHealth/JobPageImport, ReelStore, ReelLedger, PageService, SheetLog, QueueNotify, PagePicker/LinkPicker/PostPicker, queue auto-enqueue; xoá rule `facebook-api.md`. Còn **29 file**.
132. **Sheet v3** (anh chốt giữ ENV + Config): `ENV` còn `IMAGE_API_KEY`, `CMS_TOKEN`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (bỏ token FB); `Config` 15 key (bỏ FB/REUP/REEL_*, thêm `STORY_BATCH_PER_RUN`, `DASHBOARD_URL`); `Page`, `Story`, `Reel`, `Stats`, `Queue`; **xoá `Via`, `Log`** (Via chỉ còn cột `VIA_NAME` trên Page). Queue JOB mới: **STORY / LINK / MEASURE**.
133. **Reel tự cập nhật từ Stats** (công thức): `VIEW` = view mới nhất, `LAST_STATIS_AT` = mốc đo mới nhất, `STATUS` giữ nguyên. ⚠️ `LOOKUP(2;1/(…=…);…)` **phải bọc `ARRAYFORMULA`** mới chạy trên Google Sheets — không bọc thì lỗi, `IFERROR` trả rỗng. Công thức chuẩn: `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$10000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$D$2:$D$10000));"")`; `G` thay `$D$2` bằng `$H$2`. Script: `tempt/v3-set-reel-formulas.js`.
134. **Trigger v3**: chỉ 3 nhóm — `queue` 5' (`runQueueTrigger` thoát ngay nếu `storyPendingCount() === 0`), `cleanup` 03:00, `report` 07:00. Trigger cũ trỏ handler đã xoá (`enqueueStatsBatch`, `enqueueLinkBatch`, `runHealthTrigger`) → phải cài lại; clasp không sửa được trigger → dùng web tạm (action `reinstall-triggers` gọi `reinstallTriggersSilent()`). Đã xong, còn `runDailyReport/runQueueTrigger/runCleanupTrigger`.
135. ⚠️ **Bug `sortQueueSheet()` + `__row`**: `enqueueJob` gọi `sortQueueSheet()` (xoá + ghi lại cả tab) làm `__row` của job đang chạy **lệch** → `saveQueueRows` ghi trạng thái nhầm sang dòng khác (STORY DONE ghi sang LINK vừa tạo). Fix: `saveQueueRows` tìm dòng theo **ID** (đọc cột A → map id→row), không dùng `__row`; đã sửa dữ liệu 2 dòng bị lẫn.
136. ✅ **JobStory v3 chạy thật** (Story 2: 10:44:20→10:47:01, Story 3 chạy 10:49:17): `ensureStoryReady` (ảnh ~44s + CMS ~10s) → ghi `Story!LINK` → đọc lại đối chiếu → `enqueueLinkJobsForStory` (mỗi page ACTIVE dùng story → 1 job LINK PENDING) → Telegram `notifyReport`. Tổng ~56s/story.
137. **Token**: tạm migrate sang Script Properties (doPost tạm) rồi anh chốt **giữ ENV** → `getToken` đọc tab ENV trước, Script Properties làm dự phòng; khôi phục `Settings.gs` (applyConfigTab/seedConfigTab) + tab `Config`.
138. **Dashboard v3**: 6 tab (Tổng quan, Page, Story, Reel, Stats, Queue) — bỏ Log/Via/Cấu hình; "Hàng đợi gần đây" lấy từ Queue; health thêm Queue STORY/LINK/MEASURE chờ + Lỗi 24h; payload không còn config/env/log/via.
139. **Skills/rules v3**: thêm `skills/thong-ke-ui`, `gan-link-ui`, `tao-truyen`; viết lại rules `thong-ke.md`, `gan-link.md`; thêm `ui-trinh-duyet.md` (đúc từ `..\MMO\.opencode\rules\chrome-tab-profile.md` + skills MMO cũ); xoá `facebook-api.md`. AGENTS.md viết lại cho v3.

## 22. v3b — gọn cột, Queue chỉ còn STORY, MateLogin (15/12/2026)

140. **Sheet v3b gọn cột** (anh yêu cầu bỏ cột dư):
    - `Page`: ID · STORY_ID · NAME · PAGE_ID · LINK · STATUS · VIA_NAME (bỏ FOLLOW, BUSSINESS_NAME, POSTED_AT)
    - `Story`: ID · STORY_SOURCE · STORY_SAMPLE · FULL_STORY_LINK · CAPTION_FACEBOOK · IMAGE_PROMPT · **LINK (G)** · COMMENT (H) — bỏ STORY_VERIFIED, VIDEO_PROMPT_20S/30S
    - `Reel`: ID · PAGE_ID · LINK · VIEW(f) · LINKED · LAST_STATIS_AT(f) · STATUS(f) — bỏ POSTED_AT
    - `Stats`: ID · PAGE_ID · REEL_ID · VIEW · STATIS_AT — bỏ LIKE/COMMENT/SHARE
    - `Queue`: ID · JOB · REF_ID · STATUS · ATTEMPTS · REQUESTED_AT · STARTED_AT · FINISHED_AT · ERROR — **bỏ PAGE_ID + bỏ job LINK/MEASURE** (chỉ còn `STORY`) → `saveQueueRows` đọc/ghi cột D..I (dịch từ E..J), `queuePendingCount` đọc cột D (STATUS).
    - Công thức `Reel`: `LAST_STATIS_AT` (F) dùng `Stats!$E$2:$E$10000` (STATIS_AT dời từ H → E); `STATUS` ở cột G. Đã sửa `tempt/v3-set-reel-formulas.js` theo cột mới.
141. ⚠️ **`POST sheets.values/{range}` không phải lệnh ghi — phải dùng `PUT values.update`**. Lần đầu viết script migrate dùng `POST .../values/{range}?valueInputOption=...` → **HTTP 400** (Google trả HTML) cho cả 5 tab, trong khi trước đó đã `:clear` nội dung → **5 tab trắng**. Đã khôi phục đủ từ `tempt/backup-v3/*.json` (20 page · 116 story · 30 reel · 323 stats) rồi ghi lại bằng **PUT**, và thêm link Story 2 (lấy từ CMS) vì backup chụp trước khi ghi link. → Bài học: chạy script có `:clear` phải (a) backup ngay trước, (b) kiểm HTTP status từng bước, (c) dùng đúng method `PUT`.
142. **Bỏ job `LINK` + `MEASURE`**: `JobStory` không còn `enqueueLinkJobsForStory`; `QueueService` bỏ `enqueueLinkJobsForStory` + `queueKey(job, refId)`; `Dashboard` bỏ `pageName`/`pageId` khỏi queue + bỏ `queueLinkPending`/`queueMeasurePending` + bỏ `like/comment/share`; `DashboardJs` sửa cột tab Queue/Story/Reel/Stats + `JOB_LABEL` chỉ còn `STORY`/`SETUP`. Lý do: Dashboard đọc thẳng Sheet (Stats/Reel/Page) — job `MEASURE`/`LINK` chỉ là nhãn chờ agent, không cần thiết; bỏ cho gọn.
143. **MateLogin thay GPMLogin** (15/12/2026): đã gỡ `gpmlogin` khỏi MCP **global** (`~/.config/opencode/opencode.jsonc`), lắp **project scope** `.opencode/opencode.jsonc` 2 MCP: `sheets` (google-spreadsheet-mcp, SA key `data/gcp-sa.json`) + `matelogin-mcp` (`MateLogin.exe --mcp`). `matelogin-mcp` chạy được, ~55 tool (`list_profiles`, `launch_profile`, `navigate`, `snapshot`, `click_element`, `type_text`, `press_key`, `screenshot`, `get_page_text`, `tabs`, `act`, `scroll`, `wait_for`…). Local API: `~/.matelogin/local-api.json` → port **51888**, token, instance (`GET /v1/ping`, `GET /v1/profiles`, `POST /v1/profiles/{id}/launch` → `wsUrl`, `/stop`).
    - ⚠️ **`notes` của profile MateLogin chứa mật khẩu/2FA dạng chữ** → **không in ra log/chat**, cẩn thận khi gọi `list_profiles` (che `notes`/`proxy` trước khi in).
    - 4 profile: *Hoàn Vi Đái* · *Võ Thanh Yến* · *Chiêm Quốc Trường* · *Jonathan Rivera* — **chưa chốt map với `Page.VIA_NAME`**, phải hỏi anh trước khi mở profile của via.
144. **Docs v3b**: `AGENTS.md`, rules `gan-link.md`, `thong-ke.md`, `ui-trinh-duyet.md`, skills `gan-link-ui`, `thong-ke-ui`, `tao-truyen` đã cập nhật theo schema cột mới + MateLogin; `Story.LINK` = cột **G**, `Story.COMMENT` = cột **H**.

## 23. v3c — khôi phục Story 11 cột, format lại, Apple HIG dashboard, phân vai via (15/12/2026)

145. ⚠️ **Bỏ cột bằng script rồi ghi lại header ngắn KHÔNG đủ — phải chạy lại `SheetLayout`**: sau khi gọn cột (v3b), sheet bị "vỡ format": cột mới nhận độ rộng/định dạng của cột cũ (vd Page E LINK rộng 80px, F STATUS 240px; Queue F REQUESTED_AT 90px; I ERROR 150px), CF/validation cũ lệch cột, và các **cột dư** (vượt quá header) vẫn còn width/border cũ.
    - Cách sửa đúng: khôi phục schema (`SheetSchema.gs`: Story trả lại đủ 11 cột `… STORY_VERIFIED, FULL_STORY_LINK, CAPTION_FACEBOOK, VIDEO_PROMPT_20S, VIDEO_PROMPT_30S, IMAGE_PROMPT, LINK (J), COMMENT (K)`; bump `LAYOUT_VERSION` 11) → viết lại 3 cột Story từ backup (116 dòng; VP20 66, VP30 24) → gọi `resetLayoutAll()` của GAS để áp lại format (via tạm mở action trong `Dashboard.gs` → deploy → GET → gỡ; hoặc menu Job → Cập nhật).
    - **Xoá hẳn cột dư**: `deleteDimension COLUMNS` từ `headers.length` đến hết (ENV 2 · Config 3 · Page 7 · Story 11 · Reel 7 · Stats 5 · Queue 9). Sau đó kiểm chứng: `widths` đúng `COLUMN_WIDTHS`, banding đúng số cột, CF Page 3 / Reel 2 / Queue 5, validation Page F, Story D, Reel E, Queue B/D.
    - ⚠️ `POST values/{range}`- không dùng: `PUT` mới là lệnh ghi (xem #141). Khôi phục Story phải giữ LINK mới (Story 2) từ sheet hiện tại vì backup chụp trước khi trigger ghi link.
146. ⚠️ **Die via (15/12/2026)**: em dùng MCP `matelogin-mcp` navigate/visit_url trên profile clone (`2. Võ Thanh Yến`, `1. Hoàn Vi Đái`) để thử đo view `facebook.com/<id>/reels/` → bị "Trang này không hiển thị"/login wall và anh báo **die via**. **Không bao giờ mở/navigate/dò thử trên profile via FB (clone hay chính) khi chưa được phép rõ.** Hai bài học kèm:
    - `matelogin-mcp` `navigate` không đổi URL (dùng `visit_url`); `get_page_text` có thể trả `[object Object]`.
    - Chrome headless không đăng nhập: `facebook.com/<page_id>/reels/` bị login wall; link reel trực tiếp hiện caption nhưng không có số view. → **Thống kê cần browser đã đăng nhập của via Huy Hoàng**.
147. **Phân vai via (anh chốt 15/12/2026)**: **thống kê = via Huy Hoàng** (Chrome profile **"Work" / "Duy Hoàng (Work)"** nằm trong `C:\Users\PC\Downloads\MMO\data\chrome-auto`, đã mở cổng CDP **9333** cho anh đăng nhập; Chrome channel này còn nhiều profile con khác nhưng Work là của Duy Hoàng). **Via clone (MateLogin: Hoàn Vi Đái / Võ Thanh Yến / Chiêm Quốc Trường) chỉ để gắn link.** `Page.VIA_NAME`: 1–10 Huy Hoàng, 11–20 Hoàn Vi Đái (anh tự cập nhật). `chrome-auto` có các profile con khác ghi kèm tài khoản/2FA trong `Local State` — **không in ra log**.
148. **Dashboard Apple HIG (15/12/2026)** (theo `https://github.com/dickwu/apple-design-skill`): viết lại `DashboardCss.html` bằng tokens của skill (`assets/apple-style.css`), `DashboardPage.html` đổi theme-color `#f2f2f7/#000000`, favicon `#007aff`, thêm `color-scheme`; JS thêm `aria-current="page"` ở nav. Thiết kế: mobile **tab bar nổi kiểu iOS** (`.side` fixed bottom, glass, ≤860px), desktop sidebar 256px; thẻ grouped radius 22 trên nền `#f2f2f7/#000000`; nút tinted; chip lọc active `--accent-fill` + chữ trắng; table row 48px; sáng/tối tự động; tôn trọng `prefers-reduced-motion/transparency/contrast`.
    - Kiểm tương phản bằng script tạm: **20/20 cặp ≥ 4.5:1** (light: ink-2/surface 4.85, accent-text 5.77, white/accent-fill 4.59, ok 5.05, warn 5.43, err 5.38; dark tất cả ≥ 4.59).
    - Soi ảnh bằng Chrome headless riêng (cổng **9444**, temp dir `Temp\opencode\chrome-dash2` — KHÔNG đụng MMO Chrome 9333): 4 ảnh mobile/desktop × light/dark đều ổn, console 0 lỗi. Deploy web app **v18**, rebuild `docs/dashboard.html` (67 KB).
    - Quy tắc: không bật lại cổng 9333 của MMO cho việc khác; preview dashboard dùng cổng riêng (9444).
149. ⚠️ **PowerShell `Start-Process -ArgumentList` dạng mảng + tham số có dấu cách → Chrome nhận sai**: `--profile-directory=Profile 1` (không quote) bị tách thành `--profile-directory=Profile` + `1` → Chrome mở profile **"Your Chrome"** (trống) → tưởng nhầm "profile Work rỗng, mất login". Đúng: truyền **1 chuỗi có quote** `'--user-data-dir="..." --profile-directory="Profile 1" ...'`. Kiểm chứng: `Local State` → `profile.last_used`, hoặc file `<profile>\Network\Cookies` **bị khoá** (Chrome đang dùng).
    - `MMO\data\chrome-auto` có nhiều profile con: `Default` = Learning (10 cookie FB, tới 6/12) · `Profile` = Your Chrome (trống) · **`Profile 1` = Work** (11 cookie FB, tới 10/12) · `Profile 2` = Hương · `Profile 3` = "1. Phạm Bình Tuấn…" · 5–9 = các clone khác. Chrome thường của anh cũng có trùng tên Work/Learning/Hương (chrome-auto là bản copy từ đó). `Local State` chứa tên profile kèm mật khẩu/2FA ở Profile 3/5–8 → **không in ra log**.
150. **Dashboard v20 (15/12/2026)** — anh góp ý "bộ lọc/sắp xếp nhìn lỏ, ghét nút tăng/giảm tách rời": bỏ nút ↑/↓ — gộp chiều vào **một select "Sắp xếp"** (value `key|asc`/`key|desc`, option "ID · tăng dần / giảm dần"); bộ lọc đổi thành **segmented control** kiểu iOS (`--segment-track` / `--segment-selected`, active có pill trắng tối); tab bar mobile thêm **icon SVG** cho 6 tab (ẩn `.nav-count` trên mobile, label 10px cho vừa), nav desktop grid icon–label–count; thêm `aria-current` / `aria-pressed`. **Đã xoá skill `tao-truyen`** (tạo truyện auto bằng trigger; xếp Queue theo `rules/sheet-mcp.md`). Deploy v20, `docs/dashboard.html` 70 KB.

## 24. Test thật: thống kê 20 page + gắn link 1 reel (15/12/2026)

151. ✅ **Thống kê thật bằng via Huy Hoàng** (Chrome `Work`, CDP 9333, sau khi anh login):
    - Script mới `scripts/measure-reels.js --port 9333 --pages 1-10 --out …` (mở tab mới, ~3s/page, tự đóng tab). ⚠️ `Page.PAGE_ID` trong sheet (vd `1586145891240280`) **không phải id FB hiện tại** — `profile.php?id=<PAGE_ID>` redirect sang id mới (`61597520127006`, trang mới); URL `/<id>/reels/` → "Trang này không hiển thị". Phải dùng **`facebook.com/profile.php?id=<PAGE_ID>&sk=reels_tab`**.
    - Kết quả 20 page: lô 1–10 = 20 reel (2 reel/page); lô 11–20 = 9 reel (1 reel/page, trừ page 18 **Osuna Gregg có 0 reel** — script báo "OK" vì không lỗi, cần coi reels rỗng = cảnh báo/kiểm lại). 29 dòng `Stats` ghi từ ID 324–352, mốc `2026-12-15 12:08:31`; `Reel` VIEW khớp 29/29 (Reel 1: 50 → 63).
    - Chạy 2 subagent `thong-ke` song song, mỗi subagent gọi script cho 1 dải page → trả JSON; main gom & ghi Sheet.
152. ✅ **Gắn link thật (reel 1 page 1 — Story 1)**: `Reel!E2=TRUE` (đọc lại `G=✅`), comment hiện dưới tên **Eldridge Bradley**.
    - Cách làm UI: mở `facebook.com/reel/<id>` bằng Chrome Huy Hoàng → menu tài khoản (`aria-label="Tài khoản, trang cá nhân của bạn"`) → bấm tên page `Eldridge Bradley` → ⚠️ **FB tự nhảy sang reel feed khác** → `Page.navigate` lại đúng URL reel. Composer có `aria-label="Bình luận dưới tên Eldridge Bradley"`, gõ bằng `Input.insertText` (kiểm length khớp 326 ký tự), nút gửi **`aria-label="Đăng bình luận"`**, bấm bằng `Input.dispatchMouseEvent` (toạ độ từ `getBoundingClientRect`), chờ ~7s → comment hiện dưới tên page + link (ảnh `tempt/reel1-after.png`).
    - Không comment lại reel đã `LINKED=TRUE` (reel 2 của page 1 đã gắn từ trước).
153. **Agents mang từ MMO về** (adapt v3c): `.opencode/agents/thong-ke.md` (có sẵn) · `gan-link.md` (mới — comment 1 lần, đọc lại, trả JSON) · `reup.md` (có sẵn) · `tim-story.md` (mới — săn story UI; schema ghi Story chờ anh chốt). MMO gốc còn `thong-ke-gan-link.md` (gộp) nhưng tách riêng như trên cho gọn.

## 25. Sort UI v21 + test gắn link page 8 (15/12/2026)

154. **Dashboard v21 — sort hiện đại** (tham khảo: Chrome Modern Web Guidance `sortable-table`, SaaS UI filtering/sorting 2026, Keystone UI, Carbon data table, Envydesign sort control):
    - **Header cột**: `role="button"` + `tabindex="0"` + `aria-label="Sắp xếp theo X"` + nhãn `aria-sort` khi đang sort; mũi tên `↕` mờ hiện khi hover, `↑/↓` accent khi cột đang sort, cột đang sort tô `accent-text`. Bấm header toggle chiều; Enter/Space cũng chạy.
    - **Bỏ hẳn nút ↑/↓ và select cũ**: thay bằng nút **"Sắp xếp · <field> · <hướng>"** mở **popover menu**: tiêu đề "SẮP XẾP THEO", danh sách field (`role="menuitemradio"` + dấu ✓), kẻ phân cách, **segmented 2 chiều đặt tên theo loại cột** (số: Thấp→Cao/Cao→Thấp · ngày: Cũ→Mới/Mới→Cũ · chữ: A→Z/Z→A). Đổi field → chiều mặc định theo `DESC_KEYS`; đổi chiều → áp ngay. Đóng khi click ngoài / Escape; khi mở tự focus option đang chọn.
    - Thêm live region `#sortStatus` (`aria-live="polite"`) báo "Đã sắp xếp theo …". Deploy v21, `docs/dashboard.html` 77 KB; đã soi ảnh menu mở ở desktop + mobile (ổn).
155. ✅ **Gắn link page 8 (reel 1671205261373450, view 3) — Story 8 tạo tự động**:
    - Story 8 chưa có LINK → thêm Queue #4 `STORY 8 PENDING` lúc 12:26:42 → trigger chạy 12:29:15–12:29:52 (DONE ~37s) → `Story!J` có link `.../my-ex-husband-didnt-recognize-his-own-twin-sons-then-the-championship-recording-played`. (Trigger chạy trong ~3 phút sau khi xếp queue.)
    - **Đổi danh tính page**: menu tài khoản → "Xem tất cả trang cá nhân" → dialog "Trang & trang cá nhân của bạn" → **phải bấm đúng `div[role="button"]` chứa tên page** (width>300) — bấm text/span bên trong không ăn. Chọn xong FB về `/reel/` trống → `Page.navigate` lại URL reel.
    - Panel bình luận page 8 mặc định **đóng** → phải bấm icon `[aria-label="Bình luận"]` trên thanh action (x≈1201, y≈776). Composer aria `Bình luận dưới tên Roxanne Solorio`.
    - ⚠️ `Input.insertText` lần đầu chỉ ra len=1 (chưa focus) → phải `el.focus()` (hoặc click) rồi `Input.insertText`, kiểm `innerText.length === COMMENT.length` (297) mới bấm gửi; nút gửi `aria-label="Đăng bình luận"`. Sau ~7s comment hiện dưới tên **Roxanne Solorio** + link (ảnh `tempt/reel8-after.png`).
    - Sheet: `Reel!E17 = TRUE` → đọc lại `G=✅`, `F=12:08:31` (Reel ID 16 nằm dòng 17: `row = ID + 1` nếu ID liền mạch).

## 26. Queue lên đầu, skill tim-story, cơ chế notify (15/12/2026)

156. ⚠️ **Queue phải xếp ID lớn (mới nhất) lên đầu**: `sortQueueSheet()` của GAS vốn sắp giảm dần, nhưng khi thêm Queue #4 bằng MCP `update-cells` em ghi vào dòng trống cuối → Queue thành `[3,1,4]` (mới nhất nằm cuối). Đã sắp lại `[4,3,1]` bằng script đọc/ghi RAW (giữ nguyên serial ngày). Quy tắc trong `rules/sheet-mcp.md`: thêm Queue bằng MCP phải **chèn lên đầu (dòng 2)** rồi ghi lại cả khối `Queue!A2:I{n}` (MCP không có insert row); dùng menu GAS thì `enqueueJob` tự sort.
157. **Skill `tim-story` copy từ MMO** (15/12/2026): đã copy `.opencode/skills/tim-story/` (SKILL.md + 11 script JS của MMO v1) và chèn note ⚠️ — scripts còn trỏ sheet `FULL` / bridge / cổng MMO, **cần adapt sang HOANGSHEET (Story v3c) + Chrome Huy Hoàng 9333** trước khi chạy thật. Agent tương ứng: `.opencode/agents/tim-story.md`.
158. **Notify hiện có — cơ chế**: (1) `JobStory` (trigger STORY) gọi `notifyReport('📚 Đã tạo truyện Story X', …)` khi job DONE; lỗi → `telegram('STORY lỗi…')`; (2) `DailyReport` 07:00 đọc trực tiếp 5 tab Page/Story/Reel/Stats/Queue → báo cáo tổng hợp + link Dashboard; (3) lỗi menu → telegram. **Không có notify nào dựa vào `Reel.LINKED`** (job LINK đã bỏ từ v3b) — gắn link xong chỉ ghi `Reel.LINKED=TRUE`, không tự bắn Telegram. Muốn báo khi gắn link: em gửi Telegram sau khi ghi LINKED, hoặc thêm mục vào báo cáo 07:00, hoặc trigger onEdit — chờ anh chọn.





