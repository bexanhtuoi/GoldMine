---
name: Rule — Thống kê fanpage bằng UI (v3c: batch subagent + nhiều trình duyệt)
description: Đo view 5 reel mới nhất của từng page ACTIVE bằng trang công khai, chia lô cho subagent + nhiều browser chạy song song; main agent gom kết quả ghi Stats/Reel bằng MCP sheets.
tags:
  - mmo
  - stats
  - ui
  - subagent
paths:
  - "**/*.md"
---

# Rule: Thống kê fanpage bằng UI (v3c)

> v3d (15/12/2026): Queue có `STORY` · `LINK` · `REUP` · `CLEAN` · `REPORT`; **không có job `MEASURE`** — Dashboard đọc thẳng Sheet. Việc đo view là việc UI của agent (spawn subagent `thong-ke` chia lô, dùng `scripts/measure-reels.js` qua Chrome via Huy Hoàng 9333). Sau khi ghi `Stats`, trigger 5' tự quét reel vàng → xếp job `STORY`/`LINK`.

## 1. Nguồn danh sách page

Tab `Page` (Sheet `HOANGSHEET`, id `1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U`):
`A ID` · `B STORY_ID` · `C NAME` · `D PAGE_ID` · `E LINK` · `F STATUS` · `G VIA_NAME`.
- Chỉ đo page **`ACTIVE`**; `PAUSED`/`STOPPED` bỏ.
- Page công khai → **không cần đăng nhập** → browser nào cũng được (profile nào cũng được).

## 1b. Via dùng cho thống kê (anh chốt 15/12/2026)

- **Thống kê dùng via Huy Hoàng** — Chrome profile **`Work`** ("Duy Hoàng (Work)") trong `C:\Users\PC\Downloads\MMO\data\chrome-auto` (Chrome riêng, cổng CDP **9333**; anh mở & đăng nhập sẵn).
- **Via clone (MateLogin: Hoàn Vi Đái · Võ Thanh Yến · Chiêm Quốc Trường) CHỈ dùng để gắn link** — **không** dùng để đo/thống kê, **không** tự navigate/test trên profile via clone (đã từng làm die via 15/12/2026).
- Chưa có gì đảm bảo page đọc được bằng Chrome không đăng nhập → không tự mở Chrome khác để đo khi chưa hỏi anh.

## 2. Chia lô + chuẩn bị browser (main agent)

1. Đọc page ACTIVE bằng MCP `sheets` (`read-values Page!A2:G200`).
2. Chia lô: mỗi subagent **4–6 page** (mặc định 5) → 20 page = 4 subagent. ⚠️ **Tối đa 5 subagent mỗi lượt** (anh chốt 16/12/2026): page nhiều hơn (vd 48 ACTIVE) thì tăng page/lô (48 → 5 subagent × ~10 page: 1–10, 11–20, 21–30, 31–40, 41–49), **KHÔNG vượt 5 subagent**.
3. Browser: dùng **Chrome via Huy Hoàng (cổng 9333)** — có thể mở nhiều **tab** trong Chrome đó (mỗi subagent 1 tab riêng, không 2 script trên cùng 1 tab), hoặc cổng riêng nếu anh cho phép. KHÔNG dùng profile clone.
4. Spawn subagent (`general` hoặc theo `.opencode/agents/thong-ke.md`) — prompt phải có: vai trò, danh sách page (ID nội bộ + NAME + PAGE_ID), cổng CDP, định dạng JSON trả về, mốc dừng báo cáo. **Không tự chạy khi chưa được anh cho phép rõ.**

## 3. Subagent đọc 5 reel mới nhất (mỗi page)

1. Mở `https://www.facebook.com/<PAGE_ID>/reels/` (hoặc `https://www.facebook.com/<PAGE_ID>` → tab Reels).
2. Chờ **điều kiện thật**: có ít nhất 1 link `/reel/<id>/` và số view (text dạng `123` / `1,2K` / `12K` / `1,2M`).
3. Scroll nhẹ 1–2 lần nếu chưa đủ 5 reel. Lấy **5 reel đầu tiên (mới nhất)**:
   - `id` từ `a[href*="/reel/"]` (regex `/reel/(\d+)`), bỏ trùng id;
   - `view` từ card gần nhất: parse `K` = ×1000, `M` = ×1.000.000, dấu phẩy thập phân kiểu Việt (`1,2K` = 1200).
4. Trả JSON: `[{ pageId, name, reels: [{ id, view }] }]`; page lỗi/chặn → ghi `error`.
5. Gặp checkpoint / trang lạ / DOM lạ (không thấy view) → **dừng page đó, báo**, không đoán số.

Chi tiết DOM + snippet: `skills/thong-ke-ui/SKILL.md`. Nguyên tắc kiểm chứng từng mốc: `rules/giam-sat.md`.

## 3b. Page có nhiều hơn 5 reel (anh chốt 15/12/2026)

- **Chỉ đo tối đa 5 reel mới nhất** mỗi page — **KHÔNG cuộn xuống lấy reel cũ**. Reel cũ để nguyên trong tab `Reel`, không đo lại (giữ số cuối; `LAST_STATIS_AT` là lần cuối đo được), không xoá dòng.
- **Tab `Reel`**: 1 reel = 1 dòng; reel mới (chưa có trong tab Reel) → thêm dòng cuối bảng (`ID` = max+1, `PAGE_ID` nội bộ, `LINK` = `https://www.facebook.com/reel/<fbId>`, `LINKED` = FALSE, công thức D/F/G). Reel cũ giữ nguyên dòng — `VIEW`/`LAST_STATIS_AT`/`STATUS` tự cập nhật khi có dòng `Stats` mới cho nó.
- **Tab `Stats`**: mỗi lần đo 1 reel = 1 dòng append cuối, giữ **5 ngày** (JobCleanup — config `CLEANUP_KEEP_DAYS_STATS`; anh chốt 18/12/2026). Công thức `Reel` quét `Stats` tới **100.000 dòng** (`$C$2:$C$100000`, nâng 18/12/2026) nên không còn trần 10.000. Lưu ý: reel không còn dòng `Stats` trong 5 ngày sẽ trắng `VIEW`/`LAST_STATIS_AT` (bình thường với reel cũ).
- Ghi Sheet 1 lần cho cả lượt: `node scripts/apply-measure.js --files <measure-*.json>` (`--dry` xem trước, `--skip-same` bỏ reel cũ không đổi view, `--fix-formulas` đặt lại công thức toàn bộ) — script thêm Reel mới + công thức D/F/G, append Stats (USER_ENTERED, giờ VN) rồi đọc lại kiểm chứng.

## 4. Main agent ghi Sheet (MCP `sheets`)

1. `read-values Reel!A2:G…` + `Stats!A2:E…`.
2. Reel chưa có trong `Reel` → thêm dòng `Reel` (`ID` tiếp, `PAGE_ID` nội bộ, `LINK`, `LINKED=false`) rồi **điền công thức D/F/G** (chép từ dòng trên / chạy `tempt/v3-set-reel-formulas.js`).
3. Ghi `Stats` **1 dòng / reel** (append 1 lần cả khối): `ID` max+1 tăng dần, `PAGE_ID` (nội bộ), `REEL_ID` (chuỗi), `VIEW`, `STATIS_AT` = giờ VN `yyyy-MM-dd HH:mm:ss`.
4. Đọc lại `Stats` (cuối bảng) + `Reel` (VIEW/STATUS tự đổi) để chốt. **Không báo xong nếu chưa đọc lại.**
5. Cách nhanh (1 lệnh cho cả lượt đo — vẫn tự đọc lại kiểm chứng): `node scripts/apply-measure.js --files tempt/measure-*.json` (xem mục 3b).

## 5. Công thức `Reel` (v3c)

- `D` (VIEW): `=IFERROR(ARRAYFORMULA(LOOKUP(2;1/(Stats!$C$2:$C$100000=REGEXEXTRACT($C2;"/reel/([0-9]+)"));Stats!$D$2:$D$100000));"")`
- `F` (LAST_STATIS_AT): tương tự với `Stats!$E$2:$E$100000` (`STATIS_AT` = cột E)
- `G` (STATUS): `=IF($E2=TRUE;"✅";IF(N($D2)>5000;"🟡";""))` — ngưỡng vàng **> 5.000 view** (đúng 5.000 là ❌).

## 6. Không được làm

- Không dùng Graph API (`video_insights`) — đã bỏ hướng API.
- Không đo page `PAUSED`/`STOPPED`.
- Không ghi 2 lần cùng reel trong 1 lượt đo; không sửa cột khác ngoài `Stats` + `Reel` (thêm reel, LINKED, công thức).
- Không để 2 subagent cùng ghi `Stats` song song (đua `ID`) — subagent trả kết quả, main ghi.
- Không báo "đã đo" khi chưa đọc lại Sheet thấy số mới.
