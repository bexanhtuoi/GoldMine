---
name: thong-ke-ui
description: Đo view 5 reel mới nhất của các page ACTIVE bằng UI trang Facebook công khai (profile nào cũng được), ghi vào Stats để Reel tự cập nhật VIEW/STATUS. Dùng khi người dùng nói "thống kê", "đo view", "cập nhật stats", "xem reel nào lên xu hướng".
---

# Thống kê fanpage bằng UI (v3b)

> Quy tắc nghiệp vụ: `.opencode/rules/thong-ke.md` · rule UI: `.opencode/rules/ui-trinh-duyet.md`.

> v3b (15/12/2026): **không có job `MEASURE` trong Queue** — Dashboard đọc thẳng `Stats`/`Reel` từ Sheet nên không cần job; agent đo rồi ghi `Stats` là đủ.

## Điều kiện tiên quyết

- Đọc/ghi Sheet bằng service account (`data/gcp-sa.json`) qua Node — script mẫu trong `tempt/` (`v3-check-*.js`, `v3-setup-sheet.js`).
- Browser: mở **profile nào cũng được** (page công khai, không cần đăng nhập) — Chrome thường (cổng 9333) hoặc qua MateLogin MCP (`launch_profile)`; kiểm tra `chrome-devtools` MCP kết nối được (`list_pages`) — nếu chưa có Chrome, mở:
  `chrome.exe --remote-debugging-port=9333 --headless=new --user-data-dir=<thư mục tạm>`
  (hoặc dùng Chrome đang mở của anh nếu đang bật cổng 9333).
- Script/thao tác UI: có thể dùng `chrome-devtools` MCP (`navigate_page`, `evaluate_script`, `take_screenshot`), tool `matelogin-mcp`, hoặc CDP thuần Node (`ws` có sẵn trong Node 24).

## Quy trình

### 1. Lấy danh sách page ACTIVE

```js
// Sheet!Page — chỉ STATUS = 'ACTIVE'
// { id (ID), name (NAME), pageId (PAGE_ID), link (LINK), via (VIA_NAME) }
```
Nếu không có `LINK` → `https://www.facebook.com/<PAGE_ID>`.

### 2. Mở trang Reels công khai của page

- URL: `https://www.facebook.com/<PAGE_ID>/reels/` (hoặc bấm tab Reels).
- Chờ **điều kiện thật**: thấy ít nhất 1 link `/reel/<id>/` và số view (ví dụ text `1,2K` / `5.6K` / `123`).
- Scroll nhẹ 1–2 lần nếu chưa đủ 5 reel.

### 3. Đọc 5 reel đầu tiên (mới nhất)

Với mỗi reel lấy:
- `id`: từ `a[href*="/reel/"]` (regex `/reel/(\d+)`)
- `view`: số hiển thị trên card (parse `K`=nghìn, `M`=triệu, dấu phẩy thập phân)
- (không còn cột like/comment/share trong `Stats` — schema v3b gọn còn 5 cột)

Cách lấy đơn giản: `evaluate_script` trả object:
```js
() => {
  const out = [];
  document.querySelectorAll('a[href*="/reel/"]').forEach(a => {
    const m = a.getAttribute('href').match(/reel\/(\d+)/);
    if (!m) return;
    const card = a.closest('div')?.parentElement?.parentElement || a;
    const txt = (card.innerText || '').replace(/\n/g, ' ');
    const vm = txt.match(/([\d.,]+)\s*(K|M|nghìn|triệu)?\b/);
    ...
  });
  return out;
}
```
> Facebook đổi DOM liên tục — ưu tiên regex `href="/reel/(\d+)"` + text số trong card gần nhất; kiểm bằng `take_screenshot` nếu số trông lạ.

### 4. Ghi Sheet

1. Đọc `Stats` (cột REEL_ID) + `Reel` (cột LINK) — biết reel nào mới.
2. Reel mới → thêm dòng vào `Reel`: `ID` tiếp theo, `PAGE_ID` = `Page.ID` (nội bộ), `LINK`, `LINKED = FALSE` + **kéo công thức** D (VIEW), F (LAST_STATIS_AT), G (STATUS) — xem `rules/thong-ke.md` mục 4.
3. Ghi `Stats` mỗi reel 1 dòng (append cuối): `ID` max+1 …, `PAGE_ID` (nội bộ), `REEL_ID` (text), `VIEW`, `STATIS_AT` = giờ VN `yyyy-MM-dd HH:mm:ss`.

> Dòng `Stats` nên ghi **theo thứ tự thời gian** (mốc mới thêm ở cuối) vì công thức `Reel` lấy dòng cuối cùng khớp `REEL_ID`.

### 5. Kiểm chứng + báo cáo

- Đọc lại `Reel`: cột VIEW đã đổi, STATUS hiện 🟡/✅; `Stats` có dòng mới.
- Báo cáo: tổng view lần này, số reel 🟡 chưa gắn link (kèm link reel), page nào view tăng.
- Page ngừng dùng: đổi `STATUS` trong `Page` (không xoá).

## Không được làm

- Không gọi Graph API để đo (đã bỏ hướng API).
- Không sửa cột ngoài `Stats`/`Reel` (ID, PAGE_ID, LINK, LINKED, công thức).
- Không báo xong khi chưa đọc lại Sheet.

## Tham khảo MMO cũ

`..\MMO\.opencode\skills\stats-fanpage\` (bản cũ dùng ChatGPT; giữ lại để xem cách parse số `K/M/triệu` và kiểm tra dashboard), `..\MMO\.opencode\rules\chrome-tab-profile.md` (bẫy CDP).
