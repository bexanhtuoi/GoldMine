---
name: Rule — Facebook Graph API (reel, comment, insights, token)
description: Endpoint + quyền + giới hạn của Graph API v27.0 cho fanpage, cách lấy token theo từng via và các lỗi phải nhận diện.
tags:
  - mmo
  - facebook
  - api
  - token
paths:
  - "**/scripts/fb*.js"
  - "**/*.md"
---

# Rule: Facebook Graph API

**Nguồn**: docs chính thức `developers.facebook.com` (tra 08/12/2026). **Graph API v27.0** là bản hiện hành.
**Trạng thái dự án**: ⬜ chưa gọi thật bằng token của mình — mọi mục dưới đây là hợp đồng của Meta, **phải kiểm chứng lại** ở lần chạy đầu.

## 1. Host và định dạng

- Gọi thường: `https://graph.facebook.com/v27.0/...`
- **Upload file reel: `https://rupload.facebook.com/video-upload/v27.0/{video_id}`** (khác host).
- Token truyền `?access_token=` hoặc header `Authorization: Bearer <token>`.

## 2. Lấy token (làm 1 lần cho mỗi via)

### 2.1. Tạo app
1. `developers.facebook.com/apps` → **Create app** → use case *Other* → type **Business**.
2. `App settings → Basic`: lấy **App ID** + **App Secret** (secret chỉ để đổi token, **không** đưa vào code/log).
3. **Chỉ acc chính cần "Meta Developer Account"** — đăng ký `developers.facebook.com` + **xác minh số điện thoại 1 lần** (SĐT của anh, không phải SĐT via).
4. **Thêm via vào app (không cần developer account, không cần SĐT):** App Dashboard → **App roles → Roles → Tester** → nhập tên/FB ID của via → *Send invitation*.
   - Via mở **Facebook → Cài đặt → Ứng dụng và trang web → mục Yêu cầu** → **Chấp nhận** (thành *Authorized App Tester*).
   - Giới hạn: app **không** gắn Business = tối đa **50 tester**; app gắn Business đã verify = 500 → 3 via thì thoải mái.
   - App có gắn Business portfolio thì role phải quản lý **trong Business Manager**, không phải App Dashboard.
   - App ở chế độ **Development** chỉ cho người có role dùng → thiếu bước này là token vô dụng.
   - Muốn dùng ngoài role (Live) phải **App Review + Business Verification**.
4b. ⚠️ **Phải bật quyền trong app TRƯỚC thì Graph API Explorer mới hiện.** Use case *Manage everything on your Page* mặc định chỉ có `business_management`, `pages_show_list`, `public_profile` → vào **Dashboard → Trường hợp sử dụng → Tùy chỉnh (use case) → Thêm (Add)** đủ 7 quyền: `pages_read_engagement`, `pages_read_user_content`, `pages_manage_posts`, `pages_manage_engagement`, `read_insights`, `pages_show_list`, `business_management`. Thiếu bước này, dropdown quyền ở Explorer **chỉ hiện 2 lựa chọn** (đã gặp 08/12/2026). Sau khi thêm phải F5 Explorer rồi **Generate Access Token lại** và đồng ý hộp thoại cấp quyền mới.
5. Mọi giá trị (App ID/secret, token từng via) điền vào **tab `ENV`** (hoặc Script Properties), không hard-code.

### 2.2. Lấy user token ngắn hạn

- **Graph API Explorer** (`developers.facebook.com/tools/explorer`) → chọn app → *Add permissions*: dùng đúng **7 quyền** dưới đây (anh chốt 13/12/2026), đừng tick cả rổ.

| # | Quyền | Dùng cho chỗ nào trong tool |
|---|---|---|
| 1 | `pages_show_list` | `fbListAccounts` → `GET /me/accounts` (lấy page + page token) |
| 2 | `pages_read_engagement` | `fbListReels` (`GET /{page_id}/video_reels`), `fbCommentSummary` (đọc `comments?summary`) |
| 3 | `read_insights` | `fbReelMetrics` / `fbReelStatsMany` (`GET /{video_id}/video_insights`) |
| 4 | `pages_manage_engagement` | `fbCreateComment` (comment dưới tên page) + `fbGetComment` (đọc lại để chốt) |
| 5 | `pages_manage_posts` | `fbPublishReel` (`POST /{page_id}/video_reels`) — đăng reup |
| 6 | `pages_read_user_content` | Đọc nội dung do người dùng tạo trên page (comment/caption nguồn) |
| 7 | `business_management` | Page thuộc Business portfolio (khi `/me/accounts` không trả ra) |

**Không cần** (đã rà 13/12/2026, tick vào chỉ làm App Review khó hơn): `email` (tool không đọc email FB; `userEmail()` là email Google) · `pages_manage_metadata` (webhook/cài đặt page) · `facebook_branded_content_ads_brand` · `facebook_creator_marketplace_discovery` · `public_profile` (chỉ để hiện tên người dùng, không dùng trong code).

- **Lấy đủ 7 quyền ngay từ đầu**: thêm quyền sau này buộc phải Generate Access Token lại, token cũ mất hiệu lực.
- Bấm **Generate Access Token** → đăng nhập **đúng via** → đồng ý. Token sống ~1–2 giờ.
- Sau khi tick/ thêm quyền: **F5 Explorer** rồi Generate lại, nếu không dropdown vẫn hiện danh sách quyền cũ.


### 2.3. Đổi sang long-lived (≈60 ngày)
```
GET /v27.0/oauth/access_token
  ?grant_type=fb_exchange_token
  &client_id=<APP_ID>
  &client_secret=<APP_SECRET>
  &fb_exchange_token=<TOKEN_NGAN>
```
Trả `access_token` + `expires_in` (giây). **Chỉ gọi từ máy mình, không client-side, không log.**

> **Không muốn dán App Secret?** Dùng **Access Token Debugger**: `developers.facebook.com/tools/debug/accesstoken/` → dán token → **Extend Access Token** → nhận token ~60 ngày. Cách này Meta tự ký bằng app secret nên không cần đưa secret vào máy.

### 2.4. Lấy page token (không có ngày hết hạn)
```
GET /v27.0/me/accounts?fields=id,name,access_token,tasks&access_token=<LONG_LIVED_USER_TOKEN>
```
- Page token sinh từ **user token long-lived** → **không hết hạn**, chỉ mất hiệu lực khi: đổi mật khẩu, gỡ quyền, mất role trên page, tài khoản bị khoá.
- `tasks` phải có `CREATE_CONTENT` (đăng) và `MODERATE` (comment) mới làm được việc.
- Thiếu page (page thuộc Business portfolio) → thử `GET /{business_id}/owned_pages?fields=id,name,access_token` với `business_management`.

### 2.5. Kiểm tra token trước khi dùng
```
GET /debug_token?input_token=<TOKEN>&access_token=<APP_ID>|<APP_SECRET>
```
→ xem `is_valid`, `scopes`, `expires_at`. Kiểm nhanh quyền: `GET /me/accounts`.

> ⚠️ Token long-lived có thể trả `expires_at: 0` = **không có ngày hết hạn** (đã gặp 08/12/2026, cùng lúc đó lần debug trước trả 2027-02-06). Cứ coi là "không hết hạn" nhưng **vẫn đặt nhắc kiểm tra lại trước mốc 60 ngày**, vì token chết khi đổi mật khẩu/2FA, gỡ app, hoặc mất role trên page.

### 2.6. Lưu trữ
- `data/tokens/<via>.json` (gitignore): `app_id`, `user_token`, `expires_at`, `pages{id:{name,token,tasks}}`.
- **Không** hard-code, **không** in ra log/report, không gửi qua chat. Hết 60 ngày phải lặp lại 2.2–2.4.

## 3. Endpoint dùng cho nghiệp vụ

### 3.1. Đăng reel (3 bước)
```
1) POST /{page_id}/video_reels   { upload_phase: "start", access_token }
   → { video_id, upload_url }
2) POST https://rupload.facebook.com/video-upload/v27.0/{video_id}
   headers: Authorization: OAuth <page_token>, offset: 0, file_size: <bytes>
   body: binary  (hoặc header file_url nếu video nằm trên server công khai)
3) POST /{page_id}/video_reels
   { upload_phase: "finish", video_id, video_state: "PUBLISHED", description, title? }
```
- Kiểm tra tiến trình: `GET /{video_id}?fields=status` → `uploading_phase.bytes_transfered` (dùng làm `offset` khi upload lại), `publishing_phase.publish_status` (`published`/`draft`/`scheduled`).
- Liệt kê reel: `GET /{page_id}/video_reels` (hỗ trợ `since`/`until`) → id + thời điểm.
- **✅ Đã chạy thật trọn vòng 08/12/2026 (page Roy Beckett `1451550118042491`, video 20,04s → cắt còn 17,00s):**
- `start` → `video_id`; upload 7,5 MB → `success`; `finish` (`PUBLISHED`) → `post_id`; sau ~6–10s: `video_status=ready`, `publishing_phase.publish_status=published`, `length=17`.
- **Caption 11.342 ký tự gửi đi, đọc lại đủ 11.342 — KHÔNG bị cắt** (tin đồn giới hạn ~2.200 là sai với reel của Page).
- Comment bằng page token: tạo được, tác giả hiện **đúng tên page**, giữ đủ 280/280 ký tự.
- Reel mới xuất hiện ngay trong `GET /{page_id}/video_reels` với `blue_reels_play_count = 0`.

⚠️ **Bẫy code**: `upload_phase` phải gửi trong **JSON body** (`POST` + `Content-Type: application/json`). Nếu gửi bằng query string, Facebook hiểu là **GET** và trả về **danh sách reel** thay vì phiên upload — đã mắc đúng lỗi này (thấy `video_id=undefined`).
- `/me/accounts` chỉ cần **`pages_show_list`** → có thể lấy danh sách page + `tasks` (CREATE_CONTENT/MODERATE/ANALYZE) **trước khi** xin các quyền ghi.

### 3.2. Đăng video thường (bài Part 1)
`POST /{page_id}/videos` với file hoặc `file_url`, kèm `description`.

### 3.3. Comment dưới tên page
```
POST /{video_id}/comments  { message }
```
- Có **read-after-write**: trả `id` của comment → `GET /{comment_id}?fields=message,from,created_time` để kiểm chứng.
- Quyền cần: `pages_manage_engagement` (comment as page) + `pages_read_engagement`.
- Đọc lại: `GET /{video_id}/comments?fields=message,from,created_time&limit=25&order=reverse_chronological`.

### 3.4. Insights
```
GET /{video_id}/video_insights?metric=blue_reels_play_count,fb_reels_total_plays,post_video_social_actions,post_video_likes_by_reaction_type
```
- Quyền: **`pages_manage_engagement` + `read_insights`**, token của người có task `ANALYZE`.
- Reel: `blue_reels_play_count` (play, không tính replay) · `fb_reels_total_plays` (có replay) · `post_impressions_unique` (reach) · `post_video_social_actions` (comment + share) · `post_video_likes_by_reaction_type`.
- Video thường: `total_video_views` (≥3s), `total_video_complete_views`, `total_video_avg_time_watched`…
- Dữ liệu chỉ có 2 năm gần nhất. **Độ trễ chưa rõ → phải đo thực tế.**

**✅ Đã kiểm chứng thật 08/12/2026 (page Jack Cameron, 3 reel):**

- Metric reel **hợp lệ**: `blue_reels_play_count` · `fb_reels_total_plays` · `fb_reels_replay_count` · `post_video_social_actions` · `post_video_likes_by_reaction_type` · `post_video_view_time` (ms) · `post_video_avg_time_watched` (ms) · `post_video_followers`.
- ⚠️ **`post_impressions_unique` KHÔNG hợp lệ** với `video_insights` v27 dù docs còn ghi → gửi kèm metric sai là **cả request 400**, nên phải **test từng metric** một lần đầu rồi mới gộp.
- Giá trị thật 1 reel: `blue_reels_play_count 338` · `fb_reels_total_plays 466` · `replay 128` · `likes {REACTION_LIKE:5}` · `avg_time_watched 11.023ms`.
- Metric **page-level còn dùng được**: `page_media_view` (thay `page_impressions`) · `page_post_engagements` · `page_follows` · `page_views_total` · `page_video_views` · `page_actions_post_reactions_total`.
- ⚠️ **`page_impressions` và `page_impressions_unique` đã bị bỏ** → 400 `invalid insights metric`.
- Chưa chốt: metric nào tương đương con số "view" mà dashboard `fbtool.site` đang hiển thị — phải so 1 page giữa 2 nguồn trước khi thay.
- ✅ **`/videos` trả `length` chính xác tới mili-giây** (`16.341`, `18.083`) → dùng để chọn nguồn reup + tính sàn 15s, **hết cảnh số bị làm tròn** như bảng trên UI.
- Reel chính là video object: `GET /{video_id}?fields=like_count` → **400** (field không tồn tại) → lấy like qua `video_insights`; đếm comment bằng `GET /{video_id}/comments?summary=true&limit=0` → `summary.total_count` + `can_comment` (kiểm tra được quyền comment trước khi đăng).

## 4. Giới hạn phải thiết kế vòng qua

| Giới hạn | Con số | Hệ quả |
|---|---|---|
| Reel qua API | **30 bài / 24 giờ — TÍNH THEO TỪNG PAGE**, cửa sổ trượt (18:00 hôm nay → 18:00 mai), chặn ở `POST /{page_id}/video_reels` | 44 page × 30 = ~1.320 reel/ngày → 44 reel/ngày **không bị chặn**; **không cần app thứ 2**. Đếm cả reel `SCHEDULED`; chưa rõ `DRAFT` có tính (nghi không) |
| Reel caption | ✅ **không bị cắt** — đã thử 11.342 ký tự, đọc lại đủ | Giới hạn ~2.200 chỉ là tin đồn; vẫn nên kiểm tra `description` sau mỗi lần đăng |
| Lỗi rate limit | trả **HTTP 400** kèm code trong body (`4/17/32/613`, `80001`, `613` riêng cho reels) | Không quyết định retry theo HTTP status; phải đọc `error.code` |
| Rate limit Pages (page token) | `4800 × số người tương tác page / 24h` (BUC) | Đọc/ghi lẻ tẻ thì thoải mái; theo dõi header `X-Business-Use-Case-Usage` |
| Comment/inbox | giới hạn riêng theo page | Bắn dồn sẽ bị chặn tạm (80001) |

**Thông số video reel**: 9:16 · **tối thiểu 540×960** (khuyến nghị 1080×1920) · 3–90 giây · 24–60 fps · H.264/265 · AAC.
⚠️ Video Seedance 480p có thể **dưới ngưỡng 540×960** → phải scale/upscale bằng ffmpeg trước khi upload, nếu không lỗi `1363127`.

## 5. Mã lỗi phải phân biệt

| Mã | Nghĩa | Xử lý |
|---|---|---|
| 190 | Token sai/hết hạn | Lấy lại token (2.2–2.4); **không** retry |
| 100 | Thiếu/sai tham số | Đọc message, sửa code |
| 200 / 283 | Thiếu quyền | Xin lại scope đúng, kiểm `tasks` |
| 368 | Bị coi là abusive | Dừng, giãn cách, báo anh |
| **459** | **User bị checkpoint** | Via bị khoá → **dừng, báo anh** (đúng ca Tuấn 08/12) |
| 32 / 80001 | Chạm rate limit page | Dừng, chờ theo `estimated_time_to_regain_access` |
| 1363040 / 1363127 / 1363128 / 1363129 | Sai tỷ lệ / phân giải / thời lượng / fps | Sửa file bằng ffmpeg rồi upload lại |
| 1363040 | Tỷ lệ ngoài 16:9–9:16 | Crop/pad về 9:16 |

## 6. Quy tắc bắt buộc

1. **1 via = 1 bộ token.** Không dùng token via này đăng page via khác (Meta trả lỗi quyền, và dễ mất via).
2. **Không log token**, không đưa token vào ảnh chụp, không commit `data/tokens/`.
3. **Không retry mù `POST`**: timeout → `GET` kiểm tra đã tạo chưa rồi mới quyết định (reel/comment trùng không xoá được dễ dàng).
4. **Kiểm chứng bằng `GET` sau mỗi lần ghi** — `success: true` chưa đủ, phải thấy id/status thật.
5. **Đăng đúng 1 lần**: `video_state: PUBLISHED` chỉ gọi 1 lần; nếu response mất, kiểm `GET /{page_id}/video_reels` trước khi gọi lại.
6. **Chưa kiểm chứng thì không hứa**: 3 câu còn treo — (a) limit 30 reel/24h tính theo app hay page; (b) metric nào tương đương "view" của dashboard hiện tại; (c) độ trễ insights. Trả lời bằng 1 ca chạy thật rồi ghi lại đây.

---

## 7. Năng lực đã kiểm chứng (08/12/2026) — trả lời trực tiếp 3 câu hỏi thường gặp

| Việc | Làm được? | Bằng chứng / cách làm |
|---|---|---|
| Lấy view **toàn bộ** reel của 1 page | ✅ | `GET /{page_id}/video_reels` + phân trang `paging.cursors.after` → đã chạy: Jack Cameron có **7 reel** (không phải 5), đo được cả 7. Dữ liệu insights là lifetime, tối đa 2 năm |
| Comment reel **dưới tên page (tác giả)** | ✅ về quyền, ⬜ chưa đăng thật | `POST /{video_id}/comments` bằng page token; kiểm tra trước `summary.can_comment = true`. Đã xác nhận cờ này = true. **Chưa gửi comment thật** (chờ anh cho phép) |
| Đăng reel lên page | ✅ về API, ⬜ chưa chạy | 3 bước ở mục 3.1; test an toàn bằng `video_state: "DRAFT"` trước khi `PUBLISHED` |

### 7b. Via phụ có dùng API để đăng/reup hộ page không?

**Được, nhưng phải hội đủ 2 điều kiện:**
1. Tài khoản via phụ **là Tester của app** (hoặc app đã Live) — nếu không, token của nó vô dụng.
2. Tài khoản via phụ có **task `CREATE_CONTENT`** trên page đó (chủ page cấp quyền). Sau khi được cấp, `/me/accounts` của via phụ sẽ trả page đó kèm token riêng.

⚠️ **Đã kiểm tra thật**: 4 page của Tuấn (`1385765591294132`, `1369676382905138`, `1513725291818580`, `1520590884462991`) **không có** trong `/me/accounts` của Duy Hoàng → **không dùng token Duy để đăng hộ được**, buộc phải có token của chính Tuấn (hoặc cấp quyền page cho Duy rồi dùng lại token Duy).

**Kiểm tra thêm 08/12/2026**: 4 page đó cũng **không** nằm trong Business `2420291555378527` (Philip Walter) — `client_pages` trả 49 page nhưng không có id nào ở trên; `owned_pages` trả 0 (cần quyền business admin/system user). → 4 page thuộc Business khác hoặc tài khoản Tuấn cá nhân.

**Ba đường xử lý, xếp theo độ đơn giản:**

| Đường | Cần gì | Đánh đổi |
|---|---|---|
| **A. Cấp quyền page cho Duy** (khuyến nghị) | Tuấn vào từng page → *Cài đặt → Quyền truy cập trang* → thêm **Duy Hoàng** làm **Quản trị viên/Biên tập viên** | Không cần token mới, không cần SĐT; nhưng cột E trong sheet sẽ lệch (page giữ bởi Tuấn nhưng thao tác bằng Duy) → phải ghi chú hoặc đổi cột E |
| **B. Lấy token Tuấn** | Tuấn phải **đăng ký Meta Developer Account + xác minh SĐT của Tuấn** rồi tạo token (hoặc làm Tester rồi vẫn cần developer account để mở Explorer) | Đúng mô hình "via giữ page", nhưng thêm 1 SĐT + 1 developer account |
| **C. OAuth bằng app của Duy** | Tuấn là Tester + app có redirect URI + app secret; Tuấn đăng nhập đồng ý quyền | Không cần developer account cho Tuấn, nhưng phải dựng luồng OAuth — nặng hơn A |

⚠️ Trước mọi đường: tài khoản Tuấn đang **bị khoá (08/12)** → phải mở khoá trước.

**Cách không phụ thuộc người (chạy 24/7)**: Business portfolio → **system user** + token của system user (cần Business Verification + App Review). Chưa làm, chỉ nêu hướng.

### 7c. Lấy token của via phụ KHÔNG cần developer account (luồng OAuth thủ công)

Via phụ chỉ cần **là Tester của app** + **bấm đồng ý trên link xin quyền**. Không cần đăng ký developer, không cần SĐT.

Chuẩn bị (làm 1 lần, app admin):
1. App Dashboard → **Facebook Login** (thêm product nếu chưa có) → **Settings** → *Valid OAuth Redirect URIs*: thêm `https://www.facebook.com/connect/login_success.html` → Save. Bật **Client OAuth login** + **Web OAuth login**.
2. Nếu bật **Require App Secret** ở Advanced settings → luồng `response_type=token` sẽ fail: tắt nó, hoặc dùng `response_type=code` + đổi code bằng app secret.
3. App roles → **Tester** → thêm via phụ → gửi lời mời.

Via phụ làm:
4. Facebook → *Cài đặt → Ứng dụng và trang web → mục Yêu cầu* → **Chấp nhận**.
5. Mở link (thay `{APP_ID}`):
```
https://www.facebook.com/v27.0/dialog/oauth
  ?client_id={APP_ID}
  &redirect_uri=https%3A%2F%2Fwww.facebook.com%2Fconnect%2Flogin_success.html
  &response_type=token
  &scope=pages_show_list,pages_read_engagement,pages_read_user_content,pages_manage_posts,pages_manage_engagement,read_insights,business_management
```
6. Bấm **Tiếp tục/Cho phép** → trình duyệt nhảy tới `...login_success.html#access_token=...&expires_in=...` → **copy nguyên URL đó** (token nằm sau dấu `#`, không hiện ở server).
7. Đưa URL/token cho app admin → dán token vào **Access Token Debugger → Extend Access Token** để lên ~60 ngày (vì token implicit chỉ sống 1–2 giờ).

Lỗi thường gặp: *App not set up* = chưa accept tester hoặc app chưa thêm Facebook Login; *URL Blocked* = chưa whitelist `login_success.html`; *Invalid Scopes* = quyền chưa bật trong use case (mục 2.1 bước 4b).

> **Có cần app mới cho mỗi via không?** **Không.** 1 app nhận nhiều via làm Tester là bình thường (tối đa 50 tester). Chỉ tạo app thứ 2 khi cần **tách suất 30 reel/24h** (nếu xác minh được limit tính theo app) hoặc muốn tách dấu vết app — nhưng vẫn cùng 1 developer account, nên không "ẩn" được chủ app.

---

## 8. Proxy theo từng via (đã kiểm chứng 08/12/2026)

**Mục đích**: mỗi via đi ra bằng 1 IP riêng để các tài khoản không bị ghép chung một dải IP.

**Cách làm (không cần thư viện ngoài)**
1. Khai trong `.env`: `VIA2_PROXY=http://user:pass@host:port` (để trống = đi thẳng).
2. `src/proxy.js` tự **chạy lại tiến trình** với `NODE_USE_ENV_PROXY=1` + `HTTPS_PROXY/HTTP_PROXY`, nên `fetch` đi qua proxy.
3. Job gọi `applyViaProxy(via)` (1 via) hoặc `runViaInChild(via)` (nhiều via).

**Đã test thật**: gắn proxy giả `http://127.0.0.1:9` → `fetch failed / ECONNREFUSED 127.0.0.1:9`; bỏ proxy → gọi Graph OK. Tức proxy có tác dụng thật, không phải "cấu hình cho có".

**Nguyên tắc dùng proxy**
- **1 via = 1 IP tĩnh**, cùng quốc gia với nơi via thường hoạt động. Không xoay IP liên tục, không để 2 via chung 1 IP.
- Tránh proxy free/datacenter rẻ (dải IP đã bị đánh dấu); ưu tiên residential/mobile.
- Đổi IP đột ngột (khác châu lục) dễ bị coi là bất thường hơn là giữ 1 IP ổn định.

**Giới hạn phải biết (đừng tin proxy là khiên tuyệt đối)**
- Token/page token **mang `app_id`** → Facebook vẫn thấy các via cùng dùng 1 app, bất kể IP. Proxy chỉ giảm tương quan IP, không xoá tương quan app.
- Gọi API **không phải đăng nhập**, nên rủi ro checkpoint thấp hơn hẳn so với automation trình duyệt; nhưng nội dung xấu/bắn dồn vẫn bị xử lý ở tầng page/app.
- Env proxy áp cho **cả tiến trình**: job chạy dưới via nào thì lời gọi CMS/ảnh trong cùng job cũng đi qua proxy đó. Muốn tách thì chạy job riêng.
