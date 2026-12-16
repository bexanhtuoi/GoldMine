---
name: thong-ke-ui
description: Thống kê view 5 reel mới nhất của các page ACTIVE bằng trang Facebook công khai — chạy batch nhiều browser + spawn subagent chia lô, main agent gom kết quả ghi Stats (MCP sheets) để Reel tự cập nhật VIEW/STATUS. Dùng khi người dùng nói "thống kê", "đo view", "cập nhật stats", "xem reel nào lên xu hướng".
---

# Thống kê fanpage bằng UI + subagent theo lô (v3c)

> Quy tắc: `.opencode/rules/thong-ke.md` · UI/CDP: `.opencode/rules/ui-trinh-duyet.md` · ghi Sheet: `.opencode/rules/sheet-mcp.md` · kiểm chứng: `.opencode/rules/giam-sat.md`.

## 1. Chuẩn bị (main agent)

- Đọc `Page` bằng MCP `sheets`: `Page!A2:G200` → lọc `F STATUS = ACTIVE` → `{ id (A), name (C), pageId (D), link (E), via (G) }`.
- Chia lô: **4–6 page / subagent** (vd 20 page → 4 subagent × 5 page) — ⚠️ **tối đa 5 subagent mỗi lượt** (anh chốt 16/12/2026): nhiều page hơn (vd 48 ACTIVE) thì tăng page/lô (~10 page/subagent: 1–10, 11–20, …), KHÔNG vượt 5 subagent.
- **Browser: Chrome via Huy Hoàng** — profile `Work` ("Duy Hoàng (Work)") trong `C:\Users\PC\Downloads\MMO\data\chrome-auto`, cổng CDP **9333** (anh mở/đăng nhập). Chia tab: mỗi subagent 1 tab riêng trong Chrome đó (không 2 script cùng 1 tab); hoặc cổng riêng nếu anh cho phép.
- **KHÔNG dùng profile clone (MateLogin) để thống kê** — clone chỉ để gắn link. Không tự mở/navigate profile via khi chưa được anh cho phép.
- Spawn subagent (`agent: general`) theo prompt `.opencode/agents/thong-ke.md`, truyền: danh sách page của lô + cổng CDP. Có thể spawn nhiều subagent song song.

## 2. Subagent làm gì (1 lô)

**Script sẵn có (khuyến nghị):** `node scripts/measure-reels.js --port 9333 --pages 1-10 --out tempt/measure-1-10.json`
- Đọc **tối đa 5 reel mới nhất** mỗi page (~3s/page), **không cuộn lấy thêm reel cũ** (anh chốt 15/12: reel cũ hơn để nguyên, không ảnh hưởng).
- Mở tab mới `https://www.facebook.com/profile.php?id=<PAGE_ID>&sk=reels_tab` (⚠️ `PAGE_ID` trong sheet tự redirect sang id FB mới — không dùng `/<id>/reels/` vì lỗi "Trang này không hiển thị"), tự đóng tab.
- Trả JSON `[{ pageId, name, fbUrl, reels: [{ id, view }] }]`; **page 0 reel = coi như lỗi/cảnh báo** cần kiểm lại.

Hoặc subagent tự làm bằng UI (snippet dưới) nếu không dùng script. Với mỗi page trong lô:
1. Mở `https://www.facebook.com/<pageId>/reels/` (hoặc `Page.LINK` → tab Reels).
2. Chờ **điều kiện thật**: có link `/reel/<id>/` + text số view (`123` / `1,2K` / `12K` / `1,2M`) trong card.
3. Scroll nhẹ 1–2 lần nếu chưa đủ 5 reel → lấy **5 reel đầu tiên** (mới nhất): `id` (regex `/reel/(\d+)`, bỏ trùng) + `view` (parse `K`=×1000, `M`=×1.000.000, `,` thập phân).
4. Không thấy view/DOM lạ/checkpoint → dừng page đó, ghi `error`, không đoán.
5. Trả JSON: `[{ pageId, name, reels: [{ id, view }] }]` — **không tự ghi Sheet** (xem mục 4).

Snippet đọc DOM (gợi ý, DOM FB đổi liên tục — ưu tiên regex + kiểm bằng ảnh chụp khi số lạ):

```js
() => {
  const out = []; const seen = new Set();
  document.querySelectorAll('a[href*="/reel/"]').forEach((a) => {
    const m = (a.getAttribute('href') || '').match(/reel\/(\d+)/);
    if (!m || seen.has(m[1])) return;
    seen.add(m[1]);
    let el = a, txt = '';
    for (let i = 0; i < 6 && el; i++, el = el.parentElement) { txt = (el.innerText || '').replace(/\n/g, ' '); if (/\d/.test(txt)) break; }
    out.push({ id: m[1], text: txt.slice(0, 120) });
  });
  return out.slice(0, 12);
}
```
→ rồi parse view từ `text` (vd `1,2K`, `12K`, `1,2M`).

## 3. Kiểm chứng từng mốc

- 3 page đầu: đối chiếu số đọc được với screenshot (1 page đầu nên chụp).
- Cứ 3–4 page hoặc ~5 phút: kiểm lại 1 page.
- Cuối lô: subagent trả JSON + ghi rõ page lỗi/thiếu.

## 4. Main agent ghi Sheet (1 lần, tránh đua ID)

1. `read-values Reel!A2:G…` + `Stats!A2:E…`.
2. Reel chưa có trong `Reel` → thêm dòng `[ID mới, PageID nội bộ, 'https://www.facebook.com/reel/<id>', '', false, '', '']` rồi điền công thức D/F/G (đọc `read-formulas` dòng trên hoặc chạy `node tempt/v3-set-reel-formulas.js`).
3. `append-rows` khối `Stats`: mỗi reel 1 dòng `[ID max+1…, PAGE_ID nội bộ, '<reel_id>' (chuỗi), view, '<yyyy-MM-dd HH:mm:ss>' giờ VN]`.
4. Đọc lại `Stats` cuối bảng + `Reel` (VIEW/STATUS tự cập nhật) → báo cáo: tổng reel/view, reel 🟡 mới, page lỗi.
5. Hoặc ghi cả lượt bằng 1 lệnh (tự thêm reel mới + công thức D/F/G + append Stats USER_ENTERED + đọc lại kiểm chứng): `node scripts/apply-measure.js --files tempt/measure-1-10.json` (`--dry` xem trước, `--skip-same` bỏ reel cũ không đổi view).
6. Reel cũ KHÔNG xoá, không đo lại: nằm nguyên dòng trong `Reel`, giữ số cuối + `LAST_STATIS_AT`; reel mới thêm dòng cuối bảng.

## 5. Không được làm

- Không dùng Graph API; không đo page PAUSED/STOPPED.
- Không để subagent ghi `Stats` song song; không sửa cột ngoài `Stats`/`Reel`.
- Không báo xong khi chưa đọc lại Sheet.
