---
name: Rule — UI Facebook bằng trình duyệt thật (v3)
description: Nguyên tắc dùng UI thay Graph API — GPMLogin profile, CDP, nhịp người, kiểm chứng, các bẫy đã gặp (tham khảo MMO cũ).
tags:
  - mmo
  - ui
  - chrome
  - gpmlogin
  - cdp
paths:
  - "**/*.md"
---

# Rule: UI Facebook bằng trình duyệt thật (v3)

> **Bối cảnh (15/12/2026)**: Business/app bị Facebook hạn chế vì automation API → **bỏ hẳn Graph API** cho thao tác ghi (comment, đăng, đo view). Mọi thao tác Facebook bây giờ làm bằng **UI trên trình duyệt thật của via** (GPMLogin profile), nhịp người, số lượng nhỏ.

## 1. Khi nào dùng UI

| Việc | Cách làm v3 |
|---|---|
| Tạo ảnh bìa + truyện | **Không phải UI** — Apps Script (trigger 5 phút) làm bằng ArgoLink + CMS |
| Đo view reel | **UI** — mở link page công khai (profile nào cũng được) → 5 reel mới nhất → ghi `Stats` |
| Comment link dưới reel | **UI** — mở đúng profile via giữ page → comment dưới tên page → kiểm lại → `Reel.LINKED=TRUE` |
| Đăng reel / reup | UI (chưa làm ở v3 — khi cần mới) |

## 2. Profile via — quy tắc cứng

- Mỗi via = **1 profile GPMLogin** riêng + proxy riêng (xem cột `VIA_NAME` trên tab `Page` để biết page thuộc via nào).
- Mở profile bằng **MCP `gpmlogin` → `start_profile`** (trả `websocket_debugging_url` / `remote_debugging_port`) rồi nối CDP vào cổng đó. **Không tự chạy `.exe` GPMLogin với `--remote-debugging-port`** — đã làm một via dính checkpoint.
- **Không tự mở phiên via / không tự xác minh 2FA / không đổi via** khi anh chưa cho phép. Đây là việc anh duyệt từng lần.
- Tiêu đề cửa sổ GPMLogin có `<pass>|<2FA>|<email>` → **không log** phần sau dấu `|`.
- Mỗi cổng CDP chỉ 1 script/lượt. Không chạy 2 script cùng lúc trên 1 cổng.
- Đo view (page công khai) thì **không cần** profile của via — dùng profile nào cũng được (kể cả Chrome thường), vì không cần đăng nhập.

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

## 6. Tham khảo code UI cũ (MMO v1)

- `..\MMO\.opencode\rules\chrome-tab-profile.md` — bản đồ cổng/CDP, GPMLogin, bẫy.
- `..\MMO\.opencode\skills\gan-link-truyen\` — skill comment UI (cũ, dùng Graph trước đây + CDP).
- `..\MMO\.opencode\skills\stats-fanpage\` — đo view (bản cũ dùng ChatGPT; nay thay bằng đọc UI trang công khai).
- `..\MMO\scripts\gpm-*.js`, `cdp.js`, `sheet.js` — helper CDP/GPMLogin/Sheet cũ.
