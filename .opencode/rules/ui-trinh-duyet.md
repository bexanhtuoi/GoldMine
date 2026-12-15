---
name: Rule — UI Facebook bằng trình duyệt thật (v3)
description: Nguyên tắc dùng UI thay Graph API — MateLogin profile (MCP/Local API), CDP, nhịp người, kiểm chứng, các bẫy đã gặp (tham khảo MMO cũ).
tags:
  - mmo
  - ui
  - chrome
  - matelogin
  - cdp
paths:
  - "**/*.md"
---

# Rule: UI Facebook bằng trình duyệt thật (v3)

> **Bối cảnh (15/12/2026)**: Business/app bị Facebook hạn chế vì automation API → **bỏ hẳn Graph API** cho thao tác ghi (comment, đăng, đo view). Mọi thao tác Facebook bây giờ làm bằng **UI trên trình duyệt thật của via** (profile **MateLogin**), nhịp người, số lượng nhỏ.

## 1. Khi nào dùng UI

| Việc | Cách làm v3 |
|---|---|
| Tạo ảnh bìa + truyện | **Không phải UI** — Apps Script (trigger 5 phút) làm bằng ArgoLink + CMS |
| Đo view reel | **UI** — mở link page công khai (profile nào cũng được) → 5 reel mới nhất → ghi `Stats` |
| Comment link dưới reel | **UI** — mở đúng profile via giữ page → comment dưới tên page → kiểm lại → `Reel.LINKED=TRUE` |
| Đăng reel / reup | UI (chưa làm ở v3 — khi cần mới) |

## 2. Profile via — MateLogin (15/12/2026: thay GPMLogin)

**Môi trường mới = MateLogin** (đã cài `%LOCALAPPDATA%\Programs\MateLogin\MateLogin.exe`, dữ liệu `%APPDATA%\matelogin`, 4 profile đang tạo: *Hoàn Vi Đái · Võ Thanh Yến · Chiêm Quốc Trường · Jonathan Rivera* — cần anh xác nhận map với `Page.VIA_NAME`).

Có 2 đường điều khiển:

1. **MCP `matelogin-mcp`** (đã lắp ở **project scope** `.opencode/opencode.jsonc`: `MateLogin.exe --mcp`):
   - Tool hay dùng: `list_profiles` (có `cdp_port`), `launch_profile` (trả `wsUrl`), `stop_profile`, `navigate` / `visit_url`, `find`, `click_element`, `type_text`, `press_key`, `scroll`, `snapshot`, `get_page_text`, `screenshot`, `tabs`, `act`, `wait_for`.
   - Workflow: `list_profiles` → `launch_profile {id}` → `navigate` → `snapshot`/`get_page_text` → `click_element`/`type_text` → `stop_profile`.
2. **Local API** (dùng khi không tiện MCP): đọc `~/.matelogin/local-api.json` → `{ port: 51888, token, instance }`.
   - `GET http://127.0.0.1:<port>/v1/ping` (header `Authorization: Bearer <token>`) → phải khớp `instance`.
   - `GET /v1/profiles?page=1&page_size=100` → `{ items: [{ id, name, status, cdp_port, ... }], total }`.
   - `POST /v1/profiles/{id}/launch` → trả `wsUrl` (CDP) — chờ tối đa ~20s; `POST /v1/profiles/{id}/stop` để đóng.
   - Có thể attach CDP theo `cdp_port` (hoặc đọc `%APPDATA%\matelogin\profiles\<uuid>\DevToolsActivePort` — dòng 1 = port, dòng 2 = đường dẫn ws).
   - Ghi chú: `notes` của profile trong MateLogin có thể chứa mật khẩu/2FA → **không in ra log/chat**.

**Quy tắc cứng:** mỗi via = 1 profile MateLogin riêng + proxy riêng; **không tự mở phiên via / không 2FA / không đổi via** khi chưa được phép; mỗi cổng CDP 1 script/lượt; không tự chạy `MateLogin.exe` kèm `--remote-debugging-port` bằng dòng lệnh — luôn qua MCP `launch_profile` hoặc Local API `/launch`.
**Via theo việc (anh chốt 15/12/2026):** **thống kê = via Huy Hoàng** (Chrome profile `Work` trong `C:\Users\PC\Downloads\MMO\data\chrome-auto`, cổng **9333**, anh mở/đăng nhập); **via clone (MateLogin) chỉ để gắn link**. ⚠️ **Không tự navigate/test trên profile via của anh** — đã làm die via ngày 15/12/2026; chỉ thao tác khi anh cho phép rõ.

**Batch nhiều trình duyệt (anh chốt 15/12/2026):** thống kê / reup chạy **nhiều browser song song** — chia lô cho subagent, mỗi subagent 1 browser/cổng riêng:
- MateLogin: `list_profiles` → `launch_profile({id})` → mỗi profile có `cdp_port` (49331 · 62261 · 51955 · …) + `wsUrl`.
- Hoặc Chrome riêng từng cổng: `chrome.exe --user-data-dir=<thư mục riêng> --remote-debugging-port=9341… --headless=new` (Chrome 136+ chặn remote-debugging trên profile mặc định → phải có `--user-data-dir` riêng).
- **Không** cho 2 subagent dùng chung 1 cổng; **không** cho 2 subagent cùng ghi `Stats` (đua ID) → subagent trả JSON, main agent ghi Sheet 1 lần (xem `rules/sheet-mcp.md`).

**Bản đồ trình duyệt tham khảo từ MMO cũ (v1 — chỉ để hiểu cách cũ, KHÔNG dùng GPMLogin nữa):**
- Duy Hoàng (40 page) → Chrome cổng **9333**, `data\chrome-auto`; Phạm Bình Tuấn → cổng **9334**, `data\chrome-tuan`; Jonathan Rivera → GPMLogin cổng 9402.
- Chrome mở bằng `--user-data-dir` riêng + `--remote-debugging-port=<cổng>`; `chrome-devtools` MCP nối `--browserUrl http://127.0.0.1:9333` (không dùng `--autoConnect`).
- Mỗi cổng 1 script; xong phải `process.exit(0)`; bẫy CDP: xem mục 3 dưới.

## 3. Bẫy CDP/UI đã gặp (từ MMO cũ — đọc trước khi viết script mới)

1. `document.visibilityState = hidden` → video/DOM lazy không load: bật `Emulation.setFocusEmulationEnabled {enabled:true}` + `Page.setWebLifecycleState {state:'active'}` sau khi connect.
2. **Không click theo toạ độ** (lệch tỉ lệ cửa sổ) → bắn sự kiện vào đúng phần tử (`pointerdown/mousedown/pointerup/mouseup/click`) hoặc dùng `element.click()`.
3. **Click 1 lần** vào `elementFromPoint` tâm phần tử — click 2 lần (con + cha) làm menu mở rồi đóng ngay.
4. Tab treo renderer (evaluate timeout) dù cổng sống → mở tab mới rồi đóng tab treo.
5. Bảng/trang Meta tải dần → chờ **điều kiện thật** (thấy số view, thấy reel id…), đừng chờ cứng "đủ N dòng".
6. Nút 3 chấm / checkbox Meta **không có aria-label** → tìm theo innerText khối cha.
7. Script CDP xong phải **`process.exit(0)`** (hoặc `process.exitCode`) — nếu không node treo vì WebSocket/fetch giữ event loop.
8. Không viết JS dài trong `node -e` (PowerShell ăn `&`, `|`, `"`) → viết file `.js` trong `tempt/` hoặc `scripts/` rồi `node file.js`.
9. Không sửa file tiếng Việt bằng `-replace` PowerShell → dùng editor UTF-8.
10. Log tiến trình có `+giây` đầu dòng để biết bước nào chậm.

## 4. Nhịp người — bắt buộc

- 1 page / lần, nghỉ ngẫu nhiên 20–60s giữa các page/lần comment; không làm dồn, không chạy đêm tự động.
- Khi thấy dấu hiệu lạ (checkpoint, yêu cầu xác minh, nút lạ, "You're temporarily blocked", trang bảo mật) → **dừng ngay**, chụp màn hình, báo anh. Không cố bấm tiếp.
- Không đăng nhập lại, không nhập 2FA, không đổi proxy/via.

## 5. Kiểm chứng sau khi làm UI

- Comment: đọc lại thấy comment **dưới tên page** (đúng nội dung, đúng thời gian) → chụp màn hình → mới ghi `Reel.LINKED = TRUE` + `Queue STATUS = DONE`.
- Đo view: ghi xong `Stats` → đọc lại Sheet, số khớp với số vừa thấy trên UI.
- Nếu có điều kiện, đối chiếu thêm GET Graph **chỉ để đọc lại** (không dùng để ghi) nếu còn token hợp lệ — không bắt buộc.

## 6. Tham khảo code UI cũ (MMO v1 — lịch sử, đã bỏ GPMLogin)

- `..\MMO\.opencode\rules\chrome-tab-profile.md` — bản đồ cổng/CDP, bẫy (phần GPMLogin chỉ còn tính lịch sử).
- `..\MMO\.opencode\skills\gan-link-truyen\` — skill comment UI cũ (selector/text area/kiểm chứng).
- `..\MMO\.opencode\skills\stats-fanpage\` — đo view bản cũ (cách parse số `K/M/triệu`).
- `..\MMO\scripts\cdp.js`, `sheet.js` — helper CDP/Sheet cũ.
