---
name: gan-link-ui
description: Gắn link truyện vào reel bằng UI (comment dưới tên page) theo job LINK trong Queue — mở đúng profile via giữ page, comment đúng nội dung Story.COMMENT, đọc lại kiểm chứng, cập nhật Reel.LINKED=TRUE + Queue DONE. Dùng khi có job LINK PENDING hoặc người dùng nói "gắn link", "comment link".
---

# Gắn link truyện bằng UI (v3)

> Quy tắc nghiệp vụ: `.opencode/rules/gan-link.md` · rule UI: `.opencode/rules/ui-trinh-duyet.md`.

## Cần có trước khi làm

1. Job `LINK` PENDING trong `Queue` (cột: `PAGE_ID` = Page.ID nội bộ, `REF_ID` = Story ID).
2. `Page.STATUS = ACTIVE`; `Story.LINK` (cột J) có link; `Story.COMMENT` (cột K) hoặc dùng mẫu `commentTextFor`.
3. **Xác nhận với anh** trước khi mở profile via (không tự mở phiên / 2FA).
4. GPMLogin MCP phải đang chạy (app GPMLogin mở). Nếu MCP không kết nối → báo anh, không tự mở exe.

## Quy trình

### 1. Chọn reel để gắn

- Vào page (đúng via giữ page) → tab Reels → tìm reel **đang 🟡** (> 5.000 view) chưa có comment link; hoặc reel anh chỉ định.
- Trên `Reel` sheet: dòng reel khớp `PAGE_ID` (nội bộ) và `LINK`, `LINKED = FALSE` → xác định dòng để cập nhật sau.

### 2. Mở đúng profile via

```
gpmlogin MCP: list_profiles → tìm profile của via (theo Page.VIA_NAME)
gpmlogin.start_profile(profile_id, remote_debugging_port) → websocket_debugging_url
```
- Chưa rõ profile nào của via nào → **hỏi anh**.
- Nối CDP (ws) → nếu dùng `chrome-devtools` MCP thì trỏ tới đúng cổng profile vừa mở.
- Tuyệt đối không chạy `GPMLogin.exe --remote-debugging-port` bằng dòng lệnh.

### 3. Comment

1. Page switching → page → reel → bấm **Comment** (phải là tên page, không phải tài khoản via).
2. Dán đúng nội dung `Story.COMMENT` hoặc:
   `NEXT PART 2: 👇 https://l.facebook.com/l.php?u=<Story.LINK>  Part 3 and 4 is ready. If you're still following this story, leave a ❤️ or a short "YES" so I know you want the next part.`
3. Gửi **1 lần**. Chờ hiện comment.
4. **Đọc lại**: comment hiện dưới tên page, đúng nội dung, thời gian vừa xong → `take_screenshot` lưu ảnh.

### 4. Ghi Sheet (Sheet API — service account)

- `Reel` dòng reel: `LINKED = TRUE`.
- `Queue` dòng job: `STATUS = DONE`, `FINISHED_AT = now`.
- Đọc lại xác nhận.

### 5. Báo cáo

- Page, reel link, nội dung comment, giờ, ảnh chụp, Queue ID.

## Lỗi

- Không tìm thấy reel / đã xoá → Queue `ERROR`, ghi lỗi, báo anh.
- Trang lạ, checkpoint, yêu cầu xác minh → **dừng ngay**, chụp màn hình, báo anh.
- Không chắc đã gửi hay chưa → mở lại reel xem trước khi thử lại (đọc lại đã có comment thì ghi DONE, không comment lần 2).

## Tham khảo MMO cũ

- `..\MMO\.opencode\skills\gan-link-truyen\SKILL.md` — quy trình comment UI bản cũ (có đoạn chọn/profile/kiểm chứng).
- `..\MMO\.opencode\skills\gan-link-truyen\scripts\comment.js` — code UI cũ (CDP) để xem selector/textarea/click pattern.
- `..\MMO\scripts\gpm-*.js`, `cdp.js` — helper GPMLogin/CDP.
- `..\MMO\.opencode\rules\chrome-tab-profile.md` — bản đồ cổng + bẫy CDP.
