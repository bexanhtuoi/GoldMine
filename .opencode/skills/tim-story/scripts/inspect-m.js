const { evalOn, listPages, findTab } = require('../../../../scripts/bridge');

const FN = `async () => {
  const r = await fetch('https://docs.google.com/spreadsheets/d/1kzmjMfG8X4hHpPOyRUAJbzt1xzdq3mKYyYsmI8Ikg-U/gviz/tq?tqx=out:json&sheet=Story', { credentials: 'include' });
  const x = await r.text();
  const j = JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1));
  const pick = (i) => {
    const c = (j.table.rows[i] || { c: [] }).c || [];
    return { row: i + 1, b: String((c[1] || {}).v || '').slice(0, 30), h: String((c[7] || {}).v || '').slice(0, 25), m: String((c[12] || {}).v || '') };
  };
  return JSON.stringify([1, 2, 3, 5, 10, 50, 100, 118, 119, 300, 400, 600].map((n) => pick(n - 1)));
}`;

(async () => {
  const t = await listPages();
  const tab = findTab(t, 'docs.google.com/spreadsheets');
  const rows = await evalOn(tab, FN);
  rows.forEach((r) => console.log('row ' + r.row + ' | M="' + r.m + '" | H=' + r.h + ' | B=' + r.b));
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
