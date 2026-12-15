---
name: gan-link-ui
description: Gắn link truyện vào reel bằng UI — CHỈ phần Facebook (chuyển page → mở reel → comment dưới tên page → đọc lại kiểm chứng → đánh dấu Reel.LINKED=TRUE). Link truyện đã có sẵn trên Sheet (Story.LINK cột J, comment mẫu cột K) nên KHÔNG tạo ảnh/truyện ở đây. Dùng khi người dùng nói "gắn link", "comment link", hoặc rà thấy reel 🟡 chưa gắn.
---

# Gắn link truyện bằng UI (v3c — chỉ phần Facebook)

> Quy tắc: `.opencode/rules/gan-link.md` · UI/MateLogin: `.opencode/rules/ui-trinh-duyet.md` · ghi Sheet: `.opencode/rules/sheet-mcp.md` · kiểm chứng: `.opencode/rules/giam-sat.md`.

## Phạm vi (anh chốt 15/12/2026)

- **Chỉ làm UI**: mở đúng profile via → chuyển page → mở reel → comment → kiểm chứng → ghi `Reel.LINKED = TRUE` (cột E).
- **Không** tạo ảnh, **không** tạo truyện, **không** đẩy job — link đã có trên Sheet (trigger tự tạo truyện + ghi `Story.LINK` cột J; `Story.COMMENT` cột K là công thức ghép sẵn nội dung comment).

## Cần có trước khi làm

1. `Page` (MCP sheets): page `STATUS = ACTIVE`, `STORY_ID` (B), `VIA_NAME` (G).
2. `Story` cột `J LINK` có link (không trống); cột `K COMMENT` có nội dung (chứa đúng link).
3. `Reel`: dòng reel của page có `G STATUS = 🟡` (hoặc reel anh chỉ định), `E LINKED = FALSE` → lấy `C LINK` (`https://www.facebook.com/reel/<id>`).
4. **Anh cho phép mở profile via** (không tự mở phiên/2FA).

## Via → profile (MateLogin)

| `Page.VIA_NAME` | Page hiện tại | Profile |
|---|---|---|
| `Hoàn Vi Đái` | 11–20 | MateLogin `1. Hoàn Vi Đái` (cdp ~49331) |
| `Huy Hoàng` | 1–10 | **chưa có profile MateLogin** → báo anh |
| `Võ Thanh Yến` / `Chiêm Quốc Trường` / `Jonathan Rivera` | — | profile 2/3/4 trong MateLogin |

Chưa rõ → hỏi anh, không tự đoán.

## Quy trình

### 1. Mở đúng profile via
```
matelogin-mcp.list_profiles → tìm profile theo VIA_NAME
matelogin-mcp.launch_profile({ id }) → cdp_port / wsUrl
```
- Điều khiển: tool `matelogin-mcp` (`navigate`, `snapshot`, `click_element`, `type_text`, `press_key`, `get_page_text`, `screenshot`, `scroll`) hoặc CDP vào `cdp_port` (`tempt/mate-api.js` — Local API port 51888).
- Không chạy `MateLogin.exe --remote-debugging-port` bằng dòng lệnh.

### 2. Chuyển page + mở reel
- Vào page đang giữ: `https://www.facebook.com/<PAGE_ID>` → chuyển sang page (menu tài khoản → chọn page, hoặc vào trực tiếp `https://www.facebook.com/reel/<id>` khi đang act-as-page).
- Kiểm tra đã đúng **tên page** (không phải via) trước khi comment.

### 3. Comment (1 lần)
- Bấm **Comment** (dưới tên page) → dán nội dung `Story.COMMENT` (cột K) → gửi.
- **Gửi 1 lần**. Chờ comment hiện.

### 4. Đọc lại kiểm chứng
- Comment hiện **dưới tên page**, đúng nội dung, thời gian vừa xong → chụp ảnh (`screenshot`).
- Không chắc đã gửi → mở lại reel kiểm tra, **không comment lần 2**.

### 5. Ghi Sheet (MCP sheets)
- `update-cells` ô `E<dòng>` của reel: `TRUE` → đọc lại xác nhận `true`.
- Báo cáo: page, reel link, nội dung comment, giờ, ảnh chụp.

## Lỗi

- Không tìm thấy reel / đã xoá → ghi chú, báo anh.
- Checkpoint / yêu cầu xác minh / trang lạ → **dừng ngay**, chụp màn hình, báo anh.

## Tham khảo

- `tempt/mate-api.js` (mẫu gọi MateLogin Local API).
- `..\MMO\.opencode\skills\gan-link-truyen\SKILL.md` — quy trình comment UI bản cũ (selector/text area/kiểm chứng).
