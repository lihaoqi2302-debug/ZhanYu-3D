// dev/cdp.mjs — zero-dependency Chrome DevTools Protocol driver for 《斩域》 tests.
// ESM only; uses Node 24's built-in fetch / WebSocket (no npm packages).
//
// Quick start:
//   import { launch } from './dev/cdp.mjs';
//   const browser = await launch();                       // { port, width, height, headless, chromePath, args }
//   const page = await browser.newPage(url?);             // http(s)://, file:///, data:, about: or a local path
//   await page.setViewport(1280, 720, { dpr: 1, mobile: false, hasTouch: false });
//   await page.keyPress('KeyJ', { hold: 120 });
//   console.log(await page.eval('innerWidth'));
//   await page.screenshot('dev/shots/example.png');       // { clip? } is optional
//   console.log(page.consoleLogs());
//   await browser.close();
//
// API summary:
//   browser: newPage(url?), close()
//   page: goto(url, { waitMs = 500 }), reload(), eval(expression), screenshot(filePath, { clip? }),
//         keyPress(key, { hold = 0 }), keyDown(key), keyUp(key), typeText(text),
//         mouseClick(x, y, { button = 'left' }), mouseMove(x, y), mouseDown(x, y, { button }),
//         mouseUp(x, y, { button }), setViewport(width, height, { dpr = 1, mobile = false, hasTouch = false }),
//         touch(type, points), setCpuThrottle(rate), consoleLogs(), clearConsoleLogs(),
//         waitFor(expression, timeoutMs = 5000, interval = 100), close()
//
// Notes:
//  * Keys use KeyboardEvent.code names ("KeyJ", "Space", "Escape", "Enter", "Digit1", "ArrowLeft",
//    "KeyW", "ShiftLeft", ...); single lowercase letters/digits are accepted as a convenience.
//    Held modifier keys are tracked and sent as CDP modifiers (Alt=1, Ctrl=2, Meta=4, Shift=8).
//  * typeText() inserts text into the focused editable element via Input.insertText (fires input events).
//  * consoleLogs() returns up to the last 200 entries shaped as
//    { source: 'console' | 'exception' | 'log', type, text, timestamp, ... }. Console errors and
//    uncaught exceptions both have type 'error'; filter with entry.type === 'error'.
//  * touchEnd/touchCancel ignore supplied points because CDP requires an empty touchPoints list for
//    those events; Chrome releases all active touches. touchStart/touchMove require at least one point.
//  * setCpuThrottle(rate) calls CDP's Emulation.setCPUThrottlingRate (rate = 1 disables throttling).
//  * Call setViewport(..., { mobile: true, hasTouch: true }) before goto() if the page checks
//    "ontouchstart" in window during startup.
//  * screenshot() creates parent directories, writes a PNG and returns the absolute path written.
//  * goto() waits for the new document's load lifecycle event, then sleeps waitMs; reload() does the same.
//  * launch() reserves a free port on 127.0.0.1, stores its user-data-dir in a unique OS temp folder and
//    removes both the Chrome process and that folder in browser.close().

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LAUNCH_TIMEOUT_MS = 15000;
const LOAD_TIMEOUT_MS = 15000;
const MAX_CONSOLE_LOGS = 200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function chromeCandidates() {
  const env = process.env;
  const candidates = [];
  const add = (p) => {
    if (p) candidates.push(p);
  };

  add(env.CHROME_PATH);
  if (process.platform === 'win32') {
    const roots = [
      env.PROGRAMFILES,
      env['PROGRAMFILES(X86)'],
      env.LOCALAPPDATA,
      'C:\\Program Files',
      'C:\\Program Files (x86)',
    ];
    for (const root of roots) {
      if (!root) continue;
      add(path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      add(path.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
    }
  } else if (process.platform === 'darwin') {
    add('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    add('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
    add('/Applications/Chromium.app/Contents/MacOS/Chromium');
  } else {
    add('/usr/bin/google-chrome');
    add('/usr/bin/google-chrome-stable');
    add('/usr/bin/chromium');
    add('/usr/bin/chromium-browser');
    add('/snap/bin/chromium');
    add('/usr/bin/microsoft-edge');
  }
  return [...new Set(candidates)];
}

function resolveChrome(chromePath) {
  if (chromePath) {
    const executable = path.resolve(String(chromePath));
    if (!existsSync(executable)) {
      throw new Error(`Chrome executable not found at chromePath: ${executable}`);
    }
    return executable;
  }
  const found = chromeCandidates().find((candidate) => existsSync(candidate));
  if (!found) {
    throw new Error(
      'No Chrome/Edge executable found. Pass { chromePath } to launch(), set CHROME_PATH, ' +
        'or install Google Chrome. Tried: ' +
        chromeCandidates().join('; '),
    );
  }
  return found;
}

function checkPortAvailable(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        reject(
          new Error(
            `CDP port 127.0.0.1:${port} is already in use. Close the other browser/test or pass another { port }.`,
          ),
        );
      } else {
        reject(err);
      }
    });
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => {
      server.close(() => resolve());
    });
  });
}

function waitChildExit(child, state, ms) {
  if (state.exited || state.spawnError) return Promise.resolve(true);
  return new Promise((resolve) => {
    const onExit = () => {
      clearTimeout(timer);
      resolve(true);
    };
    const timer = setTimeout(() => {
      child.off('exit', onExit);
      resolve(Boolean(state.exited));
    }, ms);
    child.once('exit', onExit);
  });
}

async function terminateChild(child, state, { graceMs = 0, killMs = 1500 } = {}) {
  if (!child || state.exited || state.spawnError) return;
  if (graceMs > 0 && (await waitChildExit(child, state, graceMs))) return;
  try {
    child.kill();
  } catch {
    // ignore
  }
  if (await waitChildExit(child, state, killMs)) return;
  if (process.platform === 'win32' && child.pid) {
    try {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
    } catch {
      // ignore
    }
  } else {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
  await waitChildExit(child, state, 1500);
}

async function removeDir(dir) {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      await rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch {
      // retry below
    }
    if (!existsSync(dir)) return true;
    await sleep(150);
  }
  return !existsSync(dir);
}

// ---------------------------------------------------------------------------
// CDP transport
// ---------------------------------------------------------------------------

class CDPConnection {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this._ws = null;
    this._nextId = 1;
    this._pending = new Map();
    this._listeners = new Map(); // method -> Set<{ handler, sessionId }>
    this._closeHandlers = new Set();
    this.closed = false;
  }

  connect(timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(this.wsUrl);
      this._ws = ws;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new Error(`Timed out after ${timeoutMs}ms connecting to CDP WebSocket ${this.wsUrl}`));
      }, timeoutMs);

      ws.addEventListener('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      });

      ws.addEventListener('error', (event) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const detail = event?.message || event?.error?.message || 'WebSocket error';
        reject(new Error(`Failed to connect to CDP WebSocket ${this.wsUrl}: ${detail}`));
      });

      ws.addEventListener('close', (event) => {
        this._handleClose(event);
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(
            new Error(
              `CDP WebSocket closed before open (code ${event?.code ?? '?'}${event?.reason ? `: ${event.reason}` : ''})`,
            ),
          );
        }
      });

      ws.addEventListener('message', (event) => {
        const data = event.data;
        if (typeof data === 'string') {
          this._handleMessage(data);
        } else if (data && typeof data.text === 'function') {
          data
            .text()
            .then((text) => this._handleMessage(text))
            .catch(() => {});
        } else if (data instanceof ArrayBuffer) {
          this._handleMessage(Buffer.from(data).toString('utf8'));
        } else if (ArrayBuffer.isView(data)) {
          this._handleMessage(Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8'));
        } else if (data != null) {
          this._handleMessage(String(data));
        }
      });
    });
  }

  send(method, params = {}, sessionId = undefined) {
    if (this.closed || !this._ws || this._ws.readyState !== 1) {
      return Promise.reject(new Error(`CDP connection is not open (cannot send ${method})`));
    }
    const id = this._nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this._pending.set(id, { resolve, reject, method });
      try {
        this._ws.send(JSON.stringify(payload));
      } catch (err) {
        this._pending.delete(id);
        reject(err);
      }
    });
  }

  on(method, handler, sessionId = undefined) {
    let set = this._listeners.get(method);
    if (!set) {
      set = new Set();
      this._listeners.set(method, set);
    }
    const entry = { handler, sessionId };
    set.add(entry);
    return () => {
      set.delete(entry);
      if (set.size === 0) this._listeners.delete(method);
    };
  }

  onClose(handler) {
    this._closeHandlers.add(handler);
    return () => this._closeHandlers.delete(handler);
  }

  _handleMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (Object.prototype.hasOwnProperty.call(msg, 'id')) {
      const pending = this._pending.get(msg.id);
      if (!pending) return;
      this._pending.delete(msg.id);
      if (msg.error) {
        const detail = msg.error.message || 'Unknown CDP error';
        const data = msg.error.data ? ` — ${msg.error.data}` : '';
        const err = new Error(`CDP ${pending.method} failed: ${detail}${data} (code ${msg.error.code})`);
        err.code = msg.error.code;
        err.data = msg.error.data;
        err.cdp = msg.error;
        pending.reject(err);
      } else {
        pending.resolve(msg.result || {});
      }
      return;
    }

    if (msg.method) {
      const set = this._listeners.get(msg.method);
      if (!set) return;
      for (const entry of [...set]) {
        if (entry.sessionId !== undefined && entry.sessionId !== msg.sessionId) continue;
        try {
          entry.handler(msg.params || {}, msg.sessionId);
        } catch {
          // A broken event listener must never take down the CDP reader loop.
        }
      }
    }
  }

  _rejectPending(error) {
    const pending = [...this._pending.values()];
    this._pending.clear();
    for (const item of pending) item.reject(error);
  }

  _handleClose(event) {
    if (this.closed) return;
    this.closed = true;
    this._rejectPending(
      new Error(
        `CDP connection closed (code ${event?.code ?? '?'}${event?.reason ? `: ${event.reason}` : ''})`,
      ),
    );
    for (const handler of [...this._closeHandlers]) {
      try {
        handler(event);
      } catch {
        // ignore
      }
    }
  }

  close() {
    const ws = this._ws;
    if (!this.closed) {
      this.closed = true;
      this._rejectPending(new Error('CDP connection closed'));
    }
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Console formatting helpers
// ---------------------------------------------------------------------------

function previewPropertyText(prop) {
  if (!prop || typeof prop !== 'object') return String(prop);
  if (prop.type === 'string') return JSON.stringify(prop.value ?? '');
  if (prop.value !== undefined) return String(prop.value);
  if (prop.subtype === 'null') return 'null';
  return prop.description ?? prop.type ?? '?';
}

function formatRemoteObject(arg) {
  if (!arg || typeof arg !== 'object') return String(arg);
  switch (arg.type) {
    case 'string':
      return arg.value ?? '';
    case 'undefined':
      return 'undefined';
    case 'number':
    case 'boolean':
      if ('value' in arg) return String(arg.value);
      return arg.unserializableValue ?? arg.description ?? arg.type;
    case 'bigint':
      return arg.unserializableValue ?? arg.description ?? 'BigInt';
    case 'symbol':
      return arg.description ?? 'Symbol()';
    case 'function':
      return arg.description ?? 'function';
    case 'object':
      break;
    default:
      return arg.description ?? String(arg.value ?? arg.type ?? '');
  }
  if (arg.subtype === 'null') return 'null';
  if (arg.subtype === 'error') return arg.description ?? arg.className ?? 'Error';
  const preview = arg.preview;
  if (preview && Array.isArray(preview.properties)) {
    const props = preview.properties;
    const overflow = preview.overflow ? ', …' : '';
    if (preview.subtype === 'array') {
      return `[${props.map(previewPropertyText).join(', ')}${overflow}]`;
    }
    const body = props
      .map((prop, index) => `${prop.name ?? index}: ${previewPropertyText(prop)}`)
      .join(', ');
    return `${arg.className || 'Object'} {${body}${overflow}}`;
  }
  return arg.description ?? arg.className ?? 'Object';
}

// ---------------------------------------------------------------------------
// Keyboard definitions (US layout; values mirror KeyboardEvent.code names)
// ---------------------------------------------------------------------------

const KEY_DEFS = new Map();
const KEY_ALIASES = new Map([
  ['Esc', 'Escape'],
  ['Return', 'Enter'],
  ['Up', 'ArrowUp'],
  ['Down', 'ArrowDown'],
  ['Left', 'ArrowLeft'],
  ['Right', 'ArrowRight'],
  ['Del', 'Delete'],
  ['Shift', 'ShiftLeft'],
  ['Control', 'ControlLeft'],
  ['Ctrl', 'ControlLeft'],
  ['Alt', 'AltLeft'],
  ['Meta', 'MetaLeft'],
  ['Cmd', 'MetaLeft'],
  ['Win', 'MetaLeft'],
]);
const CHAR_TO_CODE = new Map();

function addKey(code, props) {
  KEY_DEFS.set(code, Object.freeze({ code, location: 0, ...props }));
}

function addPrintableKey(code, vk, key, shiftKey, extra = {}) {
  addKey(code, {
    key,
    vk,
    text: key,
    ...(shiftKey ? { shiftKey, shiftText: shiftKey } : {}),
    ...extra,
  });
}

for (let i = 0; i < 26; i++) {
  const lower = String.fromCharCode(97 + i);
  const upper = lower.toUpperCase();
  addKey(`Key${upper}`, {
    key: lower,
    vk: upper.charCodeAt(0),
    text: lower,
    shiftKey: upper,
    shiftText: upper,
  });
  CHAR_TO_CODE.set(lower, `Key${upper}`);
}

const DIGIT_SHIFT = { '1': '!', '2': '@', '3': '#', '4': '$', '5': '%', '6': '^', '7': '&', '8': '*', '9': '(', '0': ')' };
for (let d = 0; d <= 9; d++) {
  const ch = String(d);
  addKey(`Digit${d}`, { key: ch, vk: 48 + d, text: ch, shiftKey: DIGIT_SHIFT[ch], shiftText: DIGIT_SHIFT[ch] });
  addKey(`Numpad${d}`, { key: ch, vk: 96 + d, text: ch, location: 3, isKeypad: true });
  CHAR_TO_CODE.set(ch, `Digit${d}`);
}

// Letters/digits can also be passed as their lowercase character (for example 'j').
addKey('Space', { key: ' ', vk: 32, text: ' ' });
addPrintableKey('Backquote', 192, '`', '~');
addPrintableKey('Minus', 189, '-', '_');
addPrintableKey('Equal', 187, '=', '+');
addPrintableKey('BracketLeft', 219, '[', '{');
addPrintableKey('BracketRight', 221, ']', '}');
addPrintableKey('Backslash', 220, '\\', '|');
addPrintableKey('Semicolon', 186, ';', ':');
addPrintableKey('Quote', 222, "'", '"');
addPrintableKey('Comma', 188, ',', '<');
addPrintableKey('Period', 190, '.', '>');
addPrintableKey('Slash', 191, '/', '?');

for (const [code, ch] of [
  ['Space', ' '],
  ['Backquote', '`'],
  ['Minus', '-'],
  ['Equal', '='],
  ['BracketLeft', '['],
  ['BracketRight', ']'],
  ['Backslash', '\\'],
  ['Semicolon', ';'],
  ['Quote', "'"],
  ['Comma', ','],
  ['Period', '.'],
  ['Slash', '/'],
]) {
  CHAR_TO_CODE.set(ch, code);
}

addKey('Escape', { key: 'Escape', vk: 27 });
addKey('Enter', { key: 'Enter', vk: 13, text: '\r' });
addKey('Tab', { key: 'Tab', vk: 9 });
addKey('Backspace', { key: 'Backspace', vk: 8 });
addKey('Delete', { key: 'Delete', vk: 46 });
addKey('Insert', { key: 'Insert', vk: 45 });
addKey('ArrowLeft', { key: 'ArrowLeft', vk: 37 });
addKey('ArrowUp', { key: 'ArrowUp', vk: 38 });
addKey('ArrowRight', { key: 'ArrowRight', vk: 39 });
addKey('ArrowDown', { key: 'ArrowDown', vk: 40 });
addKey('Home', { key: 'Home', vk: 36 });
addKey('End', { key: 'End', vk: 35 });
addKey('PageUp', { key: 'PageUp', vk: 33 });
addKey('PageDown', { key: 'PageDown', vk: 34 });
addKey('ShiftLeft', { key: 'Shift', vk: 16, location: 1, modifierBit: 8 });
addKey('ShiftRight', { key: 'Shift', vk: 16, location: 2, modifierBit: 8 });
addKey('ControlLeft', { key: 'Control', vk: 17, location: 1, modifierBit: 2 });
addKey('ControlRight', { key: 'Control', vk: 17, location: 2, modifierBit: 2 });
addKey('AltLeft', { key: 'Alt', vk: 18, location: 1, modifierBit: 1 });
addKey('AltRight', { key: 'Alt', vk: 18, location: 2, modifierBit: 1 });
addKey('MetaLeft', { key: 'Meta', vk: 91, location: 1, modifierBit: 4 });
addKey('MetaRight', { key: 'Meta', vk: 92, location: 2, modifierBit: 4 });
addKey('CapsLock', { key: 'CapsLock', vk: 20 });
addKey('NumLock', { key: 'NumLock', vk: 144 });
addKey('ScrollLock', { key: 'ScrollLock', vk: 145 });
addKey('Pause', { key: 'Pause', vk: 19 });
addKey('PrintScreen', { key: 'PrintScreen', vk: 44 });
addKey('ContextMenu', { key: 'ContextMenu', vk: 93 });
for (let i = 1; i <= 12; i++) addKey(`F${i}`, { key: `F${i}`, vk: 111 + i });
addKey('NumpadMultiply', { key: '*', vk: 106, text: '*', location: 3, isKeypad: true });
addKey('NumpadAdd', { key: '+', vk: 107, text: '+', location: 3, isKeypad: true });
addKey('NumpadSubtract', { key: '-', vk: 109, text: '-', location: 3, isKeypad: true });
addKey('NumpadDecimal', { key: '.', vk: 110, text: '.', location: 3, isKeypad: true });
addKey('NumpadDivide', { key: '/', vk: 111, text: '/', location: 3, isKeypad: true });
addKey('NumpadEnter', { key: 'Enter', vk: 13, text: '\r', location: 3, isKeypad: true });

function resolveKeyDef(input) {
  if (typeof input !== 'string' || input.length === 0) {
    throw new TypeError('key must be a non-empty string such as "KeyJ", "Space", "Escape", "Digit1" or "ArrowLeft"');
  }
  const name = KEY_ALIASES.get(input) || input;
  const def = KEY_DEFS.get(name);
  if (def) return def;
  if (input.length === 1 && CHAR_TO_CODE.has(input)) return KEY_DEFS.get(CHAR_TO_CODE.get(input));
  throw new Error(
    `Unsupported key ${JSON.stringify(input)}. Use KeyboardEvent.code names such as "KeyJ", "Space", ` +
      '"Escape", "Enter", "Digit1", "ArrowLeft", "KeyW", "ShiftLeft".',
  );
}

function resolveKeyWithModifiers(def, modifiers) {
  const shift = (modifiers & 8) !== 0;
  const key = shift && def.shiftKey ? def.shiftKey : def.key;
  const text = shift && def.shiftText ? def.shiftText : def.text;
  return { ...def, key, text };
}

const BUTTON_BITS = Object.freeze({ left: 1, right: 2, middle: 4, back: 8, forward: 16 });

function resolveButton(button, fallback = 'left') {
  const value = button === undefined || button === null ? fallback : button;
  if (!Object.prototype.hasOwnProperty.call(BUTTON_BITS, value)) {
    throw new Error(`Unsupported mouse button ${JSON.stringify(value)}. Use "left", "right", "middle", "back" or "forward".`);
  }
  return value;
}

function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

// ---------------------------------------------------------------------------
// URL normalization
// ---------------------------------------------------------------------------

function normalizeUrl(url) {
  if (url instanceof URL) return url.href;
  if (typeof url !== 'string' || url.length === 0) {
    throw new TypeError('url must be a non-empty string or URL');
  }
  // Windows drive paths (C:\..., C:/...) and UNC paths are local files.
  if (/^[a-zA-Z]:[\\/]/.test(url) || url.startsWith('\\\\')) {
    return pathToFileURL(path.resolve(url)).href;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) return url;
  // Relative/absolute filesystem paths that exist are treated as local files.
  const local = path.resolve(url);
  if (existsSync(local)) return pathToFileURL(local).href;
  return url;
}

function navigationLoadTarget(result) {
  if (!result || result.isSameDocument || !result.frameId || !result.loaderId) return null;
  return {
    matches: (event) => event.frameId === result.frameId && event.loaderId === result.loaderId,
  };
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

class Page {
  constructor(browser, targetId, sessionId) {
    this._browser = browser;
    this._conn = browser._conn;
    this._targetId = targetId;
    this._sessionId = sessionId;
    this._closed = false;
    this._closeReason = '';
    this._offs = [];
    this._consoleLogs = [];
    this._pressedModifiers = new Set();
    this._mouseButtons = 0;
  }

  async _init() {
    this._offs.push(
      this._conn.on('Runtime.consoleAPICalled', (params) => this._onConsoleApi(params), this._sessionId),
    );
    this._offs.push(
      this._conn.on('Runtime.exceptionThrown', (params) => this._onExceptionThrown(params), this._sessionId),
    );
    this._offs.push(this._conn.on('Log.entryAdded', (params) => this._onLogEntry(params), this._sessionId));
    await this._send('Page.enable');
    await this._send('Page.setLifecycleEventsEnabled', { enabled: true });
    await this._send('Runtime.enable');
    await this._send('Log.enable');
  }

  _assertOpen() {
    if (this._closed) {
      throw new Error(`Page is closed${this._closeReason ? ` (${this._closeReason})` : ''}`);
    }
  }

  _send(method, params = {}) {
    this._assertOpen();
    return this._conn.send(method, params, this._sessionId);
  }

  _markClosed(reason = 'Page closed') {
    if (this._closed) return;
    this._closed = true;
    this._closeReason = reason;
    const offs = this._offs;
    this._offs = [];
    for (const off of offs) {
      try {
        off();
      } catch {
        // ignore
      }
    }
    this._browser._forgetPage(this);
  }

  // ---- navigation ---------------------------------------------------------

  async _runWithLoadWait(trigger, { label, waitMs = 0, getTarget = navigationLoadTarget }) {
    this._assertOpen();
    const loadEvents = [];
    let wake = null;
    const off = this._conn.on(
      'Page.lifecycleEvent',
      (event) => {
        if (event.name !== 'load') return;
        loadEvents.push(event);
        if (wake) wake();
      },
      this._sessionId,
    );
    let result;
    try {
      result = await trigger();
      if (result && result.errorText) throw new Error(`${label} failed: ${result.errorText}`);
      const target = getTarget ? getTarget(result) : null;
      if (target) {
        const timeoutMs = target.timeoutMs || LOAD_TIMEOUT_MS;
        if (!loadEvents.some(target.matches)) {
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
              wake = null;
              reject(new Error(`${label} timed out after ${timeoutMs}ms waiting for load`));
            }, timeoutMs);
            wake = () => {
              if (!loadEvents.some(target.matches)) return;
              clearTimeout(timer);
              wake = null;
              resolve();
            };
          });
        }
      }
    } finally {
      wake = null;
      off();
    }
    if (waitMs > 0) await sleep(waitMs);
    return result;
  }

  async goto(url, { waitMs = 500 } = {}) {
    this._assertOpen();
    const targetUrl = normalizeUrl(url);
    await this._runWithLoadWait(() => this._send('Page.navigate', { url: targetUrl }), {
      label: `Navigation to ${targetUrl}`,
      waitMs,
    });
  }

  async reload({ waitMs = 0 } = {}) {
    this._assertOpen();
    const { frameTree } = await this._send('Page.getFrameTree');
    const mainFrame = frameTree.frame;
    await this._runWithLoadWait(() => this._send('Page.reload'), {
      label: 'Reload',
      waitMs,
      getTarget: () => ({
        matches: (event) => event.frameId === mainFrame.id && event.loaderId !== mainFrame.loaderId,
      }),
    });
  }

  // ---- evaluation ---------------------------------------------------------

  async eval(expression) {
    this._assertOpen();
    if (typeof expression !== 'string') {
      throw new TypeError('eval(expression) expects a JavaScript expression string');
    }
    const response = await this._send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (response.exceptionDetails) {
      const details = response.exceptionDetails;
      const description =
        details.exception?.description ||
        (details.exception && 'value' in details.exception ? String(details.exception.value) : '') ||
        details.text ||
        'Unknown evaluation error';
      const err = new Error(`Evaluation failed: ${description}`);
      err.exceptionDetails = details;
      throw err;
    }
    const remote = response.result || {};
    if (remote.type === 'undefined') return undefined;
    if (Object.prototype.hasOwnProperty.call(remote, 'value')) return remote.value;
    if (Object.prototype.hasOwnProperty.call(remote, 'unserializableValue')) {
      switch (remote.unserializableValue) {
        case 'NaN':
          return NaN;
        case 'Infinity':
          return Infinity;
        case '-Infinity':
          return -Infinity;
        case '-0':
          return -0;
        default:
          return remote.unserializableValue;
      }
    }
    return undefined;
  }

  async waitFor(expression, timeoutMs = 5000, interval = 100) {
    this._assertOpen();
    if (typeof expression !== 'string' || expression.trim() === '') {
      throw new TypeError('waitFor(expression) expects a non-empty JavaScript expression string');
    }
    if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs < 0) {
      throw new TypeError('timeoutMs must be a non-negative finite number');
    }
    const step = typeof interval === 'number' && Number.isFinite(interval) && interval > 0 ? interval : 100;
    const deadline = Date.now() + timeoutMs;
    let lastError = null;
    for (;;) {
      try {
        const value = await this.eval(expression);
        lastError = null;
        if (value) return value;
      } catch (err) {
        if (this._closed) throw err;
        lastError = err;
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await sleep(Math.min(step, remaining));
    }
    const suffix = lastError ? ` (last error: ${lastError.message})` : '';
    throw new Error(`waitFor timed out after ${timeoutMs}ms: ${expression}${suffix}`);
  }

  // ---- screenshots --------------------------------------------------------

  async screenshot(filePath, { clip } = {}) {
    this._assertOpen();
    if (typeof filePath !== 'string' || filePath.length === 0) {
      throw new TypeError('screenshot(filePath) expects a non-empty file path string');
    }
    const absolutePath = path.resolve(filePath);
    const params = { format: 'png', fromSurface: true };
    if (clip) {
      for (const key of ['x', 'y', 'width', 'height']) {
        if (typeof clip[key] !== 'number' || !Number.isFinite(clip[key])) {
          throw new TypeError(`clip.${key} must be a finite number`);
        }
      }
      params.clip = { ...clip };
    }
    const { data } = await this._send('Page.captureScreenshot', params);
    if (!data) throw new Error('Page.captureScreenshot returned no image data');
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, Buffer.from(data, 'base64'));
    return absolutePath;
  }

  // ---- keyboard -----------------------------------------------------------

  _modifierMask() {
    let mask = 0;
    for (const code of this._pressedModifiers) {
      const def = KEY_DEFS.get(code);
      if (def?.modifierBit) mask |= def.modifierBit;
    }
    return mask;
  }

  async keyDown(key) {
    this._assertOpen();
    const base = resolveKeyDef(key);
    const modifiers = this._modifierMask();
    const def = resolveKeyWithModifiers(base, modifiers);
    const params = {
      type: def.text !== undefined ? 'keyDown' : 'rawKeyDown',
      modifiers,
      key: def.key,
      code: def.code,
      windowsVirtualKeyCode: def.vk,
      nativeVirtualKeyCode: def.vk,
      autoRepeat: false,
    };
    if (def.location) params.location = def.location;
    if (def.isKeypad) params.isKeypad = true;
    if (def.text !== undefined) {
      params.text = def.text;
      params.unmodifiedText = def.text;
    }
    await this._send('Input.dispatchKeyEvent', params);
    if (def.modifierBit) this._pressedModifiers.add(def.code);
  }

  async keyUp(key) {
    this._assertOpen();
    const base = resolveKeyDef(key);
    if (base.modifierBit) this._pressedModifiers.delete(base.code);
    const modifiers = this._modifierMask();
    const def = resolveKeyWithModifiers(base, modifiers);
    const params = {
      type: 'keyUp',
      modifiers,
      key: def.key,
      code: def.code,
      windowsVirtualKeyCode: def.vk,
      nativeVirtualKeyCode: def.vk,
    };
    if (def.location) params.location = def.location;
    if (def.isKeypad) params.isKeypad = true;
    await this._send('Input.dispatchKeyEvent', params);
  }

  async keyPress(key, { hold = 0 } = {}) {
    this._assertOpen();
    const holdMs = hold === undefined || hold === null ? 0 : Number(hold);
    if (!Number.isFinite(holdMs) || holdMs < 0) {
      throw new TypeError('hold must be a non-negative number of milliseconds');
    }
    resolveKeyDef(key); // validate before pressing anything
    await this.keyDown(key);
    try {
      if (holdMs > 0) await sleep(holdMs);
    } finally {
      await this.keyUp(key);
    }
  }

  async typeText(text) {
    this._assertOpen();
    const value = String(text);
    if (value.length === 0) return;
    await this._send('Input.insertText', { text: value });
  }

  // ---- mouse --------------------------------------------------------------

  async mouseMove(x, y) {
    this._assertOpen();
    assertFiniteNumber(x, 'x');
    assertFiniteNumber(y, 'y');
    await this._send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y,
      button: 'none',
      buttons: this._mouseButtons,
    });
  }

  async mouseDown(x, y, { button = 'left' } = {}) {
    this._assertOpen();
    assertFiniteNumber(x, 'x');
    assertFiniteNumber(y, 'y');
    const name = resolveButton(button);
    const buttons = this._mouseButtons | BUTTON_BITS[name];
    await this._send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x,
      y,
      button: name,
      buttons,
      clickCount: 1,
    });
    this._mouseButtons = buttons;
  }

  async mouseUp(x, y, { button = 'left' } = {}) {
    this._assertOpen();
    assertFiniteNumber(x, 'x');
    assertFiniteNumber(y, 'y');
    const name = resolveButton(button);
    const buttons = this._mouseButtons & ~BUTTON_BITS[name];
    await this._send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x,
      y,
      button: name,
      buttons,
      clickCount: 1,
    });
    this._mouseButtons = buttons;
  }

  async mouseClick(x, y, { button = 'left' } = {}) {
    this._assertOpen();
    const name = resolveButton(button);
    await this.mouseMove(x, y);
    await this.mouseDown(x, y, { button: name });
    await this.mouseUp(x, y, { button: name });
  }

  // ---- emulation ----------------------------------------------------------

  async setViewport(width, height, { dpr = 1, mobile = false, hasTouch = false } = {}) {
    this._assertOpen();
    if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
      throw new TypeError('setViewport(width, height) expects positive integer CSS pixel sizes');
    }
    if (typeof dpr !== 'number' || !Number.isFinite(dpr) || dpr <= 0) {
      throw new TypeError('dpr must be a positive finite number');
    }
    await this._send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: dpr,
      mobile: Boolean(mobile),
      screenWidth: width,
      screenHeight: height,
    });
    await this._send('Emulation.setTouchEmulationEnabled', {
      enabled: Boolean(hasTouch),
      maxTouchPoints: hasTouch ? 5 : 1,
    });
  }

  async touch(type, points = []) {
    this._assertOpen();
    const allowed = new Set(['touchStart', 'touchMove', 'touchEnd', 'touchCancel']);
    if (!allowed.has(type)) {
      throw new Error(`Unsupported touch type ${JSON.stringify(type)}. Use touchStart, touchMove, touchEnd or touchCancel.`);
    }
    if (!Array.isArray(points)) throw new TypeError('points must be an array of { x, y, id }');
    const endsTouch = type === 'touchEnd' || type === 'touchCancel';
    let touchPoints = [];
    if (!endsTouch) {
      if (points.length === 0) throw new Error(`${type} requires at least one touch point`);
      touchPoints = points.map((point, index) => {
        if (!point || typeof point !== 'object') {
          throw new TypeError('Each touch point must be an object like { x, y, id }');
        }
        assertFiniteNumber(point.x, `points[${index}].x`);
        assertFiniteNumber(point.y, `points[${index}].y`);
        const normalized = { x: point.x, y: point.y, id: point.id ?? index };
        for (const key of [
          'radiusX',
          'radiusY',
          'rotationAngle',
          'force',
          'tangentialPressure',
          'tiltX',
          'tiltY',
          'twist',
        ]) {
          if (point[key] !== undefined) normalized[key] = point[key];
        }
        return normalized;
      });
    }
    // CDP requires touchEnd/touchCancel to carry an empty touchPoints list;
    // Chrome releases all active touch points in response.
    await this._send('Input.dispatchTouchEvent', { type, touchPoints });
  }

  async setCpuThrottle(rate) {
    this._assertOpen();
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
      throw new TypeError('rate must be a positive finite number (use 1 to disable throttling)');
    }
    // The CDP method is spelled setCPUThrottlingRate (Puppeteer/Playwright use the same name).
    await this._send('Emulation.setCPUThrottlingRate', { rate });
  }

  // ---- console capture ----------------------------------------------------

  _recordLog(entry) {
    this._consoleLogs.push(entry);
    if (this._consoleLogs.length > MAX_CONSOLE_LOGS) {
      this._consoleLogs.splice(0, this._consoleLogs.length - MAX_CONSOLE_LOGS);
    }
  }

  _onConsoleApi(params) {
    const args = Array.isArray(params.args) ? params.args : [];
    this._recordLog({
      source: 'console',
      type: params.type || 'log',
      text: args.map(formatRemoteObject).join(' '),
      timestamp: params.timestamp,
    });
  }

  _onExceptionThrown(params) {
    const details = params.exceptionDetails || {};
    const exception = details.exception;
    let text = details.text || 'Uncaught exception';
    if (exception) {
      if (exception.description) {
        text = exception.description;
      } else if (Object.prototype.hasOwnProperty.call(exception, 'value')) {
        text = `${details.text ? `${details.text}: ` : ''}${exception.value}`;
      }
    }
    this._recordLog({
      source: 'exception',
      type: 'error',
      text: String(text),
      url: details.url || undefined,
      lineNumber: details.lineNumber,
      columnNumber: details.columnNumber,
      timestamp: params.timestamp,
    });
  }

  _onLogEntry(params) {
    const entry = params.entry || {};
    this._recordLog({
      source: 'log',
      type: entry.level || 'info',
      text: entry.text || '',
      url: entry.url || undefined,
      lineNumber: entry.lineNumber,
      timestamp: entry.timestamp,
    });
  }

  consoleLogs() {
    return this._consoleLogs.map((entry) => ({ ...entry }));
  }

  clearConsoleLogs() {
    this._consoleLogs.length = 0;
  }

  // ---- closing ------------------------------------------------------------

  async close() {
    if (this._closed) return;
    const targetId = this._targetId;
    this._markClosed('Page closed');
    if (!this._browser._closing && !this._browser._closed && !this._conn.closed) {
      try {
        await this._conn.send('Target.closeTarget', { targetId });
      } catch {
        // The target/browser may already be gone; close() is idempotent.
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Browser
// ---------------------------------------------------------------------------

class Browser {
  constructor({ child, childState, executable, userDataDir, port, width, height, headless, version, wsUrl, conn }) {
    this._child = child;
    this._childState = childState;
    this._executable = executable;
    this._userDataDir = userDataDir;
    this._conn = conn;
    this._pages = new Set();
    this._pagesBySession = new Map();
    this._pagesByTarget = new Map();
    this._closing = false;
    this._closed = false;
    this._closePromise = null;
    this._offs = [];

    this.pid = child.pid;
    this.port = port;
    this.width = width;
    this.height = height;
    this.headless = headless;
    this.chromePath = executable;
    this.userDataDir = userDataDir;
    this.wsUrl = wsUrl;
    this.version = version;

    this._offs.push(
      conn.on('Target.detachedFromTarget', ({ sessionId }) => {
        const page = this._pagesBySession.get(sessionId);
        if (page) page._markClosed('Target detached');
      }),
    );
    this._offs.push(
      conn.on('Target.targetDestroyed', ({ targetId }) => {
        const page = this._pagesByTarget.get(targetId);
        if (page) page._markClosed('Target destroyed');
      }),
    );
    this._offs.push(
      conn.onClose(() => {
        for (const page of [...this._pages]) page._markClosed('CDP connection closed');
      }),
    );
  }

  _forgetPage(page) {
    this._pages.delete(page);
    if (this._pagesBySession.get(page._sessionId) === page) this._pagesBySession.delete(page._sessionId);
    if (this._pagesByTarget.get(page._targetId) === page) this._pagesByTarget.delete(page._targetId);
  }

  async newPage(url) {
    if (this._closing || this._closed) throw new Error('Browser is closed');
    const { targetId } = await this._conn.send('Target.createTarget', { url: 'about:blank' });
    let sessionId;
    try {
      ({ sessionId } = await this._conn.send('Target.attachToTarget', { targetId, flatten: true }));
    } catch (err) {
      try {
        await this._conn.send('Target.closeTarget', { targetId });
      } catch {
        // ignore
      }
      throw new Error(`Failed to attach to new page target: ${err.message}`);
    }
    const page = new Page(this, targetId, sessionId);
    this._pages.add(page);
    this._pagesBySession.set(sessionId, page);
    this._pagesByTarget.set(targetId, page);
    try {
      await page._init();
      if (url !== undefined && url !== null) await page.goto(url);
      return page;
    } catch (err) {
      try {
        await page.close();
      } catch {
        // ignore
      }
      throw err;
    }
  }

  close() {
    if (!this._closePromise) this._closePromise = this._closeImpl();
    return this._closePromise;
  }

  async _closeImpl() {
    this._closing = true;
    for (const page of [...this._pages]) page._markClosed('Browser closed');

    if (!this._conn.closed) {
      try {
        await withTimeout(this._conn.send('Browser.close'), 1500, 'Browser.close timed out');
      } catch {
        // Browser.close often closes the WebSocket without replying; that is fine.
      }
    }
    this._conn.close();
    for (const off of this._offs) {
      try {
        off();
      } catch {
        // ignore
      }
    }
    this._offs = [];

    await terminateChild(this._child, this._childState, { graceMs: 3000, killMs: 1500 });
    await removeDir(this._userDataDir);
    this._closed = true;
    this._closing = false;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Launch a local Chrome/Edge with remote debugging enabled and return a browser handle.
 *
 * @param {object} [opts]
 * @param {number} [opts.port=9333] remote debugging port (must be free on 127.0.0.1)
 * @param {number} [opts.width=1280]
 * @param {number} [opts.height=720]
 * @param {boolean} [opts.headless=true]
 * @param {string} [opts.chromePath] explicit Chrome/Edge executable
 * @param {string[]} [opts.args] extra Chrome flags appended to the defaults
 */
export async function launch(opts = {}) {
  const {
    port = 9333,
    width = 1280,
    height = 720,
    headless = true,
    chromePath,
    args = [],
  } = opts || {};

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`port must be an integer between 1 and 65535 (received ${port})`);
  }
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(height) || height <= 0) {
    throw new Error('width and height must be positive integers');
  }
  if (!Array.isArray(args)) throw new TypeError('opts.args must be an array of strings');

  const executable = resolveChrome(chromePath);
  await checkPortAvailable(port);
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'zy-cdp-'));

  const chromeArgs = [
    ...(headless ? ['--headless=new'] : []),
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--hide-scrollbars',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`,
    '--allow-file-access-from-files',
    ...args.map(String),
    'about:blank',
  ];

  const childState = { exited: null, spawnError: null };
  let stderrTail = '';
  let child;
  let conn;

  try {
    child = spawn(executable, chromeArgs, {
      stdio: ['ignore', 'ignore', 'pipe'],
      windowsHide: true,
    });
    child.stderr?.setEncoding?.('utf8');
    child.stderr?.on('data', (chunk) => {
      stderrTail = (stderrTail + chunk).slice(-4000);
    });
    child.on('error', (err) => {
      childState.spawnError = err;
    });
    child.on('exit', (code, signal) => {
      childState.exited = { code, signal };
    });

    const versionUrl = `http://127.0.0.1:${port}/json/version`;
    const deadline = Date.now() + LAUNCH_TIMEOUT_MS;
    let version = null;

    while (Date.now() < deadline) {
      if (childState.spawnError) {
        throw new Error(`Failed to spawn browser ${executable}: ${childState.spawnError.message}`);
      }
      if (childState.exited) {
        const { code, signal } = childState.exited;
        throw new Error(
          `Browser exited before DevTools became ready (code ${code}, signal ${signal}).` +
            (stderrTail.trim() ? `\n--- browser stderr ---\n${stderrTail.trim()}` : ''),
        );
      }
      try {
        const remaining = Math.max(250, Math.min(1500, deadline - Date.now()));
        const response = await fetch(versionUrl, { signal: AbortSignal.timeout(remaining) });
        if (response.ok) {
          const data = await response.json();
          if (data && data.webSocketDebuggerUrl) {
            version = data;
            break;
          }
        }
      } catch {
        // Chrome is still starting up; poll again.
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await sleep(Math.min(100, remaining));
    }

    if (!version) {
      throw new Error(
        `Timed out after ${LAUNCH_TIMEOUT_MS / 1000}s waiting for Chrome DevTools at ${versionUrl}.` +
          (childState.exited ? ' Browser process already exited.' : '') +
          (stderrTail.trim() ? `\n--- browser stderr ---\n${stderrTail.trim()}` : ''),
      );
    }

    const wsUrlObj = new URL(version.webSocketDebuggerUrl);
    if (wsUrlObj.hostname === 'localhost') wsUrlObj.hostname = '127.0.0.1';
    const wsUrl = wsUrlObj.href;

    conn = new CDPConnection(wsUrl);
    await conn.connect(10000);

    return new Browser({
      child,
      childState,
      executable,
      userDataDir,
      port,
      width,
      height,
      headless,
      version,
      wsUrl,
      conn,
    });
  } catch (err) {
    try {
      conn?.close();
    } catch {
      // ignore
    }
    await terminateChild(child, childState, { graceMs: 0, killMs: 1000 });
    await removeDir(userDataDir);
    throw err;
  }
}

// ES module default export is provided as a convenience in addition to the named export.
export default launch;

// A tiny usage hint when this file is executed directly (for example: node dev/cdp.mjs).
const isDirectRun = (() => {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const a = path.resolve(entry);
    const b = fileURLToPath(import.meta.url);
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  console.log('dev/cdp.mjs — zero-dependency Chrome DevTools Protocol driver.');
  console.log('Import it from an ESM script:');
  console.log("  import { launch } from './dev/cdp.mjs';");
  console.log('  const browser = await launch({ port: 9333, width: 1280, height: 720 });');
  console.log("  const page = await browser.newPage('file:///.../index.html');");
  console.log("  await page.setViewport(1280, 720); await page.keyPress('KeyJ', { hold: 100 });");
  console.log('  await browser.close();');
}
