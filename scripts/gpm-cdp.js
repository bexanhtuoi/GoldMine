const path = require('path');
const { execFileSync } = require('child_process');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function focusWindow(profileId) {
  if (!profileId) return false;

  try {
    const out = execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'focus-gpm-window.ps1'), '-ProfileId', profileId], { encoding: 'utf8' });
    return out.split(/\r?\n/).some((l) => l.indexOf('da dua len truoc') >= 0);
  } catch (e) {
    return false;
  }
}

async function listPages(port) {
  const res = await fetch('http://127.0.0.1:' + port + '/json/list');
  const list = await res.json();

  return (list || []).filter((t) => t.type === 'page');
}

async function connect(port, urlPart) {
  const pages = await listPages(port);
  const page = urlPart ? pages.find((t) => (t.url || '').indexOf(urlPart) >= 0) : pages[0];

  if (!page) throw new Error('khong thay tab' + (urlPart ? ' chua ' + urlPart : ' nao'));

  return attach(page);
}

// Tab moi cho MOI lan chay: tranh treo renderer khi tab cu con popup (07/12/2026)
async function connectNew(port, url) {
  const res = await fetch('http://127.0.0.1:' + port + '/json/new?' + encodeURIComponent(url), { method: 'PUT' });
  const page = await res.json();

  if (!page || !page.webSocketDebuggerUrl) throw new Error('khong tao duoc tab moi tren cong ' + port);

  const conn = await attach(page);

  conn.closeTab = async () => {
    try { await fetch('http://127.0.0.1:' + port + '/json/close/' + page.id); } catch (e) {}
  };

  return conn;
}

async function attach(page) {
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  const waiters = new Map();
  const eventHandlers = new Map();
  let seq = 1;

  const rpc = (method, params, timeout) => new Promise((resolve, reject) => {
    const id = seq++;
    waiters.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params: params || {} }));
    setTimeout(() => {
      if (waiters.has(id)) {
        waiters.delete(id);
        reject(new Error('timeout ' + method));
      }
    }, timeout || 180000);
  });

  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);

    if (m.method === 'Page.javascriptDialogOpening') {
      ws.send(JSON.stringify({ id: seq++, method: 'Page.handleJavaScriptDialog', params: { accept: true } }));
      return;
    }

    if (m.method && eventHandlers.has(m.method)) {
      try { eventHandlers.get(m.method)(m.params); } catch (e) {}
      return;
    }

    if (m.id && waiters.has(m.id)) {
      const w = waiters.get(m.id);
      waiters.delete(m.id);
      if (m.error) w.reject(new Error(JSON.stringify(m.error).slice(0, 140)));
      else w.resolve(m.result);
    }
  });

  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', () => reject(new Error('ws error')));
  });

  await rpc('Emulation.setFocusEmulationEnabled', { enabled: true }, 10000).catch(() => null);
  await rpc('Page.setWebLifecycleState', { state: 'active' }, 10000).catch(() => null);

  // Tu dong chap nhan hop thoai "Leave site?" / beforeunload khi popup con mo (07/12/2026)
  await rpc('Page.enable', {}, 10000).catch(() => null);

  const evaluate = async (expr) => {
    const r = await rpc('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, 240000);

    if (r && r.exceptionDetails) {
      const ex = r.exceptionDetails;
      throw new Error('page loi: ' + String((ex.exception && (ex.exception.description || ex.exception.value)) || ex.text).slice(0, 240));
    }

    return r && r.result ? r.result.value : undefined;
  };

  const evalJson = async (expr) => JSON.parse(await evaluate(expr));

  const click = async (x, y) => {
    await rpc('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await sleep(120);
    await rpc('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(90);
    await rpc('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };

  const hover = async (x, y) => {
    await rpc('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
    await sleep(250);
  };

  const key = async (k, code, vk) => {
    for (const type of ['keyDown', 'keyUp']) {
      await rpc('Input.dispatchKeyEvent', { type, key: k, code: code || k, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    }
  };

  const screenshot = async (file) => {
    const shot = await rpc('Page.captureScreenshot', { format: 'png' });
    require('fs').writeFileSync(file, Buffer.from(shot.data, 'base64'));

    return file;
  };

  const onEvent = (method, fn) => eventHandlers.set(method, fn);
  const offEvent = (method) => eventHandlers.delete(method);

  return { rpc, evaluate, evalJson, click, hover, key, screenshot, onEvent, offEvent, url: page.url, tabId: page.id, close: () => { try { ws.close(); } catch (e) {} } };
}

module.exports = { sleep, focusWindow, listPages, connect, connectNew, attach };
