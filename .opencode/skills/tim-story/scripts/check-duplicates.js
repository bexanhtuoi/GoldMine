const fs = require('fs');
const path = require('path');
const { evalOn, listPages, findTab, dataDir } = require('../../../../scripts/bridge');

const DATA = dataDir('tim-story');

const FN = `async () => {
  const r = await fetch('https://docs.google.com/spreadsheets/d/1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U/gviz/tq?tqx=out:json&sheet=Story', { credentials: 'include' });
  const x = await r.text();
  const j = JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1));
  const out = [];
  for (let i = 120; i <= 165; i++) {
    const c = (j.table.rows[i] || { c: [] }).c || [];
    out.push({ row: i + 1, head: String((c[1] || {}).v || '').slice(0, 45) });
  }
  return JSON.stringify(out);
}`;

(async () => {
  const t = await listPages();
  const tab = findTab(t, 'docs.google.com/spreadsheets');
  const rows = await evalOn(tab, FN);

  const map = new Map();

  for (const r of rows) {
    const key = r.head.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r.row);
  }

  console.log('--- cac caption bi lap dong ---');
  let dup = 0;

  for (const [k, list] of map) {
    if (list.length > 1) { dup++; console.log('  dong ' + list.join(', ') + ' | ' + k.slice(0, 40)); }
  }

  console.log('so caption bi lap: ' + dup + ' | tong dong co du lieu: ' + [...map.values()].reduce((a, b) => a + b.length, 0));
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
