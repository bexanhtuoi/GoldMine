const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const G = require('./gpm-cdp');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); if (i < 0) return d; const v = process.argv[i + 1]; return v && !v.startsWith('--') ? v : true; };

const PORT = Number(arg('port', 9334));
const STT = String(arg('stt', ''));
const ASSET = String(arg('asset', ''));
const PUBLISH = process.argv.includes('--publish');
// Cắt đầu/đuôi NGẪU NHIÊN trong khoảng cho phép (đầu 0,5–1s; đuôi 1–2s) — tránh mọi video cùng một độ dài (dễ bị bóp xu hướng).
// Có thể ép số cố định bằng --headsec <s> / --tailsec <s> khi cần.
const HEAD_SEC = arg('headsec', '') !== '' ? Number(arg('headsec')) : 0;
const TAIL_SEC = arg('tailsec', '') !== '' ? Number(arg('tailsec')) : 0;
const SRCDUR = Number(arg('srcdur', 0));
const OUT = path.join(__dirname, '..', 'data', 'via');

const CAP_FILE = path.join(OUT, 'cap-' + STT + '.txt');
const CAPTION = fs.existsSync(CAP_FILE) ? fs.readFileSync(CAP_FILE, 'utf8') : '';
const B64 = Buffer.from(CAPTION, 'utf8').toString('base64');

const HELPERS = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const clickEl = (el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    const target = hit && (hit === el || el.contains(hit)) ? hit : el;
    const mk = (t, e) => new MouseEvent(t, Object.assign({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0, buttons: 1, view: window }, e || {}));
    const pk = (t, e) => new PointerEvent(t, Object.assign({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: 1 }, e || {}));
    target.dispatchEvent(pk('pointerdown'));
    target.dispatchEvent(mk('mousedown'));
    target.dispatchEvent(pk('pointerup', { buttons: 0 }));
    target.dispatchEvent(mk('mouseup', { buttons: 0 }));
    target.dispatchEvent(mk('click', { buttons: 0 }));
  };
  const hoverEl = (el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const mk = (t, e) => new MouseEvent(t, Object.assign({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, view: window }, e || {}));
    const pk = (t, e) => new PointerEvent(t, Object.assign({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerId: 1, isPrimary: true, pointerType: 'mouse' }, e || {}));
    el.dispatchEvent(pk('pointerover'));
    el.dispatchEvent(pk('pointerenter'));
    el.dispatchEvent(mk('mouseover'));
    el.dispatchEvent(mk('mouseenter'));
    el.dispatchEvent(pk('pointermove'));
    el.dispatchEvent(mk('mousemove'));
  };
  const allBtns = (root) => [...(root || document).querySelectorAll('[role="button"], button, [role="menuitem"]')]
    .map((e) => ({ e, t: norm(e.innerText) || norm(e.getAttribute('aria-label')) }));
  const DLG = () => {
    const ds = [...document.querySelectorAll('[role="dialog"]')].filter((d) => norm(d.innerText).length > 120);
    const share = ds.filter((d) => d.querySelector('textarea, [role="checkbox"], input[type="checkbox"]'));
    const pool = share.length ? share : ds;
    return pool.sort((a, b) => norm(b.innerText).length - norm(a.innerText).length)[0];
  };
  const rowByDur = (dur) => [...document.querySelectorAll('[role="row"]')].find((r) => {
    const m = norm(r.innerText).match(/(\\d+):(\\d{2})/);
    return m && Number(m[1]) * 60 + Number(m[2]) === dur;
  });
`;

const ROWS = `(() => {
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  return JSON.stringify([...document.querySelectorAll('[role="row"]')].map((r, i) => {
    const t = norm(r.innerText);
    const m = t.match(/(\\d+):(\\d{2})/);
    return { i, dur: m ? Number(m[1]) * 60 + Number(m[2]) : 0, head: t.slice(0, 40) };
  }).filter((o) => o.dur > 0));
})()`;

const OPEN_CREATE = (dur) => `(async () => {
  ${HELPERS}
  const log = [];

  const row = rowByDur(${dur});
  if (!row) return JSON.stringify({ err: 'NO_ROW', log });

  row.scrollIntoView({ block: 'center' });
  await sleep(500);

  const menuBtn = allBtns(row).find((o) => /menu th. xu.ng|danh s.nh th. xu.ng|liste d.ro|dropdown/i.test(o.t));
  if (!menuBtn) return JSON.stringify({ err: 'NO_MENU_BTN', log, texts: allBtns(row).map((o) => o.t).slice(0, 10) });

  clickEl(menuBtn.e);
  await sleep(1500);

  const menuRoot = [...document.querySelectorAll('[role="menu"], [role="dialog"]')].find((d) => /tải xuống|quản lý bài viết|télécharger/i.test(norm(d.innerText)));
  if (!menuRoot) return JSON.stringify({ err: 'MENU_NOT_OPEN', log });

  log.push('menu mo: ' + norm(menuRoot.innerText).slice(0, 80));

  const create = allBtns(menuRoot).find((o) => /^(tạo|créer|create)$/i.test(o.t));
  if (!create) return JSON.stringify({ err: 'NO_CREATE_ITEM', log });

  hoverEl(create.e);
  await sleep(1600);

  const sub = [...document.querySelectorAll('[role="menu"], [role="dialog"]')].find((d) => /tạo bài viết có video|créer une publication vidéo|create video post/i.test(norm(d.innerText)));
  const scope = sub || document;

  log.push('submenu: ' + allBtns(scope).map((o) => o.t).slice(0, 6).join(' | '));

  const reel = allBtns(scope).find((o) => /^(tạo thước phim|tạo video|créer un reel|create reel|create clip)$/i.test(o.t));
  if (!reel) return JSON.stringify({ err: 'NO_REEL_ITEM', log });

  clickEl(reel.e);
  await sleep(2500);

  let d = DLG();

  for (let i = 0; i < 8 && !d; i++) {
    await sleep(1500);
    d = DLG();
  }

  return JSON.stringify({ ok: true, clicked: reel.t, dialog: !!d, head: d ? norm(d.innerText).slice(0, 60) : '', log });
})()`;

const DUR_PROBE = `(() => {
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const d = [...document.querySelectorAll('[role="dialog"]')].filter((x) => norm(x.innerText).length > 200).sort((a, b) => norm(b.innerText).length - norm(a.innerText).length)[0];
  if (!d) return JSON.stringify({ err: 'NO_DIALOG' });
  const dur = Math.max(...[...d.querySelectorAll('video')].map((v) => v.duration || 0), 0);
  const label = (norm(d.innerText).match(/tự động:?\\s*(\\d+(?:[.,]\\d+)?)/i) || [])[1] || '';
  return JSON.stringify({ dur: Math.round(dur * 100) / 100, label });
})()`;

const GET_DD = `(() => {
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const btn = [...document.querySelectorAll('[role="button"][aria-haspopup], [role="combobox"]')]
    .find((e) => /tự động|thời lượng|duration|durée/i.test(norm(e.innerText)) && e.getBoundingClientRect().width > 40);
  if (!btn) return JSON.stringify({ err: 'NO_DD_BTN' });
  const b = btn.getBoundingClientRect();
  return JSON.stringify({ text: norm(btn.innerText).slice(0, 40), x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) });
})()`;

const MENU_OPTS = `(() => {
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const menu = [...document.querySelectorAll('[role="menu"], [role="listbox"]')]
    .find((m) => /tự động|duration|durée/i.test(norm(m.innerText)) && norm(m.innerText).length < 400);
  if (!menu) return JSON.stringify([]);
  const out = [];
  for (const el of menu.querySelectorAll('div, [role="option"], [role="menuitem"], li')) {
    const b = el.getBoundingClientRect();
    if (b.width < 80 || b.height < 20 || b.height > 60) continue;
    const t = norm(el.innerText);
    const m = t.match(/tự động:?\\s*(\\d+(?:[.,]\\d+)?)\\s*$/i) || t.match(/duration:?\\s*(\\d+(?:[.,]\\d+)?)\\s*$/i);
    if (!m) continue;
    out.push({ v: Number(m[1].replace(',', '.')), x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) });
  }
  const seen = new Set();
  return JSON.stringify(out.filter((o) => { const k = o.v + '|' + o.y; if (seen.has(k)) return false; seen.add(k); return true; }));
})()`;

const TRIM = (skipDrop, manualLong, headSec, tailSec) => `(async () => {
  ${HELPERS}
  const d = DLG();
  if (!d) return JSON.stringify({ err: 'NO_DIALOG' });

  for (const c of [...document.querySelectorAll('[role="dialog"]')].filter((x) => /Choose your clip|Chọn đoạn|chọn clip/i.test(x.innerText))) {
    const x = [...c.querySelectorAll('[role="button"], [aria-label]')].map((e) => ({ e, l: norm(e.getAttribute('aria-label')) || norm(e.innerText) })).find((o) => /^(fermer|đóng|close)/i.test(o.l));
    if (x) { clickEl(x.e); await sleep(600); }
  }

  let duration = 0;

  for (let i = 0; i < 30; i++) {
    const dd = DLG();
    duration = dd ? Math.max(...[...dd.querySelectorAll('video')].map((v) => v.duration || 0), 0) : 0;
    if (duration > 0) break;
    await sleep(700);
  }

  if (!duration) return JSON.stringify({ err: 'NO_DURATION' });

  // video goc dai (>22s): Meta auto-chon doan goi y -> BAT BUOC tim dropdown, khong co thi DUNG
  let pickedDur = null;

  if (!${skipDrop} && !${manualLong} && duration > 22) {
    // nut that: [role=button][aria-haspopup] co text "... tu dong: X" (Meta viet "gơi" khong dau)
    const findDD = () => [...document.querySelectorAll('[role="button"][aria-haspopup], [role="combobox"]')]
      .find((e) => {
        const t = norm(e.innerText);
        return e.getBoundingClientRect().width > 40 && (/tự động|automatique|automatic/i.test(t) || /thời lượng|durée|duration/i.test(t));
      });

    const labelVal = () => {
      const t = norm((DLG() || document.body).innerText);
      const m = t.match(/tự động:?\\s*([0-9]+(?:[.,][0-9]+)?)/i) || t.match(/automatique\\s*:?\\s*([0-9]+(?:[.,][0-9]+)?)/i);
      return m ? Number(m[1].replace(',', '.')) : 0;
    };

    const dd0 = findDD();
    const cur0 = labelVal();

    if (!dd0 && !cur0) {
      const btnTexts = [...document.querySelectorAll('[role="button"][aria-haspopup]')].map((e) => norm(e.innerText).slice(0, 30)).filter(Boolean).slice(0, 8);
      return JSON.stringify({
        err: 'NO_DROPDOWN_LONG',
        duration: Math.round(duration * 100) / 100,
        note: 'video >22s nhung khong thay nut/goi y do dai -> KHONG cat mu, dung page',
        btnTexts,
        dlgHead: norm((DLG() || document.body).innerText).slice(0, 160),
      });
    }

    let best = cur0 > 0 ? { o: null, v: cur0 } : null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const dd = findDD();
      if (!dd) break;

      clickEl(dd);
      await sleep(1600);

      const opts = [...document.querySelectorAll('[role="option"], [role="menuitem"], [role="menuitemradio"]')]
        .map((e) => ({ e, t: norm(e.innerText) }))
        .filter((o) => /\d/.test(o.t) && o.e.getBoundingClientRect().width > 20);

      let found = null;

      for (const o of opts) {
        const m = o.t.match(/(\d+(?:[.,]\d+)?)\s*s?\s*$/i);
        if (!m) continue;
        const v = Number(m[1].replace(',', '.'));
        if (!found || v > found.v) found = { o, v };
      }

      if (found) {
        if (!best || found.v > best.v) best = found;
        break;
      }

      await document.body.click();
      await sleep(700);
    }

    if (!best) {
      return JSON.stringify({ err: 'NO_OPTION_LONG', duration: Math.round(duration * 100) / 100, note: 'bam nut do dai nhung menu khong bat / khong doc duoc goi y (da thu 3 lan) -> bo page, bao main agent' });
    }

    if (best.o) {
      clickEl(best.o.e);
      await sleep(1500);
    }

    pickedDur = best.v;
  }

  const cols = () => [...DLG().querySelectorAll('div')].filter((e) => getComputedStyle(e).cursor === 'col-resize' && e.getBoundingClientRect().width > 8).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

  let hs = cols();
  if (hs.length < 2) return JSON.stringify({ err: 'NO_HANDLES', n: hs.length });

  let selEl = hs[0].parentElement;

  for (let i = 0; i < 6 && selEl; i++) {
    const n = [...selEl.querySelectorAll('div')].filter((e) => getComputedStyle(e).cursor === 'col-resize' && e.getBoundingClientRect().width > 8).length;
    if (n >= 2) break;
    selEl = selEl.parentElement;
  }

  if (!selEl) return JSON.stringify({ err: 'NO_TRACK' });

  // Thanh thời gian THẬT = cha trực tiếp của khung chọn. (Kiểm chứng 17/12 cả 2 kiểu:
  // gợi ý 23s → khung chọn 395px, cha 485px; gợi ý 29.4s → khung chọn 498px (2 núm tràn nhẹ), cha vẫn 485px = track 30.08s.
  // Ô cha nữa (517px) chỉ là wrapper của panel → KHÔNG leo quá 1 cấp.)
  const trackEl = selEl.parentElement;

  if (!trackEl) return JSON.stringify({ err: 'NO_TRACK' });

  const tr = trackEl.getBoundingClientRect();

  const drag = async (el, dx) => {
    const r = el.getBoundingClientRect();
    const x0 = r.left + r.width / 2;
    const y0 = r.top + r.height / 2;
    const mk = (x, y, extra) => Object.assign({ bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, buttons: 1, view: window }, extra || {});
    el.dispatchEvent(new PointerEvent('pointerdown', mk(x0, y0)));
    el.dispatchEvent(new MouseEvent('mousedown', mk(x0, y0)));
    await sleep(70);
    for (let i = 1; i <= 15; i++) {
      const x = x0 + (dx * i) / 15;
      el.dispatchEvent(new PointerEvent('pointermove', mk(x, y0)));
      document.dispatchEvent(new PointerEvent('pointermove', mk(x, y0)));
      document.dispatchEvent(new MouseEvent('mousemove', mk(x, y0)));
      await sleep(22);
    }
    document.dispatchEvent(new PointerEvent('pointerup', mk(x0 + dx, y0, { buttons: 0 })));
    document.dispatchEvent(new MouseEvent('mouseup', mk(x0 + dx, y0, { buttons: 0 })));
    await sleep(500);
  };

  const measure = () => {
    const c = cols();
    if (c.length < 2) return null;
    const l = c[0].getBoundingClientRect();
    const r = c[c.length - 1].getBoundingClientRect();
    const halfW = l.width / 2;
    return { left: l.left + halfW, right: r.left + halfW, trackLeft: tr.left + halfW, trackRight: tr.right - halfW, trackW: tr.width - l.width };
  };

  for (let pass = 0; pass < 3; pass++) {
    const m = measure();
    if (!m) break;
    if (Math.abs(m.trackLeft - m.left) <= 2 && Math.abs(m.trackRight - m.right) <= 2) break;
    hs = cols();
    if (Math.abs(m.trackLeft - m.left) > 2) await drag(hs[0], m.trackLeft - m.left);
    hs = cols();
    if (Math.abs(m.trackRight - m.right) > 2) await drag(hs[hs.length - 1], m.trackRight - m.right);
    await sleep(250);
  }

  const reset = measure();
  if (!reset) return JSON.stringify({ err: 'MEASURE_FAIL' });
  if (Math.abs(reset.trackLeft - reset.left) > 2 || Math.abs(reset.trackRight - reset.right) > 2) return JSON.stringify({ err: 'RESET_NOT_EXACT', reset });

  const secPps = reset.trackW / duration;
  const headPx = Math.round(${headSec} * secPps);
  const tailPx = Math.round(${tailSec} * secPps);

  // video >22s: Meta xuat theo do dai goi y -> KHONG cat them (tranh cat chong, mat 2-3s)
  const NO_CUT = ${skipDrop};
  let fin = reset;

  if (!NO_CUT) {
    hs = cols();
    await drag(hs[0], headPx);
    hs = cols();
    await drag(hs[hs.length - 1], -tailPx);
    await sleep(600);
    fin = measure();
  }
  // Nhãn Meta: "Thời lượng gợi ý tự động: 22.5" (Meta gõ sai thành "gơi ý") — bỏ dấu tiếng Việt + normalize NFD để so khớp.
  // LƯU Ý: đây là template string gửi sang CDP → KHÔNG dùng \d,\s (bị cắt thành 'd','s'), chỉ dùng [0-9] hoặc \\d.
  const asc = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const dlgEl = DLG() || document.body;
  const dlgTxt = asc(dlgEl.innerText) + ' | ' + asc([...dlgEl.querySelectorAll('input, textarea, select, [aria-label], [role="button"]')].map((e) => (e.value || '') + ' ' + (e.getAttribute('aria-label') || '')).join(' | '));
  const sm = dlgTxt.match(/(?:thoi luong goi y|automatique|automatic)[^0-9]{0,20}([0-9]+(?:[.,][0-9]+)?)/);
  const windowSec = sm ? Number(sm[1].replace(',', '.')) : 0;
  const wasZoomed = windowSec > 0 && windowSec < duration - 0.5;

  // Bước reset ở trên đã kéo 2 núm về hết thanh thật (cha của khung chọn) → thang thời gian là duration gốc.
  // (Nếu kéo không tới 2 mép thanh thì đã bị chặn ở RESET_NOT_EXACT phía trên rồi.)
  const span = duration;
  const pps = reset.trackW / span;

  return JSON.stringify({
    ok: true,
    duration: Math.round(duration * 100) / 100,
    windowSec: Math.round((windowSec || duration) * 100) / 100,
    zoomed: wasZoomed,
    pickedDur,
    trackW: Math.round(reset.trackW),
    headPx, tailPx,
    headSec: ${headSec}, tailSec: ${tailSec},
    cutSec: Math.round(((headPx + tailPx) / pps) * 100) / 100,
    outSec: Math.round(((fin.right - fin.left) / pps) * 100) / 100,
    expectSec: pickedDur ? Math.round(pickedDur * 100) / 100 : null,
    note: pickedDur ? 'video >22s: Meta xuat theo DO DAI GOI Y (expectSec), khong theo num cat' : '',
  });
})()`;

const NEXT = `(async () => {
  ${HELPERS}
  const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter((d) => norm(d.innerText).length > 80);
  let target = null;
  for (const d of dialogs) {
    const btns = allBtns(d).filter((o) => /^(tiếp|suivant|next)/i.test(o.t) && o.e.getBoundingClientRect().width > 0);
    if (btns.length) {
      const withY = btns.map((o) => ({ ...o, y: o.e.getBoundingClientRect().top })).sort((a, b) => b.y - a.y)[0];
      target = { d, btn: withY };
      break;
    }
  }
  if (!target) {
    return JSON.stringify({ err: 'NO_NEXT', dialogs: dialogs.map((d) => ({ len: norm(d.innerText).length, labels: allBtns(d).map((o) => o.t).slice(0, 8) })).slice(0, 5) });
  }

  clickEl(target.btn.e);
  await sleep(900);

  return JSON.stringify({ ok: true, clicked: target.btn.t });
})()`;

const SHARE = `(() => {
  ${HELPERS}
  const d = DLG();
  if (!d) return JSON.stringify({ err: 'NO_DIALOG' });

  const boxes = [...d.querySelectorAll('[role="checkbox"], input[type="checkbox"]')].map((e, i) => {
    let ctx = '';
    let n = e;
    for (let k = 0; k < 8 && n; k++) {
      n = n.parentElement;
      if (!n) break;
      const t = norm(n.innerText);
      if (t.length > 0 && t.length < 600) { ctx = t; if (/reels|stories|remix|thước phim|tin\\b/i.test(t)) break; }
    }
    return { i, ctx: ctx.slice(0, 60), checked: e.getAttribute('aria-checked') === 'true' || e.checked === true };
  });

  const ta = [...d.querySelectorAll('textarea')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
  const pubs = allBtns(d).filter((o) => /^(đăng|publier|publish|chia sẻ ngay|share now)/i.test(o.t));

  return JSON.stringify({
    boxes,
    taLen: ta ? (ta.value || '').length : -1,
    pubs: pubs.map((o) => o.t),
  });
})()`;

const UNCHECK = (idx) => `(async () => {
  ${HELPERS}
  const d = DLG();
  if (!d) return JSON.stringify({ err: 'NO_DIALOG' });

  const boxes = [...d.querySelectorAll('[role="checkbox"], input[type="checkbox"]')];
  const el = boxes[${idx}];
  if (!el) return JSON.stringify({ err: 'NO_BOX' });

  clickEl(el);
  await sleep(1400);

  const after = [...d.querySelectorAll('[role="checkbox"], input[type="checkbox"]')][${idx}];

  return JSON.stringify({ checked: after ? (after.getAttribute('aria-checked') === 'true' || after.checked === true) : null });
})()`;

const PASTE = `(() => {
  ${HELPERS}
  const d = DLG();
  const ta = [...d.querySelectorAll('textarea')].sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
  if (!ta) return JSON.stringify({ err: 'NO_TEXTAREA' });
  const text = new TextDecoder().decode(Uint8Array.from(atob(${JSON.stringify(B64)}), (c) => c.charCodeAt(0)));
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
  ta.focus();
  setter.call(ta, text);
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  ta.dispatchEvent(new Event('change', { bubbles: true }));
  return JSON.stringify({ want: text.length, got: (ta.value || '').length });
})()`;

const DO_PUBLISH = `(async () => {
  ${HELPERS}
  const d = DLG();
  if (!d) return JSON.stringify({ err: 'NO_DIALOG' });

  const pub = allBtns(d).filter((o) => /^(đăng|publier|publish)/i.test(o.t)).find((o) => !/tin\\b|story|stories/i.test(o.t));
  if (!pub) return JSON.stringify({ err: 'NO_PUBLISH_BTN' });

  clickEl(pub.e);
  await sleep(1000);

  return JSON.stringify({ clicked: pub.t });
})()`;

function focusByPort(port) {
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'focus-gpm-window.ps1'), '-ProfileId', '--remote-debugging-port=' + port], { encoding: 'utf8' });
    return out.split(/\r?\n/).some((l) => l.indexOf('da dua len truoc') >= 0);
  } catch (e) { return false; }
}

(async () => {
  const T0 = Date.now();
  const rawLog = console.log;

  console.log = (...a) => rawLog('+' + ((Date.now() - T0) / 1000).toFixed(1) + 's', ...a);

  if (!STT || !ASSET) throw new Error('Dung: node via-reup.js --stt 28 --asset <page_id> [--port 9334] [--publish]');
  if (!CAPTION) throw new Error('khong co caption data/via/cap-' + STT + '.txt');

  fs.mkdirSync(OUT, { recursive: true });

  console.log('=== reup STT ' + STT + ' | page ' + ASSET + ' | port ' + PORT + ' | caption ' + CAPTION.length + ' ky ===');
  console.log('focus cua so: ' + focusByPort(PORT));
  await G.sleep(800);

  const conn = await G.connectNew(PORT, 'https://business.facebook.com/latest/posts?asset_id=' + ASSET);

  const stop = async (code) => {
    try { conn.close(); } catch (e) {}
    if (conn.closeTab) await conn.closeTab().catch(() => {});
    await G.sleep(400);
    process.exit(code);
  };

  try {
    await conn.rpc('Page.bringToFront', {}).catch(() => null);

    console.log('\n1) mo danh sach bai dang (tab moi)');
    await G.sleep(7000);

    let before = [];

    for (let i = 0; i < 5 && !before.length; i++) {
      before = await conn.evalJson(ROWS);
      if (!before.length) await G.sleep(2500);
    }

    // cuon xuong de nap het bai cu -> tim duoc VIDEO GOC (07/12: STT 1 bi bo sot 0:20)
    // 08/12: phai doi so dong ON DINH 2 lan, neu khong se doc thieu dong cuoi (0:31)
    let lastCount = -1;
    let stable = 0;

    for (let k = 0; k < 12; k++) {
      await conn.evaluate(`(() => { const rows = [...document.querySelectorAll('[role="row"]')]; if (rows.length) rows[rows.length - 1].scrollIntoView({ block: 'end' }); return rows.length; })()`).catch(() => null);
      await G.sleep(1200);

      const now = await conn.evalJson(ROWS);

      if (now.length === lastCount) {
        stable += 1;
        if (stable >= 2) break;
      } else {
        stable = 0;
        lastCount = now.length;
      }
    }

    // them 2 vong "quen" de chac chan da nap dong CU NHAT (0:21) — 08/12: 40 page bi thieu dong nay
    for (let k = 0; k < 2; k++) {
      await conn.evaluate(`(() => { const rows = [...document.querySelectorAll('[role="row"]')]; if (rows.length) rows[rows.length - 1].scrollIntoView({ block: 'end' }); return rows.length; })()`).catch(() => null);
      await G.sleep(1000);
    }

    before = await conn.evalJson(ROWS);

    console.log('   bai hien co: ' + before.length);
    before.forEach((r) => console.log('      ' + r.dur + 's | ' + r.head));

    const newest = before[0];
    const orig = before.slice().sort((a, b) => b.dur - a.dur)[0];
    let target = null;
    let why = '';
    let floorNote = '';

    // Nguong = goc − 4s (chot voi anh 07/12/2026): 20s -> 17s, 30s -> 27s
    const threshold = orig ? orig.dur - 4 : 17;

    // SAN 15s (anh chot 08/12/2026): clip tinh ra < 15s thi phai quay ve video goc
    // Tru duration hien thi tren bang bi lam tron LEN (0:17 -> that 16,34s) -> tru hao 0,7s
    const real = (d) => d - 0.7;
    const estOut = (d) => Math.round((real(d) - Math.max(1.5, real(d) * 0.095)) * 10) / 10;

    if (newest.dur > threshold) {
      target = newest;
      why = 'ban moi nhat ' + newest.dur + 's > nguong ' + threshold + 's';
    } else if (orig && orig.dur >= 17) {
      target = orig;
      why = 'ban moi nhat ' + newest.dur + 's <= nguong ' + threshold + 's -> dung VIDEO GOC ' + orig.dur + 's';
    }

    if (target && target === newest && estOut(newest.dur) < 15 && orig && estOut(orig.dur) >= 15) {
      floorNote = 'SAN 15s: clip tu ban moi nhat chi ~' + estOut(newest.dur) + 's -> quay ve VIDEO GOC' + (orig.dur > 22 ? ' (gioi han: >22s)' : '');
      target = orig;
      why = 'SAN 15s (ban moi nhat ' + newest.dur + 's chi ra ~' + estOut(newest.dur) + 's) -> dung VIDEO GOC ' + orig.dur + 's';
    }

    // Override nguồn theo --srcdur (fallback khi nguồn mặc định bị Meta "nuốt" đăng nhiều lần)
    if (SRCDUR > 0) {
      const pick = before.find((r) => r.dur === SRCDUR);

      if (!pick) { console.log('KHONG co video dur=' + SRCDUR + ' trong danh sach -> bo qua'); await stop(4); }

      target = pick;
      why = 'OVERRIDE --srcdur=' + SRCDUR + ' (bo qua quy tac nguon mac dinh)';
    }

    if (!target) { console.log('KHONG co video phu hop -> bo qua page'); await stop(4); }

    if (floorNote) console.log('   ' + floorNote);

    console.log('\n2) chon video: ' + target.dur + 's | ' + target.head + ' (' + why + ')');

    // Nếu lấy VIDEO GỐC (thường nằm cuối danh sách khi page có nhiều video) → cuộn xuống đáy cho chắc
    if (target === orig) {
      for (let k = 0; k < 3; k++) {
        await conn.evaluate(`(() => { const rows = [...document.querySelectorAll('[role="row"]')]; if (rows.length) rows[rows.length - 1].scrollIntoView({ block: 'end' }); return rows.length; })()`).catch(() => null);
        await G.sleep(800);
      }
    }

    const open = await conn.evalJson(OPEN_CREATE(target.dur));
    console.log('   ' + JSON.stringify(open));

    if (!open.ok) { await conn.screenshot(path.join(OUT, 'fail-open-' + STT + '.png')); await stop(5); }

    console.log('\n3) cat video');

    let pickedDur = null;

    const durInfo = await conn.evalJson(DUR_PROBE);

    if (durInfo.err) { console.log('   DUNG: ' + durInfo.err); await stop(6); }

    if (durInfo.dur > 22 && false) {
      console.log('   video goc ' + durInfo.dur + 's (>22s) -> phai chon "Thoi luong goi y" bang CHUOT THAT');

      const dd = await conn.evalJson(GET_DD);

      if (dd.err) {
        console.log('   DUNG: khong thay nut do dai goi y -> khong cat mu');
        await conn.screenshot(path.join(OUT, 'fail-dd-' + STT + '.png'));
        await stop(7);
      }

      console.log('   nut: "' + dd.text + '" @' + dd.x + ',' + dd.y);

      await conn.click(dd.x, dd.y);
      await G.sleep(1800);

      const opts = await conn.evalJson(MENU_OPTS);
      console.log('   goi y doc duoc: ' + JSON.stringify(opts));

      if (!opts.length) {
        console.log('   DUNG: menu khong bat / khong doc duoc goi y');
        await conn.screenshot(path.join(OUT, 'fail-opts-' + STT + '.png'));
        await stop(7);
      }

      const best = opts.sort((a, b) => b.v - a.v)[0];
      console.log('   chon goi y lon nhat: ' + best.v + 's @' + best.x + ',' + best.y);

      await conn.click(best.x, best.y);
      await G.sleep(1500);

      pickedDur = best.v;

      if (pickedDur < 17) {
        console.log('   DUNG: goi y lon nhat chi ' + pickedDur + 's (<17s) -> khong dang');
        await conn.screenshot(path.join(OUT, 'fail-suggest-' + STT + '.png'));
        await stop(7);
      }
    }

    // Cắt NGẪU NHIÊN: đầu 0.5–1.0s, đuôi 1.0–2.0s (tổng 1.5–3.0s → out ∈ [gốc−3.2; gốc−0.8] luôn đúng)
    const headSec = HEAD_SEC > 0 ? HEAD_SEC : Math.round((0.5 + Math.random() * 0.5) * 100) / 100;
    const tailSec = TAIL_SEC > 0 ? TAIL_SEC : Math.round((1.0 + Math.random() * 1.0) * 100) / 100;
    console.log('   cat ngau nhien: dau ' + headSec + 's, duoi ' + tailSec + 's');
    const trim = await conn.evalJson(TRIM(pickedDur !== null, true, headSec, tailSec));
    console.log('   ' + JSON.stringify(trim));

    if (!trim.ok) {
      console.log('   DUNG: ' + (trim.note || trim.err));
      await conn.screenshot(path.join(OUT, 'fail-trim-' + STT + '.png'));
      await stop(6);
    }

    if (pickedDur) {
      trim.pickedDur = pickedDur;
      trim.measured = trim.outSec;
      trim.outSec = pickedDur;
      console.log('   >> video >22s: Meta xuat theo do dai goi y = ' + pickedDur + 's (outSec ghi theo goi y)');
    }

    // KIỂM TRA ĐỘ DÀI CHO MỌI VIDEO: outSec phải trong [gốc − 3.2 ; gốc − 0.8]
    // (gốc 20s → ~16.8–19.2s; gốc 30s → ~26.8–29.2s). Ngoài khoảng → KHÔNG đăng.
    const minOut = Math.round((trim.duration - 3.2) * 10) / 10;
    const maxOut = Math.round((trim.duration - 0.8) * 10) / 10;

    if (trim.outSec < trim.duration - 3.2 || trim.outSec > trim.duration - 0.8) {
      console.log('   CANH BAO: outSec ' + trim.outSec + 's ngoai khoang [' + minOut + ' - ' + maxOut + '] (goc ' + trim.duration + 's) -> dung, khong dang');
      await conn.screenshot(path.join(OUT, 'fail-range-' + STT + '.png'));
      await stop(7);
    }

    if (trim.outSec < 14.7) {
      console.log('   CANH BAO: clip chi con ' + trim.outSec + 's (< 15s) -> dung, khong dang bai qua ngan');
      await conn.screenshot(path.join(OUT, 'fail-short-' + STT + '.png'));
      await stop(7);
    }

    await conn.screenshot(path.join(OUT, 'trim-' + STT + '-' + Date.now() + '.png'));

    console.log('\n4) Tiep -> Layout');
    console.log('   ' + await conn.evaluate(NEXT));
    await G.sleep(4000);

    console.log('5) Tiep -> Chia se');
    console.log('   ' + await conn.evaluate(NEXT));
    await G.sleep(4500);

    let share = await conn.evalJson(SHARE);
    console.log('\n6) buoc chia se');
    share.boxes.forEach((b) => console.log('   box' + b.i + ' "' + b.ctx.slice(0, 30) + '" = ' + b.checked));
    console.log('   caption len=' + share.taLen + ' | nut=' + JSON.stringify(share.pubs));

    const stories = share.boxes.find((b) => /^Stories|^Tin\b/i.test(b.ctx) || /\bStories\b/.test(b.ctx.slice(0, 20)));
    if (!stories) { console.log('   CANH BAO: khong thay o Stories -> dung'); await conn.screenshot(path.join(OUT, 'fail-stories-' + STT + '.png')); await stop(8); }

    if (stories.checked) {
      console.log('   bo tick Stories (box' + stories.i + ')');
      console.log('   ' + await conn.evaluate(UNCHECK(stories.i)));
    }

    share = await conn.evalJson(SHARE);
    const st2 = share.boxes.find((b) => b.i === stories.i);
    console.log('   Stories sau khi bo tick: ' + (st2 ? st2.checked : '?'));
    if (st2 && st2.checked) { console.log('   THAT BAI: Stories van tick'); await stop(9); }

    console.log('\n7) dan caption');
    console.log('   ' + await conn.evaluate(PASTE));
    await G.sleep(1200);

    share = await conn.evalJson(SHARE);
    console.log('   caption len=' + share.taLen + ' | nut=' + JSON.stringify(share.pubs));

    if (share.taLen !== CAPTION.length) { console.log('   THAT BAI: caption khong khop'); await stop(10); }

    const pubLabel = share.pubs.find((l) => !/tin\b|story|stories/i.test(l));
    if (!pubLabel) { console.log('   THAT BAI: khong co nut dang chi-reel'); await stop(11); }

    if (!PUBLISH) {
      console.log('\n[CHUA DANG] san sang voi nut "' + pubLabel + '". Them --publish de dang.');
      // dong popup truoc khi thoat, tranh treo tab cho lan chay sau
      await conn.evaluate(`(() => {
        const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
        const d = [...document.querySelectorAll('[role="dialog"]')].filter((x) => norm(x.innerText).length > 200)[0];
        if (!d) return 'no dialog';
        const x = [...d.querySelectorAll('[role="button"]')].find((e) => /^(đóng|fermer|close|hủy|annuler|cancel)/i.test(norm(e.getAttribute('aria-label')) || norm(e.innerText)));
        if (x) { x.click(); return 'closed'; }
        return 'no close btn';
      })()`).catch(() => null);
      await G.sleep(1200);
      await conn.closeTab().catch(() => {});
      await G.sleep(600);
      process.exit(0);
    }

    console.log('\n8) DANG (1 lan): "' + pubLabel + '"');
    console.log('   ' + await conn.evaluate(DO_PUBLISH));
    await G.sleep(2500);

    console.log('   url: ' + String(await conn.evaluate('location.href')).slice(0, 80));

    fs.writeFileSync(path.join(OUT, 'done-' + STT + '.json'), JSON.stringify({ stt: STT, asset: ASSET, source: target, trim, publishLabel: pubLabel, at: new Date().toISOString() }, null, 1), 'utf8');
    console.log('\n=> DA DANG STT ' + STT + ': nguon ' + target.dur + 's -> con ~' + trim.outSec + 's');
    await conn.closeTab().catch(() => {});
    await G.sleep(600);
    process.exit(0);
  } finally {
    try { conn.close(); } catch (e) {}
  }
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
