#!/usr/bin/env node
/**
 * via-post-new.js — Đăng video MỚI (job POST) lên page bằng UI Meta Business Suite.
 * Luồng (anh hướng dẫn 16/12/2026):
 *   1) Vào trang business của page (như reup): business.facebook.com/latest/posts?asset_id=<ASSET>
 *   2) Bấm "Tạo thước phim" → trang reels_composer
 *   3) "Thêm video" → chọn file video local (CDP Page.fileChooserOpened + DOM.setFileInputFiles) → chờ 100%
 *   4) Nhập "Mô tả" = caption đã lược (data/via/cap-<Page.ID>.txt)
 *   5) Tiếp → (tab Chỉnh sửa) Tiếp → (tab Chia sẻ) bấm Chia sẻ
 *
 * Chạy: node scripts/via-post-new.js --page 21 --asset <PAGE_ID> --port 53241 [--publish] [--headless-check]
 * Cờ: --publish (mặc định chạy khô: dừng ở tab Chia sẻ trước khi bấm), --video <path>, --capfile <path>, --keep (giữ tab)
 */
const fs = require('fs');
const path = require('path');
const G = require('./gpm-cdp');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); if (i < 0) return d; const v = process.argv[i + 1]; return v && !v.startsWith('--') ? v : true; };
const PAGE = String(arg('page', ''));
const ASSET = String(arg('asset', ''));
const PORT = Number(arg('port', 0));
const STORY = String(arg('story', PAGE));
const PUBLISH = process.argv.includes('--publish');
const KEEP = process.argv.includes('--keep');
const OUT = path.join(__dirname, '..', 'data', 'via');
const DIV = PAGE ? ('post-' + PAGE) : 'post';

const VIDEO = String(arg('video', PAGE ? path.join('C:\\Users\\PC\\Downloads\\story-video-2', PAGE + '.mp4') : ''));
const CAP_FILE = String(arg('capfile', PAGE ? path.join(OUT, 'cap-' + PAGE + '.txt') : ''));
const CAPTION = process.argv.includes('--caption') ? String(arg('caption', '')) : (CAP_FILE && fs.existsSync(CAP_FILE) ? fs.readFileSync(CAP_FILE, 'utf8') : '');
const B64 = Buffer.from(CAPTION, 'utf8').toString('base64');

const HELPERS = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const clickEl = (el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    const target = hit && (hit === el || el.contains(hit)) ? hit : el;
    const mk = (t, e) => new MouseEvent(t, Object.assign({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 0, buttons: 1, view: window }, e || {}));
    const pk = (t, e) => new PointerEvent(t, Object.assign({ bubbles: true, cancelable: true, clientX: cx, clientY: cy, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: 1 }, e || {}));
    target.dispatchEvent(pk('pointerdown')); target.dispatchEvent(mk('mousedown'));
    target.dispatchEvent(pk('pointerup', { buttons: 0 })); target.dispatchEvent(mk('mouseup', { buttons: 0 }));
    target.dispatchEvent(mk('click', { buttons: 0 }));
  };
  const allBtns = (root) => [...(root || document).querySelectorAll('[role="button"], button, [role="menuitem"], [role="tab"]')]
    .map((e) => { const r = e.getBoundingClientRect(); return { e, t: norm(e.innerText) || norm(e.getAttribute('aria-label')), w: Math.round(r.width), h: Math.round(r.height), dis: e.getAttribute('aria-disabled') === 'true' || e.disabled === true }; })
    .filter((o) => o.t && o.w > 0 && o.h > 0);
`;

const STATE = `(() => {
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const btns = [...document.querySelectorAll('[role="button"], button')].map((e) => {
    const r = e.getBoundingClientRect();
    return { t: norm(e.innerText).slice(0, 50), aria: norm(e.getAttribute('aria-label')).slice(0, 40), dis: e.getAttribute('aria-disabled') === 'true' || e.disabled === true, w: Math.round(r.width), y: Math.round(r.top) };
  }).filter((b) => b.w > 0);
  const eds = [...document.querySelectorAll('[contenteditable="true"]')].map((e) => ({ aria: norm(e.getAttribute('aria-label')).slice(0, 80), len: (e.innerText || '').length, w: Math.round(e.getBoundingClientRect().width) }));
  const txt = document.body.innerText || '';
  return JSON.stringify({
    url: location.href.slice(0, 160),
    pct100: /100\\s*%/.test(txt),
    safe: /an to\\u00e0n \\u0111\\u1ec3 \\u0111\\u0103ng/i.test(txt),
    hasFile: /21\\.mp4|100\\s*%/.test(txt),
    ds: [...document.querySelectorAll('[role="dialog"]')].map((d) => norm(d.innerText).slice(0, 200)),
    btns, eds,
    tail: norm(txt).slice(-400)
  });
})()`;

function findBtnExpr(testRegex, opts) {
  return `(() => {
    const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
    const list = [...document.querySelectorAll('[role="button"], button, [role="tab"]')].filter((e) => {
      const r = e.getBoundingClientRect();
      const t = norm(e.innerText) || norm(e.getAttribute('aria-label'));
      return r.width > 0 && r.height > 0 && (${testRegex}).test(t);
    });
    const el = list[${opts && opts.last ? 'list.length - 1' : '0'}];
    if (!el) return JSON.stringify({ err: 'NO_BTN' });
    const r = el.getBoundingClientRect();
    return JSON.stringify({ t: norm(el.innerText) || norm(el.getAttribute('aria-label')), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), dis: el.getAttribute('aria-disabled') === 'true' || el.disabled === true });
  })()`;
}

(async () => {
  const T0 = Date.now();
  const rawLog = console.log;
  console.log = (...a) => rawLog('+' + ((Date.now() - T0) / 1000).toFixed(1) + 's', ...a);

  if (!PAGE || !ASSET || !PORT) throw new Error('Dùng: node via-post-new.js --page 21 --asset <PAGE_ID> --port <cdp> [--publish]');
  if (!VIDEO || !fs.existsSync(VIDEO)) throw new Error('Không có video: ' + VIDEO);
  if (!CAPTION) throw new Error('Không có caption: ' + CAP_FILE);

  fs.mkdirSync(OUT, { recursive: true });
  console.log('=== POST NEW page ' + PAGE + ' | story ' + STORY + ' | asset ' + ASSET + ' | port ' + PORT + ' | caption ' + CAPTION.length + ' ký | video ' + path.basename(VIDEO) + ' (' + Math.round(fs.statSync(VIDEO).size / 1024 / 1024) + 'MB) ===');

  const conn = await G.connectNew(PORT, 'https://business.facebook.com/latest/posts?asset_id=' + ASSET);
  const stop = async (code) => {
    try { conn.close(); } catch (e) {}
    if (!KEEP) await conn.closeTab().catch(() => {});
    await G.sleep(500);
    process.exit(code);
  };

  try {
    await conn.rpc('Page.bringToFront', {}).catch(() => null);
    await G.sleep(9000);

    // đóng dialog onboarding nếu có
    await conn.evaluate(`(async () => {
      ${HELPERS}
      for (const d of [...document.querySelectorAll('[role="dialog"]')]) {
        const x = allBtns(d).find((o) => /^(đóng|close|fermer)$/i.test(o.t));
        if (x) { clickEl(x.e); await sleep(800); }
      }
      return 'ok';
    })()`);
    await G.sleep(1000);

    // 2) chờ nút "Tạo thước phim" xuất hiện (tối đa 40s; có page render chậm) → bấm → chờ composer
    const findMakeBtn = () => conn.evalJson(`(() => {
      const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
      const btns = [...document.querySelectorAll('[role="button"], button')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && /^tạo thước phim$/i.test(norm(e.innerText));
      });
      if (!btns.length) return JSON.stringify({ err: 'NO_BTN' });
      const vis = btns.find((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight && r.left >= 0 && r.left < window.innerWidth; }) || btns[0];
      const r = vis.getBoundingClientRect();
      return JSON.stringify({ ok: true, n: btns.length, y: Math.round(r.top), x: Math.round(r.left), w: Math.round(r.width) });
    })()`);

    let makeBtn = { err: 'NO_BTN' };
    for (let i = 0; i < 40; i++) {
      await conn.evaluate(`(async () => {
        ${HELPERS}
        for (const d of [...document.querySelectorAll('[role="dialog"]')]) {
          const x = allBtns(d).find((o) => /^(đóng|close|fermer)$/i.test(o.t));
          if (x) { clickEl(x.e); await sleep(250); }
        }
        return 'ok';
      })()`).catch(() => null);
      makeBtn = await findMakeBtn();
      if (!makeBtn.err) break;
      await G.sleep(1000);
    }
    console.log('1) nút "Tạo thước phim": ' + JSON.stringify(makeBtn));
    if (makeBtn.err) { console.log('DỪNG: không thấy nút Tạo thước phim sau 40s'); await conn.screenshot(path.join(OUT, DIV + '-fail-open.png')); await stop(2); }

    let st = null;
    let reached = false;
    for (let attempt = 0; attempt < 3 && !reached; attempt++) {
      const clickRes = await conn.evalJson(`(async () => {
        ${HELPERS}
        const btns = [...document.querySelectorAll('[role="button"], button')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && /^tạo thước phim$/i.test(norm(e.innerText));
        });
        const vis = btns.find((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < window.innerHeight && r.left >= 0 && r.left < window.innerWidth; }) || btns[0];
        if (!vis) return JSON.stringify({ err: 'NO_BTN' });
        clickEl(vis);
        await sleep(800);
        return JSON.stringify({ ok: true, n: btns.length });
      })()`);
      console.log('   bấm "Tạo thước phim" (lần ' + (attempt + 1) + '): ' + JSON.stringify(clickRes));
      if (clickRes.err) { await G.sleep(1500); continue; }
      for (let i = 0; i < 15; i++) {
        await G.sleep(1000);
        st = await conn.evalJson(STATE);
        if (st.url.indexOf('reels_composer') >= 0 && st.btns.some((b) => /^thêm video$/i.test(b.t))) { reached = true; break; }
      }
    }
    if (!reached) { console.log('DỪNG: không tới được reels_composer (url=' + (st ? st.url : '?') + ')'); await conn.screenshot(path.join(OUT, DIV + '-fail-composer.png')); await stop(2); }
    console.log('2) composer: ' + st.url.slice(0, 90));

    // 3) upload video: intercept file chooser + click chuột thật "Thêm video"
    await conn.rpc('Page.setInterceptFileChooserDialog', { enabled: true }).catch((e) => console.log('   intercept err', e.message));
    let chooser = null;
    conn.onEvent('Page.fileChooserOpened', (p) => { chooser = p; });
    const addBtn = await conn.evalJson(findBtnExpr('/^thêm video$/i'));
    if (addBtn.err) { console.log('DỪNG: không thấy nút Thêm video'); await conn.screenshot(path.join(OUT, DIV + '-fail-add.png')); await stop(3); }
    console.log('3) bấm "' + addBtn.t + '" @' + addBtn.x + ',' + addBtn.y + ' → chọn file ' + VIDEO);
    await conn.click(addBtn.x, addBtn.y);
    for (let i = 0; i < 12 && !chooser; i++) await G.sleep(1000);
    if (!chooser) { console.log('DỪNG: không có fileChooserOpened'); await conn.screenshot(path.join(OUT, DIV + '-fail-chooser.png')); await stop(3); }
    await conn.rpc('DOM.setFileInputFiles', { files: [VIDEO], backendNodeId: chooser.backendNodeId });
    console.log('   đã set file vào chooser (backendNodeId ' + chooser.backendNodeId + ')');

    // chờ upload 100%
    let uploaded = false;
    for (let i = 1; i <= 60; i++) {
      await G.sleep(3000);
      st = await conn.evalJson(STATE);
      const ti = st.btns.find((b) => /^tiếp$/i.test(b.t));
      if (i % 3 === 0 || st.pct100 || st.safe) console.log('   chờ upload ' + (i * 3) + 's: pct100=' + st.pct100 + ' safe=' + st.safe + ' Tiếp=' + (ti ? (ti.dis ? 'dis' : 'enabled') : '?'));
      if (st.pct100 && st.safe) { uploaded = true; break; }
    }
    if (!uploaded) { console.log('DỪNG: upload không xong (không thấy 100% + an toàn để đăng)'); await conn.screenshot(path.join(OUT, DIV + '-fail-upload.png')); await stop(4); }
    await G.sleep(1500);
    console.log('   upload XONG (100% + an toàn để đăng)');
    await conn.screenshot(path.join(OUT, DIV + '-uploaded.png'));

    // 4) nhập Mô tả (contenteditable)
    const focusRes = await conn.evalJson(`(() => {
      const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
      const eds = [...document.querySelectorAll('[contenteditable="true"]')].filter((e) => e.getBoundingClientRect().width > 0);
      const el = eds.find((e) => /viết vào ô hộp thoại|thêm văn bản vào bài viết|mô tả/i.test(norm(e.getAttribute('aria-label')) + ' ' + norm(e.getAttribute('data-placeholder')) + ' ' + norm(e.getAttribute('placeholder')))) || eds[0];
      if (!el) return JSON.stringify({ err: 'NO_EDITOR' });
      el.focus();
      el.scrollIntoView({ block: 'center' });
      return JSON.stringify({ aria: norm(el.getAttribute('aria-label')).slice(0, 80), before: (el.innerText || '').length });
    })()`);
    console.log('4) ô Mô tả: ' + JSON.stringify(focusRes));
    if (focusRes.err) { await conn.screenshot(path.join(OUT, DIV + '-fail-editor.png')); await stop(5); }
    await conn.rpc('Input.insertText', { text: CAPTION });
    await G.sleep(1500);
    let after = await conn.evalJson(`(() => {
      const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
      const eds = [...document.querySelectorAll('[contenteditable="true"]')].filter((e) => e.getBoundingClientRect().width > 0);
      const el = eds.find((e) => /viết vào ô hộp thoại|thêm văn bản vào bài viết|mô tả/i.test(norm(e.getAttribute('aria-label')) + ' ' + norm(e.getAttribute('data-placeholder')))) || eds[0];
      return el ? JSON.stringify({ len: (el.innerText || '').length, head: norm(el.innerText).slice(0, 80), tail: norm(el.innerText).slice(-80) }) : JSON.stringify({ err: 'NO_EDITOR_AFTER' });
    })()`);
    console.log('   sau khi chèn (Input.insertText): ' + JSON.stringify(after));
    // nếu chưa khớp độ dài → thử execCommand('insertText') trên editor
    if (after.len < CAPTION.length * 0.9) {
      console.log('   insertText chưa ăn → thử execCommand');
      const fb = await conn.evalJson(`(() => {
        const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
        const eds = [...document.querySelectorAll('[contenteditable="true"]')].filter((e) => e.getBoundingClientRect().width > 0);
        const el = eds.find((e) => /viết vào ô hộp thoại|thêm văn bản vào bài viết|mô tả/i.test(norm(e.getAttribute('aria-label')) + ' ' + norm(e.getAttribute('data-placeholder')))) || eds[0];
        const text = new TextDecoder().decode(Uint8Array.from(atob(${JSON.stringify(B64)}), (c) => c.charCodeAt(0)));
        el.focus();
        document.execCommand('selectAll', false, null);
        document.execCommand('insertText', false, text);
        return JSON.stringify({ len: (el.innerText || '').length });
      })()`);
      console.log('   execCommand: ' + JSON.stringify(fb));
      await G.sleep(1000);
      after = await conn.evalJson(`(() => {
        const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
        const eds = [...document.querySelectorAll('[contenteditable="true"]')].filter((e) => e.getBoundingClientRect().width > 0);
        const el = eds.find((e) => /viết vào ô hộp thoại|thêm văn bản vào bài viết|mô tả/i.test(norm(e.getAttribute('aria-label')) + ' ' + norm(e.getAttribute('data-placeholder')))) || eds[0];
        return el ? JSON.stringify({ len: (el.innerText || '').length, head: norm(el.innerText).slice(0, 80), tail: norm(el.innerText).slice(-80) }) : JSON.stringify({ err: 'NO_EDITOR_AFTER' });
      })()`);
      console.log('   sau execCommand: ' + JSON.stringify(after));
    }
    if (after.err || after.len < CAPTION.length * 0.9) { console.log('DỪNG: caption không vào ô mô tả'); await conn.screenshot(path.join(OUT, DIV + '-fail-caption.png')); await stop(6); }
    await conn.screenshot(path.join(OUT, DIV + '-caption.png'));

    // 6) Tiếp
    const nextBtn = async (label) => {
      const b = await conn.evalJson(findBtnExpr('/^(tiếp|suivant|next)$/i', { last: true }));
      if (b.err) { console.log('   KHÔNG thấy nút Tiếp ở bước ' + label); return false; }
      console.log('   bấm "' + b.t + '" @' + b.x + ',' + b.y + (b.dis ? ' (disabled)' : ''));
      await conn.click(b.x, b.y);
      return true;
    };
    console.log('5) Tiếp (bước Tạo)');
    if (!(await nextBtn('tao'))) { await conn.screenshot(path.join(OUT, DIV + '-fail-next1.png')); await stop(7); }
    await G.sleep(5000);
    st = await conn.evalJson(STATE);
    console.log('   sau Tiếp 1: btns=' + JSON.stringify(st.btns.map((b) => b.t).filter((t) => /tiếp|chia sẻ|chỉnh sửa|quay lại|hủy|đăng|xong|lưu/i.test(t))));
    await conn.screenshot(path.join(OUT, DIV + '-edit.png'));

    console.log('6) Tiếp (bước Chỉnh sửa)');
    if (!(await nextBtn('chinh-sua'))) { await conn.screenshot(path.join(OUT, DIV + '-fail-next2.png')); await stop(8); }
    await G.sleep(5000);
    st = await conn.evalJson(STATE);
    console.log('   sau Tiếp 2: url=' + st.url.slice(0, 90));
    console.log('   btns: ' + JSON.stringify(st.btns.filter((b) => /tiếp|chia sẻ|đăng|chỉnh sửa|quay lại|hủy|publish|share|stories|reels/i.test(b.t + ' ' + b.aria))));
    console.log('   dialogs: ' + JSON.stringify((st.ds || []).slice(0, 2)));
    console.log('   tail: ' + st.tail.slice(0, 260));
    await conn.screenshot(path.join(OUT, DIV + '-share.png'));

    if (!PUBLISH) {
      console.log('\n[CHUA DANG] Dừng ở tab Chia sẻ (chạy khô). Thêm --publish để bấm Chia sẻ.');
      await stop(0);
    }

    // 8) bấm nút "Chia sẻ" (nút xanh dưới cùng, không phải tab "Chia sẻ" / nút "Chia sẻ ngay")
    const pub = await conn.evalJson(`(() => {
      const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
      const list = [...document.querySelectorAll('[role="button"], button')].filter((e) => {
        const r = e.getBoundingClientRect();
        const t = norm(e.innerText) || norm(e.getAttribute('aria-label'));
        return r.width > 0 && r.height > 0 && /^(chia sẻ|đăng|đăng thước phim|publish)$/i.test(t);
      }).sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
      const el = list[0];
      if (!el) return JSON.stringify({ err: 'NO_BTN', labels: [...document.querySelectorAll('[role="button"], button')].map((e) => norm(e.innerText)).filter(Boolean).slice(0, 30) });
      const r = el.getBoundingClientRect();
      return JSON.stringify({ t: norm(el.innerText), x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), w: Math.round(r.width), top: Math.round(r.top) });
    })()`);
    if (pub.err) { console.log('DỪNG: không thấy nút Chia sẻ/Đăng: ' + JSON.stringify(pub.labels)); await conn.screenshot(path.join(OUT, DIV + '-fail-sharebtn.png')); await stop(9); }
    console.log('\n7) BẤM "' + pub.t + '" (1 lần) @' + pub.x + ',' + pub.y + ' (w=' + pub.w + ' top=' + pub.top + ')');
    await conn.click(pub.x, pub.y);
    await G.sleep(4000);
    st = await conn.evalJson(STATE);
    console.log('   sau khi bấm: url=' + st.url.slice(0, 100));
    console.log('   tail: ' + st.tail.slice(0, 200));
    await conn.screenshot(path.join(OUT, DIV + '-after-publish.png'));

    fs.writeFileSync(path.join(OUT, 'post-' + PAGE + '-done.json'), JSON.stringify({ page: PAGE, story: STORY, asset: ASSET, video: VIDEO, publishLabel: pub.t, at: new Date().toISOString() }, null, 1), 'utf8');
    console.log('\n=> DA DANG POST page ' + PAGE + ' (story ' + STORY + ')');
    await stop(0);
  } finally {
    try { conn.close(); } catch (e) {}
  }
})().catch((e) => { console.error('LOI: ' + e.message); process.exit(1); });
