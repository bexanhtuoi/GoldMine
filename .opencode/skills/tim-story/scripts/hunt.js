const { call, evalOn, listPages, sleep, dataDir } = require('../../../../scripts/bridge');
const S = require('../../../../scripts/sheet');
const T = require('../../../../scripts/text');
const fs = require('fs');
const path = require('path');

const DATA = dataDir('tim-story');

const DEFAULTS = {
  cycles: Number(process.env.CYCLES || 20),
  perCycle: Number(process.env.PER_CYCLE || 5),
  minLikes: Number(process.env.MIN_LIKES || 8000),
  minComments: Number(process.env.MIN_CMT || 100),
  maxDays: Number(process.env.MAX_DAYS || 7),
  minCap: Number(process.env.MIN_CAP || 3000),
  minWords: Number(process.env.MIN_WORDS || 450),
  seeds: (process.env.SEEDS || [
    'https://www.facebook.com/reel/1481823577469622',
    'https://www.facebook.com/reel/1667175688239706',
    'https://www.facebook.com/reel/1128933029844570',
    'https://www.facebook.com/reel/1132489623096702',
    'https://www.facebook.com/reel/2683382642082081',
  ].join(',')).split(','),
};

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
const activeVideo = () => {
  const vh = window.innerHeight;
  const list = [...document.querySelectorAll('video')]
    .map((v) => ({ v, r: v.getBoundingClientRect() }))
    .filter((o) => o.r.width > 200 && o.r.height > 200)
    .map((o) => ({ v: o.v, r: o.r, overlap: Math.max(0, Math.min(o.r.bottom, vh) - Math.max(o.r.top, 0)) }))
    .sort((a, b) => b.overlap - a.overlap);
  return list[0] || null;
};
const cmtBtnOf = () => {
  const av = activeVideo();
  if (!av) return null;
  const list = [...document.querySelectorAll('[role="button"]')]
    .filter((b) => (b.getAttribute('aria-label') || '').indexOf('Bình luận,') === 0)
    .map((b) => ({ b, r: b.getBoundingClientRect() }))
    .filter((o) => o.r.top > av.r.top - 30 && o.r.bottom < av.r.bottom + 30)
    .sort((a, b) => Math.abs(a.r.top - av.r.top - 730) - Math.abs(b.r.top - av.r.top - 730));
  return list.length ? list[0].b : null;
};
const cmtOpen = () => [...document.querySelectorAll('[contenteditable="true"]')]
  .some((e) => (e.getAttribute('aria-label') || '').indexOf('Bình luận') >= 0 && e.getBoundingClientRect().width > 50);
`;

const FN_CARD = `async () => {
  ${HELPERS}
  const av = activeVideo();
  if (av) av.v.muted = true;

  const likeEl = [...document.querySelectorAll('[aria-label]')].find((e) => {
    const label = e.getAttribute('aria-label') || '';
    const r = e.getBoundingClientRect();
    return label.indexOf('Thích,') === 0 && av && r.top > av.r.top - 30 && r.bottom < av.r.bottom + 30 && r.left > av.r.right - 200;
  });
  const cmtb = cmtBtnOf();
  const likeLabel = likeEl ? (likeEl.getAttribute('aria-label') || '') : '';
  const cmtLabel = cmtb ? (cmtb.getAttribute('aria-label') || '') : '';

  return JSON.stringify({
    id: (location.href.match(/reel\\/(\\d+)/) || [])[1] || '',
    dur: av ? Math.round((av.v.duration || 0) * 10) / 10 : 0,
    videoTop: av ? Math.round(av.r.top) : null,
    likes: num((likeLabel.match(/Thích,\\s*(.+?)\\s*cảm xúc/i) || [])[1] || ''),
    comments: num((cmtLabel.match(/Bình luận,\\s*(.+?)\\s*bình luận/i) || [])[1] || ''),
    cmtOpen: cmtOpen(),
    authorHref: '',
    author: '',
  });
}`;

const FN_CAPTION = `async () => {
  ${HELPERS}
  const av = activeVideo();
  if (!av) return JSON.stringify({ caption: '' });

  const more = [...document.querySelectorAll('span, div, [role="button"]')]
    .filter((e) => {
      const t = (e.innerText || e.textContent || '').trim();
      if (t !== 'Xem thêm' && t !== 'See more') return false;
      const r = e.getBoundingClientRect();
      return r.top > av.r.top - 10 && r.top < av.r.bottom && r.left > av.r.left - 30 && r.left < av.r.right + 30;
    })
    .sort((a, b) => a.getBoundingClientRect().width - b.getBoundingClientRect().width)[0];

  if (more) { more.click(); await new Promise((r) => setTimeout(r, 1800)); }

  const fullTxt = (el) => {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('style, script').forEach((n) => n.remove());
    return (clone.textContent || '').replace(/\\s+/g, ' ').trim();
  };

  const inside = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 100 && r.left >= av.r.left - 40 && r.right <= av.r.right + 260 && r.top >= av.r.top - 20 && r.bottom <= av.r.bottom + 40;
  };

  let best = '';
  for (const el of document.querySelectorAll('div[dir="auto"], span[dir="auto"], div')) {
    if (!inside(el)) continue;
    const t = fullTxt(el);
    if (t.length > best.length && t.length < 30000) best = t;
  }

  if (!best) {
    const body = fullTxt(document.body);
    const i = body.indexOf('Âm thanh gốc');
    best = i >= 0 ? body.slice(i + 12) : body;
  }

  const mark = best.lastIndexOf('Âm thanh gốc');
  if (mark >= 0) best = best.slice(mark + 12);
  best = best.replace(/^(Xem thêm|See more)\\s*/i, '');
  best = best.replace(/\\s*(Xem thêm|Ẩn bớt|See more|See less)\\s*$/i, '').trim();

  return JSON.stringify({ caption: best });
}`;

const FN_COMMENTS = `async () => {
  ${HELPERS}
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!cmtOpen()) {
    const btn = cmtBtnOf();
    if (btn) { btn.click(); await sleep(4200); }
  }

  const urlRe = /https?:\\/\\/[^\\s)"'<>…]+/g;
  const blocks = [];
  const seen = new Set();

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

  return JSON.stringify({ blocks: blocks.slice(0, 6) });
}`;

const FN_CLOSE_CMT = `async () => {
  ${HELPERS}
  const was = cmtOpen();
  if (!was) return JSON.stringify({ closed: true, was: false });
  const btn = cmtBtnOf();
  if (btn) btn.click();
  await new Promise((r) => setTimeout(r, 1200));
  if (cmtOpen()) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, which: 27, bubbles: true }));
    await new Promise((r) => setTimeout(r, 900));
  }
  return JSON.stringify({ closed: !cmtOpen(), was: true });
}`;

const FN_NEXT = `async () => {
  const btn = [...document.querySelectorAll('[role="button"]')].find((b) => (b.getAttribute('aria-label') || '') === 'Thẻ tiếp theo');
  if (!btn) return JSON.stringify({ error: 'NO_NEXT' });
  btn.click();
  return JSON.stringify({ ok: true });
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

async function fbTab() {
  if (process.env.FB_TAB) return Number(process.env.FB_TAB);

  try {
    const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'tabs.json'), 'utf8'));
    if (saved.workTab) return Number(saved.workTab);
  } catch (e) {
    // chua co tabs.json
  }

  const text = await listPages();
  for (const line of String(text).split('\n')) {
    const m = line.match(/^(\d+):\s*(.*)$/);
    if (m && m[2].indexOf('www.facebook.com') >= 0 && m[2].indexOf('business') < 0) return Number(m[1]);
  }
  throw new Error('Khong thay tab www.facebook.com');
}

async function readCard(tab, prev) {
  for (let k = 0; k < 16; k++) {
    await sleep(800);
    const d = await evalOn(tab, FN_CARD);
    if (!d.id) continue;
    if (prev && d.id === prev.id) continue;

    await sleep(1500);
    const d2 = await evalOn(tab, FN_CARD);
    if (d2.id !== d.id) continue;
    if (d2.likes === d.likes && d2.comments === d.comments && d2.videoTop === d.videoTop) return d2;
  }
  return null;
}

async function runBatch(opts) {
  const o = Object.assign({}, DEFAULTS, opts || {});
  const log = o.onLog || ((s) => console.log(s));
  const existing = new Set(o.existingIds || []);

  const tab = await fbTab();
  const index = await S.storyIndex();
  log('nap ' + index.captions.length + ' caption co san; da co ' + existing.size + ' reel');

  const found = [];
  const seen = new Set();
  let cards = 0;

  for (let c = 0; c < o.cycles; c++) {
    if (found.length >= (o.maxNew || 99)) break;

    const seed = o.seeds[c % o.seeds.length];

    await evalOn(tab, FN_CLOSE_CMT).catch(() => null);
    await call('navigate_page', { url: seed, pageId: tab });
    await sleep(7000);

    log('--- vong ' + (c + 1) + '/' + o.cycles + ' (seed ' + seed.split('/').pop() + ') ---');

    let prev = null;

    for (let i = 0; i < o.perCycle; i++) {
      if (found.length >= (o.maxNew || 99)) break;

      const d = await readCard(tab, prev);

      if (!d) { log('      khong doc duoc the -> nghi vong'); break; }

      prev = d;
      cards++;

      if (seen.has(d.id) || existing.has(d.id)) {
        await evalOn(tab, FN_CLOSE_CMT).catch(() => null);
        await evalOn(tab, FN_NEXT);
        await sleep(1100);
        continue;
      }

      seen.add(d.id);

      const baseOk = d.dur >= 15 && d.dur <= 30 && d.likes >= o.minLikes && d.comments >= o.minComments;
      log('     ' + d.id + ' | ' + d.dur + 's | ' + d.likes + ' | ' + d.comments + (baseOk ? '  -> dat so bo' : ''));

      if (!baseOk) {
        await evalOn(tab, FN_CLOSE_CMT).catch(() => null);
        await evalOn(tab, FN_NEXT);
        await sleep(1100);
        continue;
      }

      const capRes = await evalOn(tab, FN_CAPTION).catch(() => ({ caption: '' }));
      const cap = T.cleanCaption(capRes.caption);
      const dup = cap.length > 200 ? S.findDuplicate(cap, index) : null;

      if (dup && dup.duplicate) {
        log('        -> TRUNG STT ' + dup.matchedStt);
        await evalOn(tab, FN_CLOSE_CMT).catch(() => null);
        await evalOn(tab, FN_NEXT);
        await sleep(1100);
        continue;
      }

      const en = T.isEnglishStory(cap);
      const words = T.countWords(cap);

      if (cap.length < o.minCap || !en.ok || words < o.minWords) {
        log('        -> loai noi dung (cap ' + cap.length + ' / ' + words + ' tu, ' + (en.ok ? 'english' : en.reason) + ')');
        await evalOn(tab, FN_CLOSE_CMT).catch(() => null);
        await evalOn(tab, FN_NEXT);
        await sleep(1100);
        continue;
      }

      log('        -> dat noi dung, mo binh luan tim comment tac gia');
      const cm = await evalOn(tab, FN_COMMENTS).catch(() => ({ blocks: [] }));
      const closed = await evalOn(tab, FN_CLOSE_CMT).catch(() => ({ closed: false }));

      const linkBlock = (cm.blocks || []).find((b) => /Tác giả|Author/i.test(b.boxText) && b.url) || (cm.blocks || []).find((b) => b.url) || null;
      const days = linkBlock ? daysFrom(linkBlock.boxText) : null;

      if (linkBlock && days !== null && days <= o.maxDays) {
        const rec = {
          id: d.id, dur: d.dur, likes: d.likes, comments: d.comments,
          captionLen: cap.length, caption: cap,
          authorComment: { url: linkBlock.url, days },
          foundAt: new Date().toISOString(),
        };

        found.push(rec);

        try {
          fs.appendFileSync(path.join(DATA, 'run-picks.jsonl'), JSON.stringify(rec) + '\n', 'utf8');
          mergePicks(path.join(DATA, 'picks-all.json'), [rec]);
        } catch (e) {
          log('        !! khong ghi duoc run-picks.jsonl: ' + e.message.slice(0, 60));
        }

        log('        *** NHAN (comment ' + days + ' ngay, caption ' + cap.length + ' ky tu, ' + (closed.closed ? 'panel dong' : 'panel chua dong') + ')');
      } else {
        log('        -> loai: ' + (linkBlock ? 'comment ' + days + ' ngay (>' + o.maxDays + ')' : 'khong co comment link'));
      }

      await evalOn(tab, FN_NEXT);
      await sleep(1100);
    }
  }

  log('xong batch: them ' + found.length + ' reel / ' + cards + ' the');

  return { found, cards };
}

function mergePicks(file, newPicks) {
  let all = [];

  try {
    all = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    all = [];
  }

  const ids = new Set(all.map((p) => p.id));

  for (const p of newPicks) {
    if (!ids.has(p.id)) { all.push(p); ids.add(p.id); }
  }

  all.sort((a, b) => b.captionLen - a.captionLen);
  fs.writeFileSync(file, JSON.stringify(all, null, 1), 'utf8');

  return all;
}

module.exports = { runBatch, mergePicks, DATA, DEFAULTS, path };
