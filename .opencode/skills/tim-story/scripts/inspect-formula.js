const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { evalOn, listPages, findTab, sleep } = require('../../../../scripts/bridge');

const SK = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'sendkeys.ps1');
const ACT = path.join(__dirname, '..', '..', '..', '..', 'scripts', 'activate-tab.ps1');

function clip(text) {
  const tmp = path.join(process.env.TEMP || '.', 'mmo-clip.txt');
  fs.writeFileSync(tmp, text, 'utf8');
  execFileSync('powershell', ['-NoProfile', '-Command', `Get-Content -Raw -Encoding UTF8 '${tmp}' | Set-Clipboard`], { stdio: 'ignore' });
}

function keys(k) {
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SK, '-Keys', k], { stdio: 'ignore' });
}

async function inspect(tab, cell) {
  clip(cell);
  await evalOn(tab, `async () => { const b = document.querySelector('#t-name-box'); b.focus(); b.select(); return JSON.stringify({ ok: true }); }`);
  await sleep(250);
  keys('^v');
  await sleep(300);
  keys('{ENTER}');
  await sleep(900);

  return evalOn(tab, `async () => {
    const bar = document.querySelector('#t-formula-bar-input');
    const box = document.querySelector('#t-name-box');
    return JSON.stringify({ cell: box ? box.value : '', bar: bar ? (bar.innerText || bar.textContent || bar.value || '').slice(0, 120) : '' });
  }`);
}

(async () => {
  const pages = await listPages();
  const tab = findTab(pages, 'docs.google.com/spreadsheets');

  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ACT, 'StoryifyHoang'], { stdio: 'ignore' });
  await sleep(1000);

  for (const cell of ['M1', 'M2', 'M3', 'M120', 'M133', 'M145']) {
    console.log(cell + ' -> ' + JSON.stringify(await inspect(tab, cell)));
  }
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
