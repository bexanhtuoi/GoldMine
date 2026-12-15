---
name: tao-truyen
description: Xếp việc STORY vào Queue để trigger 5 phút TỰ ĐỘNG tạo ảnh bìa + truyện 5 phần trên CMS và ghi Story.LINK (cột J), rồi theo dõi tới khi xong. KHÔNG tạo truyện bằng tay. Dùng khi có Story mới cần tạo truyện/trả về khi người dùng nói "xếp story", "tạo truyện cho page X", "chạy queue".
---

# Tạo truyện = auto (skill này chỉ xếp việc + kiểm chứng)

> Tạo truyện **không làm tay**: Apps Script trigger 5 phút (`runQueueTrigger`) tự chạy mọi job `STORY` trong `Queue`
> (ảnh bìa ArgoLink → truyện 5 phần CMS → ghi `Story.LINK` cột **J** → Telegram). Skill này chỉ hướng dẫn xếp việc và kiểm chứng.

## Khi nào dùng

- Có Story mới (đủ `E FULL_STORY_LINK` có `&tab=` + `I IMAGE_PROMPT`) mà `J LINK` còn trống.
- Hoặc anh nói "xếp story / tạo truyện cho story X / page X".

## Cách làm (xếp việc)

1. Đọc bằng MCP `sheets`: `Story!A2:K400` + `Queue!A2:I400` (xem `rules/sheet-mcp.md`).
2. Chọn Story có `E` + `I` mà `J` trống, chưa có job `STORY` PENDING/RUNNING (hoặc ERROR < 3 lần).
3. Thêm 1 dòng cuối `Queue` (9 cột): `[ID mới, 'STORY', StoryID, 'PENDING', 0, now, '', '', '']` — `now` giờ VN `yyyy-MM-dd HH:mm:ss`. (Hoặc trong Sheet: menu **Job → Tạo truyện cho Story thiếu link**.)
4. Đọc lại dòng vừa thêm.

> Trigger chạy mỗi 5 phút, tối đa `STORY_BATCH_PER_RUN` (2) truyện/lượt, 1 truyện ~1 phút. Không cần chạy gì thêm.

## Theo dõi + kiểm chứng

1. Đọc `Queue` (STATUS/ATTEMPTS/ERROR) + `Story!J` — chờ tới `DONE` và thấy link `https://familyechoes.hadu.io.vn/stories/...`.
2. (tuỳ chọn) `GET /api/stories?q=<tiêu đề>` qua CMS relay → `parts = 5`, `status = published`.
3. Telegram bot báo "Đã tạo truyện Story X".
4. Sau khi có link → việc tiếp theo là **gắn link bằng UI** (skill `gan-link-ui`), không còn job `LINK` tự sinh.

## Lỗi thường gặp

| Lỗi trong `Queue.ERROR` | Xử lý |
|---|---|
| `Doc chứa 9 tiêu đề phần…` / `4 tiêu đề phần` | Doc lỗi → báo anh sửa doc (không tự cắt) |
| Ảnh ArgoLink (403/…) | Kiểm `IMAGE_API_KEY` tab `ENV`; ≥3 lần → ERROR + Telegram |
| Job treo `RUNNING` | `recoverStaleQueue` tự trả PENDING sau 15 phút |
| Trigger không chạy | Sheet menu Job → Hẹn giờ → bật nhóm **Queue 5 phút** |

## Tham khảo

- `appscript/src/JobStory.gs`, `QueueService.gs`, `CmsClient.gs` · `.opencode/rules/cms-api.md`.
