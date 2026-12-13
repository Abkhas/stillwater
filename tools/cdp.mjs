// A tiny Chrome DevTools driver for playtesting: launches headless Chrome, evaluates JS in the
// page, dispatches real mouse and key input, and captures screenshots. Node 22+ only (global
// WebSocket, fetch).

import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// A free port per launch, so a leftover browser from an earlier run is never attached to.
function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

export async function launch(url, { port, width = 1280, height = 720 } = {}) {
  port = port ?? (await freePort());
  const profile = `${process.env.TEMP}/stillwater-cdp-${process.pid}-${port}`;
  const proc = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion',
    `--remote-debugging-port=${port}`, `--window-size=${width},${height}`,
    '--user-data-dir=' + profile, url,
  ], { stdio: 'ignore' });
  let targets = null;
  for (let tries = 0; tries < 60 && !targets; tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await response.json();
      targets = list.find((target) => target.type === 'page');
    } catch {
      // Chrome is still starting.
    }
  }
  if (!targets) throw new Error('Chrome did not start');
  const ws = new WebSocket(targets.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') {
      console.error('page error:', message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    } else if (message.method === 'Inspector.targetCrashed') {
      console.error('page crashed');
    } else if (message.method === 'Log.entryAdded') {
      console.error('page log:', message.params.entry.level, message.params.entry.text);
    }
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(JSON.stringify(message.error)));
      else resolve(message.result);
    }
  };
  function send(method, params = {}) {
    id += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP ${method} timed out`));
      }, 15000);
      pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.bringToFront');
  // A cold profile can return the target before the game page finishes loading.
  const origin = new URL(url).origin;
  for (let tries = 0; tries < 100; tries += 1) {
    try {
      const ready = await send('Runtime.evaluate', {
        expression: `document.readyState === 'complete' && location.origin === ${JSON.stringify(origin)}`,
        returnByValue: true,
      });
      if (ready.result.value) break;
    } catch {
      // The document is still swapping in.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'eval failed');
    return result.result.value;
  }
  async function mouse(type, x, y, buttons = 0) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  }
  async function click(x, y) {
    await mouse('mouseMoved', x, y);
    await mouse('mousePressed', x, y, 1);
    await mouse('mouseReleased', x, y, 0);
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  async function hold(x, y, ms) {
    await mouse('mouseMoved', x, y);
    await mouse('mousePressed', x, y, 1);
    await new Promise((resolve) => setTimeout(resolve, ms));
    await mouse('mouseReleased', x, y, 0);
  }
  async function key(keyName, code) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code, windowsVirtualKeyCode: code === 'Space' ? 32 : keyName.toUpperCase().charCodeAt(0) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code });
  }
  async function screenshot(path, { format = 'png', quality } = {}) {
    const { data } = await send('Page.captureScreenshot', { format, ...(quality ? { quality } : {}) });
    mkdirSync(path.substring(0, path.lastIndexOf('/')), { recursive: true });
    writeFileSync(path, Buffer.from(data, 'base64'));
  }
  async function wait(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
  function close() {
    ws.close();
    // Kill every Chrome process that uses this run's profile: the browser is orphaned when the
    // launcher exits, so its pid is not proc.pid by the time we get here.
    if (process.platform === 'win32') {
      spawnSync('powershell.exe', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${profile}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`], { stdio: 'ignore' });
    } else {
      proc.kill();
    }
  }
  return { send, evaluate, click, hold, key, screenshot, wait, close };
}
