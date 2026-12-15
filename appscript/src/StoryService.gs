/**
 * StoryService — tra Story theo ID và ghép nội dung comment gắn link.
 * (Mọi thao tác Facebook bây giờ làm bằng UI — không có code Graph ở đây.)
 */

function storyById(storyId) {
  const wanted = String(storyId || '').trim();

  if (!wanted) return null;

  return readObjects('Story').filter(function (row) {
    return String(row.id).trim() === wanted;
  })[0] || null;
}

/** Truyện của 1 page: ưu tiên Page.STORY_ID, trống thì lấy Page.ID */
function storyByPage(page) {
  const storyId = String(page.story_id || '').trim() || String(page.id);

  return storyById(storyId);
}

/**
 * Nội dung comment gắn link.
 * Ưu tiên cột COMMENT (L) nếu đã có và chứa đúng link; nếu không (công thức chưa tính) thì ghép theo mẫu chuẩn.
 */
function commentTextFor(story, storyLink) {
  const fromSheet = String(story.comment || '').trim();

  if (fromSheet && fromSheet.indexOf(storyLink) >= 0) return fromSheet;

  return 'NEXT PART 2: 👇 https://l.facebook.com/l.php?u=' + storyLink +
    '  Part 3 and 4 is ready. If you\'re still following this story, leave a ❤️ or a short "YES" so I know you want the next part.';
}
