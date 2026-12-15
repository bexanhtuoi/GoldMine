const { evalOn, listPages, findTab } = require('../../../../scripts/bridge');

const FN = `async () => {
  const r = await fetch('https://docs.google.com/spreadsheets/d/1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U/gviz/tq?tqx=out:json&sheet=Story', { credentials: 'include' });
  const x = await r.text();
  const j = JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1));
  const out = [];
  for (let i = 118; i <= 146; i++) {
    const c = (j.table.rows[i] || { c: [] }).c || [];
    const b = String((c[1] || {}).v || '');
    const l = String((c[11] || {}).v || '');
    const m = String((c[12] || {}).v || '');
    out.push({ row: i + 1, blen: b.length, bhead: b.slice(0, 40), l: l.slice(-14), m });
  }
  return JSON.stringify(out);
}`;

(async () => {
  const t = await listPages();
  const tab = findTab(t, 'docs.google.com/spreadsheets');
  const rows = await evalOn(tab, FN);

  for (const r of rows) {
    console.log('row ' + r.row + ' | B=' + String(r.blen).padEnd(6) + ' | L=' + (r.l || '-').padEnd(14) + ' | M=' + (r.m || '-') + ' | ' + r.bhead);
  }
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
