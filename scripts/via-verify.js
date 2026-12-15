const fs = require('fs');
const path = require('path');

const G = require('./gpm-cdp');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); if (i < 0) return d; const v = process.argv[i + 1]; return v && !v.startsWith('--') ? v : true; };

const PORT = Number(arg('port', 9334));
const ASSET = String(arg('asset', ''));
const STT = String(arg('stt', ''));
const WAIT_MIN = Number(arg('wait', 4));
const OUT = path.join(__dirname, '..', 'data', 'via');

(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  const conn = await G.connectNew(PORT, 'about:blank');

  const stop = async (code) => {
    try { conn.close(); } catch (e) {}
    if (conn.closeTab) await conn.closeTab().catch(() => {});
    await G.sleep(400);
    process.exit(code);
  };
  const started = Date.now();
  const now = new Date();
  const todayStr = now.getDate() + ' Tháng ' + (now.getMonth() + 1);
  let rows = [];
  let found = false;

  const thorough = process.argv.includes('--thorough');
  const maxRounds = thorough ? WAIT_MIN * 2 : 1;

  try {
    for (let round = 0; round < maxRounds; round++) {
      // ve about:blank truoc de SPA remount (07/12: doi asset truc tiep doc ra render cu)
      await conn.rpc('Page.navigate', { url: 'about:blank' }).catch(() => null);
      await G.sleep(700);
      await conn.rpc('Page.navigate', { url: 'https://business.facebook.com/latest/posts/published_posts/?asset_id=' + ASSET }).catch(() => null);
      await G.sleep(7000);

      for (let i = 0; i < 4; i++) {
        rows = await conn.evalJson(`(() => {
          const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
          return JSON.stringify([...document.querySelectorAll('[role="row"]')].map((r) => {
            const t = norm(r.innerText);
            if (!/\\d+:\\d{2}/.test(t)) return null;
            const m = t.match(/(\\d+:\\d{2})/);
            const date = (t.match(/(\\d{1,2}\\s*Tháng\\s*\\d{1,2}\\s*\\d{1,2}:\\d{2})/i) || [])[1] || '';
            return { dur: m[1], date, head: t.slice(0, 80) };
          }).filter(Boolean));
        })()`);

        if (rows.length) break;
        await G.sleep(2000);
      }

      // neu dau bang khong phai hom nay -> reload 1 lan (tranh doc cache cu, 09/12)
      if (rows.length && rows[0].date && rows[0].date.indexOf(todayStr) !== 0) {
        console.log('   (dau bang la ' + rows[0].date + ' -> reload lai cho fresh)');
        await conn.rpc('Page.reload', { ignoreCache: true }).catch(() => null);
        await G.sleep(6000);

        rows = await conn.evalJson(`(() => {
          const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
          return JSON.stringify([...document.querySelectorAll('[role="row"]')].map((r) => {
            const t = norm(r.innerText);
            if (!/\\d+:\\d{2}/.test(t)) return null;
            const m = t.match(/(\\d+:\\d{2})/);
            const date = (t.match(/(\\d{1,2}\\s*Tháng\\s*\\d{1,2}\\s*\\d{1,2}:\\d{2})/i) || [])[1] || '';
            return { dur: m[1], date, head: t.slice(0, 80) };
          }).filter(Boolean));
        })()`);
      }

      const mins = Math.round((Date.now() - started) / 60000);
      const top = rows.length ? rows[0].dur + ' | ' + rows[0].date : '(rong)';
      console.log('[' + mins + ' phut] ' + rows.length + ' bai | dau: ' + top);

      if (rows.length && rows[0].date.indexOf(todayStr) === 0) { found = true; break; }
      if (rows.length && rows[0].date && rows[0].date.indexOf(todayStr) !== 0) {
        console.log('   (dau bang la bai ngay ' + rows[0].date + ' - khong phai hom nay ' + todayStr + ')');
      }
      if (rows.length >= 8) break;

      await G.sleep(12000);
    }

    console.log('');
    rows.slice(0, 4).forEach((r, i) => console.log((i === 0 ? '> ' : '  ') + r.dur + ' | ' + r.date + ' | ' + r.head.slice(0, 60)));
    console.log(found ? '\n=> BAI MOI DA LEN (dau bang la bai hom nay)' : (thorough ? '\nCANH BAO: chua thay bai moi hom nay (' + todayStr + ') o dau bang' : '\n(ghi nhan - se kiem chung ky o luot cuoi)'));

    await conn.screenshot(path.join(OUT, 'verify-' + STT + '-' + Date.now() + '.png')).then((f) => console.log('\nanh: ' + f));

    fs.writeFileSync(path.join(OUT, 'verify-' + STT + '.json'), JSON.stringify(rows, null, 1), 'utf8');
    await stop(0);
  } finally {
    try { conn.close(); } catch (e) {}
    if (conn.closeTab) await conn.closeTab().catch(() => {});
  }
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
