const fs = require('fs');
const path = require('path');
const { dataDir, arg, flag, sleep } = require('../../../../scripts/bridge');
const S = require('../../../../scripts/sheet');
const BG = require('../../../../scripts/sheet-bg');

const DATA = dataDir('tim-story');
const LIMIT = Number(arg('limit', 999));
const DRY = flag('dry');

const SHEET = 'FULL';
const COLS = { B: 1, L: 11, M: 12 };

async function pasteColumn(tab, col, startRow, values) {
  const n = values.length;

  for (let i = 0; i < n; i += 25) {
    const part = values.slice(i, i + 25);
    const from = startRow + i;
    const to = from + part.length - 1;

    await BG.pasteAt(tab, col + (from + 1) + ':' + col + (to + 1), part.join('\n'));
    await sleep(700);
    console.log('  ' + col + from + ':' + col + to + ' (' + part.length + ')');
  }
}

(async () => {
  const picks = JSON.parse(fs.readFileSync(path.join(DATA, 'picks-all.json'), 'utf8'));
  const review = JSON.parse(fs.readFileSync(path.join(DATA, 'review.json'), 'utf8'));
  const verdict = new Map(review.map((r) => [r.id, r.verdict]));

  const rows = await S.readTab(SHEET, true);
  const seen = new Set();
  let start = -1;

  for (let i = 1; i < rows.length; i++) {
    const v = String(rows[i][1] || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (v.length > 60) seen.add(v.slice(0, 70));
    if (start < 0 && !v) start = i + 1;
  }

  if (start < 0) start = rows.length + 1;

  const norm = (p) => String(p.caption).replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 70);

  const toWrite = picks
    .filter((p) => verdict.get(p.id) === 'DAT')
    .filter((p) => !seen.has(norm(p)))
    .slice(0, LIMIT);

  console.log('reel moi can ghi: ' + toWrite.length + ' | bat dau dong ' + start);

  if (!toWrite.length) return;

  if (DRY) {
    toWrite.forEach((p, i) => console.log('  ' + (start + i) + ' | ' + p.id + ' | cap ' + p.captionLen));
    return;
  }

  const tab = await BG.sheetTab();
  const n = toWrite.length;

  console.log('1) caption -> cot B');
  await pasteColumn(tab, 'B', start, toWrite.map((p) => String(p.caption).replace(/\s+/g, ' ').trim()));

  console.log('2) link -> cot L');
  await pasteColumn(tab, 'L', start, toWrite.map((p) => 'https://www.facebook.com/reel/' + p.id));

  console.log('3) co duyet -> cot M');
  await pasteColumn(tab, 'M', start, toWrite.map(() => 'FALSE'));

  await sleep(1200);

  console.log('4) kiem chung');
  const check = await BG.readRows(tab, SHEET, start, start + n - 1, { B: 1, L: 11 });
  let ok = 0;
  const bad = [];

  check.forEach((r, i) => {
    const good = String(r.B || '').length > 1000 && String(r.L || '').indexOf(toWrite[i].id) >= 0;
    if (good) ok++;
    else bad.push(r.row + '(B=' + String(r.B || '').length + ')');
  });

  console.log('=== ' + ok + '/' + n + ' dong day du ===');
  if (bad.length) console.log('dong loi: ' + bad.join(', '));

  fs.writeFileSync(path.join(DATA, 'written.json'), JSON.stringify({ at: new Date().toISOString(), start, count: n, ok, ids: toWrite.map((p) => p.id) }, null, 1), 'utf8');
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
