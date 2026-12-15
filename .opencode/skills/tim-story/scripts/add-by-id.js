const fs = require('fs');
const path = require('path');
const { call, evalOn, sleep, dataDir, arg } = require('../../../../scripts/bridge');
const S = require('../../../../scripts/sheet');
const T = require('../../../../scripts/text');
const { mergePicks } = require('./hunt');

const DATA = dataDir('tim-story');
const PICKS = path.join(DATA, 'picks-all.json');

const HELPERS = `
const txt = (el) => (el && el.innerText ? el.innerText.replace(/\\s+/g, ' ').trim() : '');
const num = (s) => {
  const str = String(s || '').replace(/\\s/g, '');
  const m = str.match(/^([\\d.,]+)(triệu|nghìn|ngàn|tr|K|M|N)?/i);
  if (!m) return 0;
  const v = Number(m[1].replace(/\\./g, '').replace(',', '.')) || 0;
  const u = (m[2] || '').toLowerCase();
  if (u === 'k' || u === 'n' || u === 'nghìn' || u === 'ngàn') return Math.round(v * 1000);
  if (u === 'm' || u === 'tr' || u === 'triệu') return Math.round(v * 1000000);
  return Math.round(v);
};
`;

const FN_READ = `async () => {
  ${HELPERS}
  const more = [...document.querySelectorAll('span, div, [role="button"]')]
    .find((e) => /^(Xem thêm|See more)$/.test((e.innerText || e.textContent || '').trim()));
  if (more) { more.click(); await new Promise((r) => setTimeout(r, 1700)); }

  const full = (el) => {
    if (!el) return '';
    const c = el.cloneNode(true);
    c.querySelectorAll('style, script').forEach((n) => n.remove());
    return (c.textContent || '').replace(/\\s+/g, ' ').trim();
  };

  let cap = '';
  for (const el of document.querySelectorAll('div[dir="auto"], span[dir="auto"]')) {
    const t = full(el);
    if (t.length > cap.length) cap = t;
  }

  const mark = cap.lastIndexOf('Âm thanh gốc');
  if (mark >= 0) cap = cap.slice(mark + 12);

  const v = [...document.querySelectorAll('video')].filter((x) => x.getBoundingClientRect().width > 200)
    .sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];

  const likeEl = [...document.querySelectorAll('[aria-label]')].find((e) => /^Thích,/.test(e.getAttribute('aria-label') || ''));
  const cmtBtn = [...document.querySelectorAll('[role="button"]')].find((b) => /^Bình luận,/.test(b.getAttribute('aria-label') || ''));
  const likeLabel = likeEl ? (likeEl.getAttribute('aria-label') || '') : '';
  const cmtLabel = cmtBtn ? (cmtBtn.getAttribute('aria-label') || '') : '';

  const urlRe = /https?:\\/\\/[^\\s)"'<>…]+/g;
  const blocks = [];
  const seen = new Set();

  if (cmtBtn) {
    cmtBtn.click();
    await new Promise((r) => setTimeout(r, 4500));

    for (const el of document.querySelectorAll('div[dir="auto"], span[dir="auto"]')) {
      const t = txt(el);
      if (!t || t.length < 12 || t.length > 400) continue;
      if (!urlRe.test(t)) { urlRe.lastIndex = 0; continue; }
      urlRe.lastIndex = 0;

      let box = el;
      for (let i = 0; i < 8 && box.parentElement; i++) {
        box = box.parentElement;
        const bt = txt(box);
        if (bt.length > 4000) break;
        if (/\\d{1,2}\\s*Tháng\\s*\\d{1,2}|\\d+\\s*(phút|giờ|ngày|tuần)\\b|Vừa xong|Hôm qua/.test(bt) && bt.length < 900) break;
      }

      const boxText = txt(box);
      if (seen.has(boxText)) continue;
      seen.add(boxText);
      blocks.push({ url: (t.match(urlRe) || [])[0] || '', boxText: boxText.slice(0, 200) });
    }
  }

  return JSON.stringify({
    id: (location.href.match(/reel\\/(\\d+)/) || [])[1] || '',
    dur: v ? Math.round((v.duration || 0) * 10) / 10 : 0,
    likes: num((likeLabel.match(/Thích,\\s*(.+?)\\s*cảm xúc/i) || [])[1] || ''),
    comments: num((cmtLabel.match(/Bình luận,\\s*(.+?)\\s*bình luận/i) || [])[1] || ''),
    caption: cap,
    blocks: blocks.slice(0, 6),
  });
}`;

function daysFrom(boxText) {
  const m = String(boxText).match(/(\d{1,2})\s*Tháng\s*(\d{1,2}),?\s*(\d{4})/);
  if (m) {
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return Math.round((Date.now() - d.getTime()) / 86400000);
  }
  const rel = String(boxText).match(/(\d+)\s*(phút|giờ|ngày|tuần)/);
  if (rel) {
    const n = Number(rel[1]);
    if (rel[2] === 'phút' || rel[2] === 'giờ') return 0;
    if (rel[2] === 'ngày') return n;
    if (rel[2] === 'tuần') return n * 7;
  }
  if (/Vừa xong|Hôm nay/.test(boxText)) return 0;
  if (/Hôm qua/.test(boxText)) return 1;
  return null;
}

(async () => {
  const ids = String(arg('ids', '') || process.argv.slice(2).join(',')).split(',').map((s) => s.trim()).filter(Boolean);
  if (!ids.length) { console.error('Dung: node add-by-id.js --ids 123,456'); process.exit(1); }

  const tab = Number(process.env.FB_TAB || 12);
  const index = await S.storyIndex();
  const added = [];

  for (const id of ids) {
    await call('navigate_page', { url: 'https://www.facebook.com/reel/' + id, pageId: tab });
    await sleep(8000);

    const d = await evalOn(tab, FN_READ).catch((e) => ({ error: e.message.slice(0, 80) }));
    if (d.error) { console.log(id + ' | loi: ' + d.error); continue; }

    const cap = T.cleanCaption(d.caption);
    const dup = S.findDuplicate(cap, index);
    const linkBlock = (d.blocks || []).find((b) => /Tác giả|Author/i.test(b.boxText) && b.url) || (d.blocks || []).find((b) => b.url) || null;
    const days = linkBlock ? daysFrom(linkBlock.boxText) : null;

    const okCap = cap.length >= 3000 && T.countWords(cap) >= 450 && T.isEnglishStory(cap).ok;
    const okLink = !!linkBlock && days !== null && days <= 7;

    console.log(id + ' | ' + d.dur + 's | ' + d.likes + ' like | ' + d.comments + ' cmt | cap ' + cap.length + ' | link ' + days + ' ngay | trung: ' + (dup && dup.duplicate ? 'CO' : 'khong') + ' -> ' + (okCap && okLink && !(dup && dup.duplicate) ? 'NHAN' : 'LOAI'));

    if (okCap && okLink && !(dup && dup.duplicate)) {
      added.push({
        id, dur: d.dur, likes: d.likes, comments: d.comments,
        captionLen: cap.length, caption: cap,
        authorComment: { url: linkBlock.url, days },
        foundAt: new Date().toISOString(),
        source: 'recapture',
      });
    }
  }

  const all = mergePicks(PICKS, added);
  console.log('them ' + added.length + ' reel -> tong ' + all.length);
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
