const fs = require('fs');
const path = require('path');
const { dataDir, arg } = require('../../../../scripts/bridge');
const S = require('../../../../scripts/sheet');
const T = require('../../../../scripts/text');

const DATA = dataDir('tim-story');

const MIN_CAP = Number(process.env.MIN_CAP || 3000);
const MIN_WORDS = Number(process.env.MIN_WORDS || 450);
const MAX_DAYS = Number(process.env.MAX_DAYS || 7);

function analyse(p) {
  const cap = T.cleanCaption(p.caption);
  const en = T.isEnglishStory(cap);

  return {
    len: cap.length,
    words: T.countWords(cap),
    english: en.ok,
    englishReason: en.reason,
    endsClean: /[.!?"”’)]\s*$/.test(cap),
    head: cap.slice(0, 220),
    tail: cap.slice(-220),
    cleaned: cap,
  };
}

function judge(p, a, dup) {
  const problems = [];
  const notes = [];

  if (p.dur < 15 || p.dur > 30) problems.push('thoi luong ' + p.dur + 's ngoai 15-30');
  if (p.likes < 8000) problems.push('like ' + p.likes + ' < 8000');
  if (p.comments < 100) problems.push('comment ' + p.comments + ' < 100');
  if (a.len < MIN_CAP) problems.push('caption ' + a.len + ' < ' + MIN_CAP);
  if (a.words < MIN_WORDS) problems.push('caption ' + a.words + ' tu < ' + MIN_WORDS);
  if (!a.english) problems.push('khong phai truyen Anh (' + a.englishReason + ')');
  if (dup && dup.duplicate) problems.push('TRUNG sheet STT ' + dup.matchedStt);
  if (!p.authorComment) problems.push('khong co comment link cua tac gia');
  else if (p.authorComment.days === null) problems.push('khong doc duoc ngay comment');
  else if (p.authorComment.days > MAX_DAYS) problems.push('comment ' + p.authorComment.days + ' ngay > ' + MAX_DAYS);

  if (!a.endsClean) notes.push('duoi bi nguon cat giua cau');

  return { problems, notes, verdict: problems.length ? 'CAN_XEM_LAI' : 'DAT' };
}

(async () => {
  const file = String(arg('file', path.join(DATA, 'picks-all.json')));

  if (!fs.existsSync(file)) {
    console.error('Khong co ' + file + ' — chay hunt.js / run.js truoc.');
    process.exit(1);
  }

  const picks = JSON.parse(fs.readFileSync(file, 'utf8'));
  const index = await S.storyIndex();

  console.log('=== DUYET ' + picks.length + ' REEL (' + file + ') ===\n');

  const rows = [];

  for (const p of picks) {
    const a = analyse(p);
    const dup = S.findDuplicate(p.caption, index);
    const j = judge(p, a, dup);

    rows.push({
      id: p.id, verdict: j.verdict, problems: j.problems, notes: j.notes,
      dur: p.dur, likes: p.likes, comments: p.comments,
      captionLen: a.len, words: a.words,
      days: p.authorComment ? p.authorComment.days : null,
      head: a.head,
    });

    console.log('--- ' + p.id + '  ==> ' + j.verdict);
    console.log('    ' + p.dur + 's | ' + p.likes + ' like | ' + p.comments + ' cmt | caption ' + a.len + ' ky tu / ' + a.words + ' tu');
    console.log('    comment tac gia: ' + (p.authorComment ? p.authorComment.days + ' ngay truoc' : '(khong)'));
    console.log('    trung sheet: ' + (dup && dup.duplicate ? 'CO (STT ' + dup.matchedStt + ')' : 'khong'));
    if (j.problems.length) console.log('    VAN DE: ' + j.problems.join(' | '));
    if (j.notes.length) console.log('    ghi chu: ' + j.notes.join(' | '));
    console.log('    dau: ' + a.head.replace(/\s+/g, ' ').slice(0, 140));
    console.log('');
  }

  const ok = rows.filter((r) => r.verdict === 'DAT').length;
  console.log('=== TONG: ' + ok + '/' + rows.length + ' dat ===');

  fs.writeFileSync(path.join(DATA, 'review.json'), JSON.stringify(rows, null, 1), 'utf8');

  const dat = picks.filter((p, i) => rows[i].verdict === 'DAT');
  fs.writeFileSync(path.join(DATA, 'picks-dat.json'), JSON.stringify(dat, null, 1), 'utf8');
})().catch((e) => {
  console.error('LOI: ' + e.message);
  process.exit(1);
});
