const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { evalOn, listPages, findTab, sleep } = require('../../../../scripts/bridge');

const SK = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'sendkeys.ps1');

function clip(t) {
  const f = path.join(process.env.TEMP || '.', 'mmo-clip.txt');
  fs.writeFileSync(f, t, 'utf8');
  execFileSync('powershell', ['-NoProfile', '-Command', `Get-Content -Raw -Encoding UTF8 '${f}' | Set-Clipboard`], { stdio: 'ignore' });
}

function keys(k) {
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SK, '-Keys', k], { stdio: 'ignore' });
}

async function formulaOf(tab, cell) {
  clip(cell);
  await evalOn(tab, `async () => { const b = document.querySelector('#t-name-box'); b.focus(); b.select(); return JSON.stringify({ ok: 1 }); }`);
  await sleep(250);
  keys('^v');
  await sleep(300);
  keys('{ENTER}');
  await sleep(800);

  return evalOn(tab, `async () => {
    const bar = document.querySelector('#t-formula-bar-input');
    return JSON.stringify({ bar: (bar ? (bar.innerText || bar.textContent || '') : '').trim().slice(0, 30) });
  }`);
}

(async () => {
  const t = await listPages();
  const tab = findTab(t, 'docs.google.com/spreadsheets');

  for (const cell of ['M120', 'M121', 'M127', 'M135', 'M136']) {
    console.log(cell + ' -> ' + JSON.stringify(await formulaOf(tab, cell)));
  }
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
