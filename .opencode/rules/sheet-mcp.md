---
name: Rule — Dùng tool `sheets` (MCP) để đọc/ghi Sheet
description: Cách dùng MCP `sheets` (google-spreadsheet-mcp) đọc Page/Story/Reel/Stats/Queue, đẩy việc STORY vào Queue, ghi Stats, cập nhật Reel.LINKED, thêm Story/Page — kèm schema cột v3c và nguyên tắc an toàn.
tags:
  - mmo
  - sheet
  - mcp
paths:
  - "**/*.md"
---

# Rule: Dùng tool `sheets` (MCP) cho Sheet HOANGSHEET

- **MCP server**: `sheets` (project scope `.opencode/opencode.jsonc`, `google-spreadsheet-mcp`, key `data/gcp-sa.json`).
- **spreadsheetId**: `1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U` (Sheet `HOANGSHEET`).
- Tool hay dùng: `read-values` · `read-formulas` · `read-all` · `get-spreadsheet-info` · `append-rows` · `update-cells` · `batch-update-cells` · `get-formatting` · `update-formatting`.

> ⚠️ Không dùng `update-formatting`/đổi header/dropdown để sửa cấu trúc tab — **cấu trúc & format là của Apps Script** (`SheetSchema.gs` + menu Job → Cập nhật). MCP sheets chỉ dùng để **đọc/ghi DỮ LIỆU**.

## 1. Schema cột (v3f, 15/12/2026)

| Tab | Cột (A → …) |
|---|---|
| `Page` | A ID · B STORY_ID · C NAME · D PAGE_ID · E LINK · F STATUS · G VIA_NAME | 
| `Story` | A ID · B STORY_SOURCE · C STORY_SAMPLE · D STORY_VERIFIED · E FULL_STORY_LINK · **F DOC_CHECK** *(trigger 1 giờ ghi)* · G CAPTION_FACEBOOK · H VIDEO_PROMPT_20S · I VIDEO_PROMPT_30S · J IMAGE_PROMPT · **K LINK** · **L COMMENT** |
| `Reel` | A ID · B PAGE_ID (Page.ID nội bộ) · C LINK · D VIEW *(công thức)* · E LINKED *(checkbox)* · F LAST_STATIS_AT *(công thức)* · G STATUS *(công thức)* |
| `Stats` | A ID · B PAGE_ID (nội bộ) · C REEL_ID (id reel FB, text) · D VIEW · E STATIS_AT |
| `Queue` | A ID · B JOB (`STORY` · `LINK` · `REUP` · `POST` · `CLEAN` · `REPORT`) · C REF_ID (`STORY` → Story ID · `LINK` → Reel.ID · `REUP`/`POST` → Page.ID) · D STATUS · E ATTEMPTS · F REQUESTED_AT · G STARTED_AT · H FINISHED_AT · I ERROR · J NOTE |
| `ENV` / `Config` | chỉ đọc — không ghi bằng MCP |

`Story.DOC_CHECK` (F) do trigger 1 giờ tự kiểm tra khi còn trống (hoặc ❌): `✅ 5/5 chương · C1 2.023 từ · C2 3.863 từ · … · tổng 17.231 từ` / `⚠ x/5 chương · …` / `❌ Lỗi: …`. Muốn kiểm lại → xoá ô F (hoặc menu Job → **Kiểm tra doc Story**). Không sửa tay cột này.

Công thức `Reel` (mỗi dòng 2..n — script `tempt/v3-set-reel-formulas.js` đặt lại toàn bộ):
- `D{r}`: `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$100000=REGEXEXTRACT($C{r};"/reel/([0-9]+)"));Stats!$D$2:$D$100000));"")`
- `F{r}`: tương tự nhưng lấy `Stats!$E$2:$E$100000`
- `G{r}`: `=IF($E{r}=TRUE;"✅";IF(N($D{r})>5000;"🟡";""))`

## 2. Việc thường làm bằng MCP sheets

### 2a. Đẩy việc tạo truyện (STORY) vào Queue
1. `read-values` `Story!A1:M400` + `Queue!A2:I400`.
2. Chọn Story có `E FULL_STORY_LINK` + `J IMAGE_PROMPT` (và nếu là doc thì link có `&tab=`) mà `K LINK` trống, **chưa** có job STORY PENDING/RUNNING/ERROR (≥3 lần).
3. **Chèn lên ĐẦU `Queue` (dòng 2)** — Queue luôn xếp **ID lớn (mới nhất) ở trên** (`sortQueueSheet` của GAS sắp giảm dần; khi thêm bằng MCP phải làm giống vậy): đọc toàn bộ `Queue!A2:I…`, chèn dòng mới `[ID max+1, 'STORY', StoryID, 'PENDING', 0, now, '', '', '']` vào **đầu mảng**, rồi `update-cells` ghi lại cả khối `Queue!A2:I{n}` (MCP không có lệnh insert row). `now` = giờ VN `yyyy-MM-dd HH:mm:ss`.
4. Đọc lại dòng đầu (dòng 2) thấy đúng job vừa thêm.

### 2b. Ghi thống kê (Stats) + thêm reel mới
1. `read-values` `Reel!A2:G…` (biết reel nào đã có — cột C LINK chứa `/reel/<id>`) + `Stats!A2:E…` (ID max).
2. Reel mới → thêm dòng `Reel`: `[ID mới, PageID nội bộ, 'https://www.facebook.com/reel/<id>', '', false, '', '']` — **sau đó phải điền công thức D/F/G đúng chuẩn** (đọc công thức dòng trên cùng bằng `read-formulas` rồi chép xuống, hoặc chạy `node scripts/apply-measure.js --files tempt/measure-*.json` — tự thêm reel mới + công thức + append Stats).
3. Ghi **1 dòng / reel vào cuối `Stats`** (`append-rows` với cả khối, một lần): `[ID, PageID nội bộ, '<reel_id>' (chuỗi), view, '<yyyy-MM-dd HH:mm:ss>']`.
4. Đọc lại `Stats` (các dòng cuối) + `Reel` (VIEW/STATUS đã tự đổi) để chốt.

### 2c. Gắn link xong → đánh dấu Reel.LINKED + Queue DONE
- `update-cells` đúng ô cột `E` của dòng reel: `TRUE` (boolean), rồi đọc lại xác nhận `true`.
- Nếu có job `LINK` trong Queue (REF_ID = Reel.ID): đặt `STATUS = DONE`, `FINISHED_AT = now` (giờ VN `yyyy-MM-dd HH:mm:ss`) → **trigger 5 phút sẽ gửi Telegram "✅ Đã gắn link …"** (báo 1 lần/job; id đã báo lưu Script Property `LINK_NOTIFIED`).
- Không sửa cột khác của `Reel`; không sửa job LINK khác.

### 2d. Thêm Page / Story mới (khi anh gửi)
- `Page`: thêm dòng `[ID, STORY_ID, NAME, PAGE_ID, LINK, STATUS, VIA_NAME]` — `PAGE_ID` là chuỗi text 15–16 số, `STATUS = ACTIVE`, `VIA_NAME` đúng tên via anh đưa. (16/12/2026: đã thêm `Page` 21–50 từ `Page CTV / s_a.boutique1` STT 121–150 — `STATUS = PAUSED` tạm chờ đăng xong mới ACTIVE, `STORY_ID` 21–49, page 50 `Lucila Cordelia` trống.)
- `Story`: thêm `[ID, STORY_SOURCE, STORY_SAMPLE, false, FULL_STORY_LINK, '', CAPTION_FACEBOOK, VIDEO_PROMPT_20S, VIDEO_PROMPT_30S, IMAGE_PROMPT, '', '']`. Cột `F DOC_CHECK` để trống (trigger 1 giờ sẽ tự kiểm tra + ghi). Cột `L COMMENT` là **công thức từng dòng** (không tự điền khi thêm dòng) → nếu thêm Story giữa bảng phải chép công thức từ dòng trên xuống (như `Reel`) — nhớ công thức L tham chiếu `K{r}` (LINK).
- (16/12/2026) Đã chèn `Story` ID 21–49 (từ `AdsconeTan / StoryNew` STT 496–524) ở giữa bảng: story cũ 21–116 dời thành 50–145; dùng Sheets API `insertDimension` (dòng 22) + đổi ID + công thức L theo dòng.

### 2e. Đăng bài mới (POST) — 16/12/2026
- Job: `Queue` dòng mới `[ID max+1, 'POST', Page.ID, 'PENDING', 0, now, '', '', '', '']` — đặt lên **đầu** bảng như 2a (Queue xếp ID giảm dần).
- Đăng xong page: `STATUS = DONE`, `FINISHED_AT = now` (giờ VN), `NOTE = JSON` `{"stt":496,"link":"https://www.facebook.com/reel/…","note":""}` → **trigger 5 phút gửi Telegram** `📝 Đã đăng bài xong N page` (1 lần/job nhờ Script Property `LINK_NOTIFIED`).
- Nguồn: `Page` 21–49 (`STORY_ID` 21–49) → `Story` 21–49 → `story-video-2\<STT>.mp4` (STT 496–524) — xem `rules/dang-bai-moi.md`.
- Chi tiết UI + chia lô: `skills/dang-bai-moi/SKILL.md` + subagent `post-new`.

## 3. Nguyên tắc bắt buộc

1. **Đọc trước khi ghi** — tránh ghi trùng (cùng reel trong 1 lượt đo, cùng Story trong Queue).
2. **Sau mỗi lần ghi → đọc lại đúng vùng** kiểm chứng; không tin kết quả trả về của tool (rule `giam-sat.md`).
3. **Không dùng dấu `'` ở đầu ô**; `PAGE_ID`, `REEL_ID`, `REF_ID` luôn ghi dạng **chuỗi** (không để số / không để mất chữ số).
3b. ⚠️ **Cột ngày giờ (`Stats.E STATIS_AT`, `Queue.F/G/H`) phải ghi bằng `USER_ENTERED`** (hoặc số serial) — **KHÔNG ghi RAW chuỗi** kiểu `"2026-12-15 12:08:31"` vì Sheets lưu thành text → hiện dấu `'` đầu ô, canh trái lệch với các dòng khác. Sau khi ghi kiểm `typeof value === 'number'` (UNFORMATTED) hoặc xem canh phải.
4. **Không sửa cột read-only**: `Page` (anh nhập tay), `Story` (chỉ trigger ghi `K LINK` + `F DOC_CHECK`), `Reel` (chỉ thêm reel mới + `E LINKED`), `Queue` (chỉ thêm job STORY; trạng thái do trigger ghi).
5. `Stats` chỉ append (dòng mới ở cuối) — công thức `Reel` lấy dòng cuối cùng khớp `REEL_ID`.
6. Ghi **theo giờ VN** `yyyy-MM-dd HH:mm:ss`.
7. Ai ghi gì khi chạy lô (subagent): **subagent chỉ đọc & trả kết quả JSON; main agent ghi Sheet 1 lần** (tránh trùng `ID` khi nhiều subagent chạy song song) — trừ khi anh/main chỉ định khác.
