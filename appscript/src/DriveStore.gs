/**
 * Lớp Drive: thư mục gốc + thư mục con (tìm theo tên, không lưu ID).
 * Cấu trúc: <ROOT>/HOANGDOCS, image, video, report
 */

function rootFolder() {
  const id = String(getConfig().ROOT_FOLDER_ID || '').trim();
  if (!id) throw new Error('Thiếu ROOT_FOLDER_ID trong config.gs');
  return DriveApp.getFolderById(id);
}

function findChildFolder(parent, name) {
  const iterator = parent.getFoldersByName(name);
  return iterator.hasNext() ? iterator.next() : null;
}

function ensureChildFolder(parent, name) {
  const found = findChildFolder(parent, name);
  if (found) return { folder: found, created: false };
  return { folder: parent.createFolder(name), created: true };
}

/** Tạo đủ thư mục, trả về tên folder vừa tạo */
function ensureFolders() {
  const root = rootFolder();
  const created = [];

  [{ name: 'HOANGDOCS' }, { name: 'image' }, { name: 'video' }, { name: 'report' }].forEach(function (item) {
    const result = ensureChildFolder(root, item.name);
    if (result.created) created.push(item.name);
  });

  return created;
}

/** Lấy thư mục con theo tên (tự tạo nếu thiếu) */
function folderByName(name) {
  const result = ensureChildFolder(rootFolder(), name);
  return result.folder;
}

/** Lưu blob thành file, trùng tên thì thêm hậu tố thời gian */
function saveToFolder(folder, name, blob) {
  const existing = folder.getFilesByName(name);

  if (existing.hasNext()) {
    const stamp = Utilities.formatDate(new Date(), getConfig().TZ, 'yyyyMMdd-HHmmss');
    const dot = name.lastIndexOf('.');
    name = dot > 0 ? name.slice(0, dot) + '-' + stamp + name.slice(dot) : name + '-' + stamp;
  }

  return folder.createFile(blob).setName(name);
}

function moveFileTo(fileId, folder) {
  const file = DriveApp.getFileById(fileId);
  folder.addFile(file);
  DriveApp.getRootFolder().removeFile(file);
  return file;
}

function listFiles(folder) {
  const out = [];
  const iterator = folder.getFiles();

  while (iterator.hasNext()) {
    const file = iterator.next();
    out.push({ id: file.getId(), name: file.getName(), size: file.getSize(), updated: file.getLastUpdated() });
  }

  return out;
}
