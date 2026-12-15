# appscript — mã nguồn chạy trên Google Apps Script

Thư mục này là **toàn bộ code** của tool. Hướng dẫn cài đặt đầy đủ ở [`../README.md`](../README.md) — file này chỉ nói phần riêng của thư mục.

## Có gì trong đây

```
appscript/
├── .clasp.json.example   # mẫu: copy thành .clasp.json rồi điền scriptId của bạn
├── .gitignore            # không commit .clasp.json / .clasprc.json
└── src/                  # mọi file .gs và .html (clasp đẩy nguyên thư mục này lên)
    ├── appsscript.json   # manifest — phải nằm trong src/
    ├── Config.gs ...     # xem bảng tầng trong ../README.md mục 9 (v3: bỏ Graph API — xem .opencode/AGENTS.md)
    └── *.html            # TriggerManager.html + DashboardPage/DashboardCss/DashboardJs.html
```

> **v3 (15/12/2026)**: code chỉ còn luồng **STORY** (ảnh bìa + truyện CMS + ghi `Story.LINK`) và web app Dashboard đọc 5 tab dữ liệu. Đo view / comment link do agent làm bằng UI (skills trong `.opencode/skills/`).

## Đẩy code lên (mỗi lần sửa)

```bash
cd appscript
clasp push -f
```

- `-f` = ghi đè, bỏ qua hỏi xác nhận (dùng khi chạy tự động / đẩy nhiều file).
- Kết quả đúng: `Pushed 29 files`.
- File local bị xoá thì file trên Apps Script cũng bị xoá theo.

## Kéo code về (khi người khác sửa trên web)

```bash
cd appscript
clasp pull -f
```

> Chỉ dùng khi thật sự cần. Quy ước của nhóm: **sửa ở máy, đẩy lên** — không sửa trực tiếp trên Apps Script Editor, vì lần `push` sau sẽ ghi đè.

## Thứ tự đẩy file

`.clasp.json` có `filePushOrder` để đẩy theo đúng thứ tự tầng (Config → tầng dữ liệu → job → menu). Thêm file mới thì thêm vào danh sách này, nếu không `clasp push` sẽ báo lỗi thứ tự.

## Đổi tên file

- Đổi tên file `.gs`/`.html` được, nhưng **không đổi tên hàm** đang được trigger trỏ tới (trigger lưu tên hàm).
- Đổi tên file `.html` thì phải sửa `createHtmlOutputFromFile('TênMới')` trong `Menu*.gs`.

## Lỗi hay gặp

| Lỗi | Cách xử lý |
|---|---|
| `Project contents must include a manifest file named appsscript` | `appsscript.json` phải nằm **trong `src/`** |
| `Script ID ... not found` / `NOT_FOUND` | `.clasp.json` sai `scriptId`, hoặc chưa bật **Apps Script API** trong [cài đặt tài khoản](https://script.google.com/home/usersettings) |
| `clasp login` xong vẫn lỗi quyền | Đăng nhập sai tài khoản Google đang sở hữu Sheet → `clasp logout` rồi `clasp login` lại |
| Push xong Sheet không có menu `Job` | Tải lại Sheet (F5); nếu vẫn không có, mở Apps Script Editor bấm **Chạy** hàm `onOpen` một lần để cấp quyền |
