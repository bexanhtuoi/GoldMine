const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { evalOn, listPages, findTab, sleep } = require('../../../../scripts/bridge');

const SK = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'sendkeys.ps1');
const ACT = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'activate-tab.ps1');

function clip(t) {
  const tmp = path.join(process.env.TEMP || '.', 'mmo-clip.txt');
  fs.writeFileSync(tmp, t, 'utf8');
  execFileSync('powershell', ['-NoProfile', '-Command', `Get-Content -Raw -Encoding UTF8 '${tmp}' | Set-Clipboard`], { stdio: 'ignore' });
}

function keys(k) {
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SK, '-Keys', k], { stdio: 'ignore' });
}

async function selectRange(tab, a1) {
  clip(a1);
  await evalOn(tab, `async () => { const b = document.querySelector('#t-name-box'); b.focus(); b.select(); return JSON.stringify({ ok: true }); }`);
  await sleep(280);
  keys('^v');
  await sleep(320);
  keys('{ENTER}');
  await sleep(1000);
}

async function readRows(tab, from, to) {
  return evalOn(tab, `async () => {
    const r = await fetch('https://docs.google.com/spreadsheets/d/1YH93xasyldpXK_ZDTUkPxkrkC2ah71pQPvyFh2myrMc/gviz/tq?tqx=out:json&sheet=FULL', { credentials: 'include' });
    const x = await r.text();
    const j = JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1));
    const out = [];
    for (let i = ${from - 1}; i <= ${to - 1}; i++) {
      const c = (j.table.rows[i] || { c: [] }).c || [];
      out.push({ row: i + 1, blen: String((c[1] || {}).v || '').length, l: String((c[11] || {}).v || '').slice(-12) });
    }
    return JSON.stringify(out);
  }`);
}

(async () => {
  const pages = await listPages();
  const tab = findTab(pages, 'docs.google.com/spreadsheets');

  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ACT, 'StoryifyHoang'], { stdio: 'ignore' });
  await sleep(1200);

  console.log('truoc khi xoa:');
  (await readRows(tab, 121, 145)).forEach((r) => console.log('  ' + r.row + ' B=' + r.blen + ' L=' + r.l));

  console.log('xoa B121:B132 (ban sao thieu link)...');
  await selectRange(tab, 'B122:B133');
  keys('{DEL}');
  await sleep(1500);

  console.log('sau khi xoa:');
  (await readRows(tab, 119, 146)).forEach((r) => console.log('  ' + r.row + ' B=' + r.blen + ' L=' + r.l));
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
