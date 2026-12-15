---
name: tao-truyen
description: Xếp việc STORY vào Queue để trigger 5 phút tạo ảnh bìa + truyện 5 phần trên CMS và ghi Story.LINK; theo dõi đến khi có LINK (Queue DONE) và báo Telegram. Dùng khi người dùng nói "tạo truyện", "làm truyện cho page", "xếp story", "chạy queue", hoặc sau khi thêm Story mới.
---

# Tạo truyện bằng trigger STORY (v3b)

## Khi nào dùng

- Có Story mới (đủ `FULL_STORY_LINK` (cột D, link doc có `&tab=`) + `IMAGE_PROMPT` (cột F)) mà cột `LINK` (cột G) còn trống, cần tạo ảnh bìa + truyện 5 phần trên CMS.
- Hoặc người dùng nói "tạo truyện cho story X / cho page X".

## Cách làm

### 1. Xem Story nào thiếu link

Đọc tab `Story`: `ID`, `LINK` (G) trống, `FULL_STORY_LINK` (D) + `IMAGE_PROMPT` (F) có giá trị.
Page liên quan: tab `Page` cột `STORY_ID` = Story ID, `STATUS = ACTIVE`.

### 2. Xếp việc STORY

- Trong Sheet: menu **Job → Tạo truyện cho Story thiếu link** (xếp hết các story đủ dữ liệu chưa có link), hoặc
- Ghi 1 dòng `Queue` cho từng story: `JOB = STORY`, `REF_ID = <Story ID>`, `STATUS = PENDING`, `ATTEMPTS = 0`, `REQUESTED_AT = now` (cột: ID · JOB · REF_ID · STATUS · ATTEMPTS · REQUESTED_AT · STARTED_AT · FINISHED_AT · ERROR — **không còn cột PAGE_ID**).

### 3. Theo dõi

- Trigger `runQueueTrigger` chạy mỗi 5 phút (chỉ chạy khi có `STORY` PENDING).
- Mỗi lượt tối đa 2 story (`STORY_BATCH_PER_RUN`); 1 story mất ~1 phút (ảnh ArgoLink ~45s + CMS ~10s).
- Poll `Queue` + `Story!G` (dùng script Node + service account như `tempt/v3-check-story3.js`).
- Khi xong: `Queue.STATUS = DONE`; `Story.LINK` (cột G) có URL `https://familyechoes.hadu.io.vn/stories/...`; `Story.COMMENT` (cột H) là công thức ghép từ cột G → tự có nội dung comment.
- Không còn bước tự tạo job `LINK` (v3b đã bỏ — việc gắn link là việc UI của agent, xem skill `gan-link-ui`).

### 4. Kiểm chứng (không tin log)

1. `Story!G` có link; đọc lại đúng ô.
2. CMS: `GET /api/stories?q=<tiêu đề>` (qua relay, `X-Relay-Key`) → `parts = 5`, `status = published`.
3. (tuỳ chọn) mở trang truyện công khai, bấm `Next →` đủ 5 phần, trang 5 có "This is the last part".
4. Telegram: bot báo "Đã tạo truyện Story X" (nếu lỗi, xem `Queue.ERROR`).

### 5. Sau đó

- Giao việc gắn link cho skill `gan-link-ui` (cần anh cho phép mở profile via — MateLogin).

## Lỗi thường gặp

| Lỗi | Xử lý |
|---|---|
| `Doc có 4/9 tiêu đề phần` | Sửa doc (`FULL_STORY_LINK` có `&tab=`); job sẽ retry tối đa 3 lần → `ERROR` |
| Ảnh lỗi (ArgoLink 403/… ) | Kiểm `IMAGE_API_KEY` trong tab `ENV`; `ATTEMPTS` tăng, ≥3 → `ERROR` + Telegram |
| Job `STORY` treo `RUNNING` | `recoverStaleQueue` tự trả về PENDING sau 15 phút |
| Không thấy trigger chạy | Menu Job → Hẹn giờ → bật nhóm **Queue 5 phút** |

## Tham khảo

- `appscript/src/JobStory.gs`, `QueueService.gs`, `CmsClient.gs`.
- Chi tiết CMS: `.opencode/rules/cms-api.md`.
