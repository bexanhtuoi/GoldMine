/**
 * StoryService — chuẩn bị truyện cho 1 page: tìm Story theo STORY_ID, ghép nội dung
 * comment, tạo ảnh bìa + truyện CMS nếu chưa có link, rồi comment lên reel.
 */

function commentStoryOnReel(row, config) {
  const fbId = String(row.ref_id || '').trim();
  const page = pageById(row.page_id);

  if (!fbId) throw new Error('Thiếu REF_ID (reel id)');
  if (!page) throw new Error('Không có PAGE_ID ' + row.page_id);

  const story = storyByPage(page);
  if (!story) throw new Error('Không có dòng Story khớp STORY_ID của page ' + page.id);

  let storyLink = String(story.link || '').trim();

  // Chưa có link truyện -> tạo ảnh bìa trước (lưu Drive image/<ID>), rồi mới tính chuyện tạo truyện
  if (!storyLink) {
    const cover = ensureCoverImage(config, story.id, story.image_prompt);

    writeLog('CMS', story.id, 'ảnh bìa', 'OK', cover.name + (cover.reused ? ' (dùng lại)' : ' (tạo mới)'));

    if (!config.AUTO_CREATE_STORY) {
      throw new Error('Đã có ảnh bìa ' + cover.name + ' nhưng chưa bật tạo truyện CMS (AUTO_CREATE_STORY=false)');
    }

    const ready = ensureStoryReady(config, story);

    // Chỉ ghi đúng cột J (LINK) của dòng Story tương ứng
    updateCell('Story', story.__row, 'LINK', ready.url);

    storyLink = ready.url;

    notifyReport('📚 Đã tạo truyện cho page ' + page.id, [
      'Page: ' + (page.name || page.id),
      'Tiêu đề: ' + String(ready.title || '').slice(0, 90),
      ready.parts + ' phần · đã publish',
      'Ảnh bìa: ' + ready.cover.name + (ready.cover.reused ? ' (dùng lại)' : ' (tạo mới)'),
      ready.url
    ]);
  }

  if (!storyLink) throw new Error('Story chưa có LINK truyện (cột J) — cần tạo truyện trên CMS trước');

  const message = commentTextFor(story, storyLink);

  const token = pageToken(page, config);
  const summary = fbCommentSummary(config, fbId, token);

  if (summary.canComment === false) throw new Error('Page không được comment reel này');

  const created = fbCreateComment(config, fbId, token, message);

  if (!created || !created.id) throw new Error('Facebook không trả comment id');

  const back = fbGetComment(config, created.id, token);
  const readBack = String((back && back.message) || '').slice(0, 40);

  if (readBack !== message.slice(0, 40)) throw new Error('Đọc lại comment không khớp nội dung đã gửi');

  return { id: created.id, storyLink: storyLink, pageName: String(page.name || '') };
}

/** Truyện của 1 page: ưu tiên Page.STORY_ID, trống thì lấy Page.ID */
function storyByPage(page) {
  const storyId = String(page.story_id || '').trim() || String(page.id);

  return readObjects('Story').filter(function (row) {
    return String(row.id) === storyId;
  })[0] || null;
}

/**
 * Nội dung comment gắn link.
 * Ưu tiên cột K nếu đã có và chứa đúng link; nếu không (công thức chưa tính) thì ghép theo mẫu chuẩn.
 */
function commentTextFor(story, storyLink) {
  const fromSheet = String(story.comment || '').trim();

  if (fromSheet && fromSheet.indexOf(storyLink) >= 0) return fromSheet;

  return 'NEXT PART 2: 👇 https://l.facebook.com/l.php?u=' + storyLink +
    '  Part 3 and 4 is ready. If you\'re still following this story, leave a ❤️ or a short "YES" so I know you want the next part.';
}
