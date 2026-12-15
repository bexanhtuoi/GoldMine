---
name: gan-link-ui
description: Gắn link truyện vào reel bằng UI (comment dưới tên page) — mở đúng profile via giữ page (MateLogin), comment đúng nội dung Story.COMMENT, đọc lại kiểm chứng, cập nhật Reel.LINKED=TRUE. Dùng khi người dùng nói "gắn link", "comment link", hoặc khi rà thấy reel 🟡 chưa gắn link.
---

# Gắn link truyện bằng UI (v3b)

> Quy tắc nghiệp vụ: `.opencode/rules/gan-link.md` · rule UI: `.opencode/rules/ui-trinh-duyet.md`.

> v3b (15/12/2026): **không có job `LINK` trong Queue** (Queue chỉ còn `STORY`). Agent tự đọc Sheet `Page` + `Story` + `Reel` để biết việc.

## Cần có trước khi làm

1. Page `STATUS = ACTIVE`; `Story.LINK` (cột G) đã có link; `Story.COMMENT` (cột H) có nội dung (hoặc dùng mẫu `commentTextFor`).
2. Reel mục tiêu: dòng trong `Reel` có `PAGE_ID` (Page.ID nội bộ), `STATUS = 🟡`, `LINKED = FALSE` — hoặc reel anh chỉ định.
3. **Xác nhận với anh** trước khi mở profile via (không tự mở phiên / 2FA).
4. MCP `matelogin-mcp` (project scope) phải dùng được — nếu không kết nối → báo anh, không tự mở exe bằng dòng lệnh.

## Quy trình

### 1. Chọn reel để gắn

- Xem `Reel` trên Sheet: lọc `PAGE_ID` của page, `STATUS = 🟡`, `LINKED = FALSE` → lấy `LINK` (dạng `https://www.facebook.com/reel/<id>`).
- Vào page (đúng via giữ page) → kiểm tra reel còn tồn tại và chưa có comment link của page.

### 2. Mở đúng profile via

```
matelogin-mcp.list_profiles            → tìm profile theo Page.VIA_NAME (đối chiếu tên/handoff của anh)
matelogin-mcp.launch_profile({ id: <profile id> }) → trả wsUrl / cdp_port
```

- Chưa rõ profile nào của via nào → **hỏi anh** (4 profile: Hoàn Vi Đái · Võ Thanh Yến · Chiêm Quốc Trường · Jonathan Rivera — chưa chốt map với VIA_NAME).
- Thao tác trang: dùng tool `matelogin-mcp` (`navigate`, `snapshot`, `click_element`, `type_text`, `press_key`, `get_page_text`, `screenshot`) hoặc nối CDP vào `wsUrl`/`cdp_port` (xem `tempt/mate-api.js` để gọi Local API nếu cần).
- Tuyệt đối không chạy `MateLogin.exe --remote-debugging-port` bằng dòng lệnh.

### 3. Comment

1. Page switching → page → reel → bấm **Comment** (phải là tên page, không phải tài khoản via).
2. Dán đúng nội dung `Story.COMMENT` hoặc:
   `NEXT PART 2: 👇 https://l.facebook.com/l.php?u=<Story.LINK>  Part 3 and 4 is ready. If you're still following this story, leave a ❤️ or a short "YES" so I know you want the next part.`
3. Gửi **1 lần**. Chờ hiện comment.
4. **Đọc lại**: comment hiện dưới tên page, đúng nội dung, thời gian vừa xong → `screenshot` lưu ảnh.

### 4. Ghi Sheet (Sheets API — service account)

- `Reel` dòng reel: `LINKED = TRUE` (cột E).
- Đọc lại xác nhận.
- Không còn `Queue` DONE cho việc này.

### 5. Báo cáo

- Page, reel link, nội dung comment, giờ, ảnh chụp.

## Lỗi

- Không tìm thấy reel / đã xoá → ghi chú, báo anh.
- Trang lạ, checkpoint, yêu cầu xác minh → **dừng ngay**, chụp màn hình, báo anh.
- Không chắc đã gửi hay chưa → mở lại reel xem trước khi thử lại (đọc lại đã có comment thì ghi LINKED=TRUE, không comment lần 2).

## Tham khảo

- `tempt/mate-api.js` — mẫu gọi MateLogin Local API.
- `..\MMO\.opencode\skills\gan-link-truyen\SKILL.md` — quy trình comment UI bản cũ (selector/text area/kiểm chứng).
- `..\MMO\scripts\cdp.js` — helper CDP cũ; `..\MMO\.opencode\rules\chrome-tab-profile.md` — bẫy CDP.
