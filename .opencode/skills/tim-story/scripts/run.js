const fs = require('fs');
const path = require('path');
const { dataDir, arg, flag, sleep } = require('../../../../scripts/bridge');
const { shotOnFail } = require('../../../../scripts/diag');
const { runBatch, mergePicks } = require('./hunt');

const DATA = dataDir('tim-story');
const PICKS = path.join(DATA, 'picks-all.json');
const STATUS = path.join(DATA, 'status.json');

const TARGET = Number(process.env.TARGET || 20);
const UNTIL = String(arg('until', '23:59'));
const MAX_CYCLES = Number(process.env.MAX_CYCLES || 4);
const BATCH_CYCLES = Number(process.env.BATCH_CYCLES || 20);
const GAP = Number(process.env.GAP || 45);
const MAX_FAILS = Number(process.env.MAX_FAILS || 6);

function deadline() {
  const m = UNTIL.match(/^(\d{1,2}):(\d{2})$/);
  const d = new Date();
  d.setHours(m ? Number(m[1]) : 23, m ? Number(m[2]) : 59, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

function readPicks() {
  try {
    return JSON.parse(fs.readFileSync(PICKS, 'utf8'));
  } catch (e) {
    return [];
  }
}

function writeStatus(extra) {
  const picks = readPicks();
  const st = Object.assign({
    at: new Date().toISOString(),
    target: TARGET,
    until: UNTIL,
    total: picks.length,
    ids: picks.map((p) => p.id),
    best: picks.slice(0, 5).map((p) => ({ id: p.id, captionLen: p.captionLen, likes: p.likes, comments: p.comments })),
  }, extra || {});

  fs.writeFileSync(STATUS, JSON.stringify(st, null, 1), 'utf8');
  return st;
}

(async () => {
  const t0 = Date.now();
  const log = (s) => {
    const line = '[' + new Date().toISOString().slice(11, 19) + '] ' + s;
    console.log(line);
    fs.appendFileSync(path.join(DATA, 'run.log'), line + '\n', 'utf8');
  };

  const end = deadline();
  log('BAT DAU: target=' + TARGET + ' story, deadline=' + new Date(end).toLocaleString('vi-VN'));

  let fails = 0;
  let round = 0;

  while (Date.now() < end) {
    const picks = readPicks();

    if (picks.length >= TARGET) {
      log('DA DU ' + picks.length + '/' + TARGET + ' story -> dung');
      break;
    }

    if (round >= MAX_CYCLES) {
      log('het so vong toi da (' + MAX_CYCLES + ') -> dung');
      break;
    }

    round++;
    log('--- vong lon ' + round + '/' + MAX_CYCLES + ' | dang co ' + picks.length + '/' + TARGET + ' story');

    try {
      const res = await runBatch({
        cycles: BATCH_CYCLES,
        onLog: (s) => log(s),
        existingIds: picks.map((p) => p.id),
        maxNew: Math.max(1, TARGET - picks.length),
      });

      const merged = mergePicks(PICKS, res.found);

      log('sau vong ' + round + ': +' + res.found.length + ' reel, tong ' + merged.length + '/' + TARGET);
      writeStatus({ round, lastFound: res.found.length });

      fails = 0;
    } catch (e) {
      fails++;
      log('!! LOI vong ' + round + ': ' + e.message.slice(0, 160));
      shotOnFail(e, '*Facebook*', 'hunt-vong-' + round, 'tim-story');

      if (fails >= MAX_FAILS) {
        log('!! loi lien tiep ' + fails + ' lan -> dung');
        break;
      }

      await sleep(120000);
      continue;
    }

    writeStatus({ round });

    if (Date.now() < end) {
      log('nghi ' + GAP + 's truoc vong tiep');
      await sleep(GAP * 1000);
    }
  }

  const picks = readPicks();
  const st = writeStatus({ finished: true, seconds: Math.round((Date.now() - t0) / 1000) });

  log('KET THUC: ' + picks.length + '/' + TARGET + ' story | ' + st.seconds + 's');
  picks.slice(0, 10).forEach((p) => log('  ' + p.id + ' | cap ' + p.captionLen + ' | ' + p.likes + ' like | ' + p.comments + ' cmt'));
})().catch((e) => {
  console.error('LOI: ' + e.message);
  process.exit(1);
});
