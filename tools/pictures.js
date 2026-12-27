/**
 * Takes the pictures in README.md anew, of the desk as it lies in this folder:
 *
 *   npm run pictures            into docs/pictures/
 *   npm run pictures -- <folder>
 *
 * It opens the desk in the Chrome you have, with no window, a profile of its own and no way out but to 127.0.0.1, and does
 * with the mouse and the keys what a person would. CHROME=/path names another browser.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { serve } from './serve.js';

const PLACES = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
const HOW = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--hide-scrollbars', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'];
const LONGEST = 20_000; // ms for a page to be ready
const [WIDTH, HEIGHT] = [1600, 1000];
const HEAVIEST = 1_000_000; // bytes, as in check.js

/** What must stand there before a picture is taken. If a word is missing, the README would say what isn't so. */
const WORDS = {
  '.win.document': ['Twelve of fourteen markets have the stock they need.', '2 not ready'],
  '.win.sheets': ['3,821', 'units missing in two markets'],
  '.win.sheets [data-market="IT"]': ['2,900', '100%', 'Ready'],
  '.note': ['Italy changed from 2,400 to 2,900', 'Undo'],
};
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

/** Starts the browser. @returns {Promise<{ address: string, stop(): Promise<void> }>} */
async function begin() {
  const program = process.env.CHROME ?? PLACES.find(existsSync);
  if (!program) throw new Error('Chrome isn’t where it usually is. CHROME=/path npm run pictures');
  const profile = mkdtempSync(join(tmpdir(), 'barkos-pictures-'));
  const chrome = spawn(program, [...HOW, `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((yes, no) => {
    let said = '';
    chrome.on('error', no);
    chrome.on('exit', (code) => no(new Error(`Chrome stopped with ${code}: ${said.slice(-400)}`)));
    chrome.stderr.on('data', (text) => {
      said += text;
      const [found] = /ws:\/\/\S+/.exec(said) ?? [];
      if (found) yes(found);
    });
  });
  const stop = async () => {
    const ended = new Promise((yes) => chrome.on('exit', yes));
    chrome.kill();
    await ended;
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  return { address, stop };
}

/** One line to the browser. @param {string} address */
async function talk(address) {
  const socket = new WebSocket(address);
  await new Promise((yes, no) => Object.assign(socket, { onopen: yes, onerror: no }));
  let count = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    if (!waiting.has(id)) return;
    const { yes, no } = waiting.get(id);
    waiting.delete(id);
    if (error) no(new Error(error.message));
    else yes(result);
  };
  return (method, params = {}, sessionId = undefined) =>
    new Promise((yes, no) => {
      waiting.set((count += 1), { yes, no });
      socket.send(JSON.stringify({ id: count, method, params, sessionId }));
    });
}

/** A hand on one page, that does what a person can. */
class Hand {
  /** @param {(method: string, params?: object) => Promise<any>} tell */
  constructor(tell) {
    this.tell = tell;
  }

  /** @param {string} js */
  async ask(js) {
    const { result, exceptionDetails: no } = await this.tell('Runtime.evaluate', { expression: js, returnByValue: true });
    if (no) throw new Error(`${js}: ${no.exception?.description ?? no.text}`);
    return result.value;
  }

  /** @param {string} js @param {string} what */
  async until(js, what) {
    for (const from = Date.now(); Date.now() - from < LONGEST; await wait(100)) if (await this.ask(js)) return;
    throw new Error(`it never happened: ${what}`);
  }

  mouse(type, [x, y], count) {
    return this.tell('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: count });
  }

  /** The middle of what is seen. @param {string} selector */
  async at(selector) {
    const box = await this.ask(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r && [r.x, r.y, r.width, r.height]; })()`);
    if (!box) throw new Error(`there is no ${selector}`);
    return [box[0] + box[2] / 2, box[1] + box[3] / 2];
  }

  move([x, y]) {
    return this.tell('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  }

  /** @param {string} selector */
  async pressTwice(selector) {
    const place = await this.at(selector);
    await this.move(place);
    for (const n of [1, 2]) {
      await this.mouse('mousePressed', place, n);
      await this.mouse('mouseReleased', place, n);
    }
    await wait(400);
  }

  /** @param {string} words */
  async write(words) {
    for (const letter of words) {
      await this.tell('Input.dispatchKeyEvent', { type: 'keyDown', key: letter, text: letter, unmodifiedText: letter });
      await this.tell('Input.dispatchKeyEvent', { type: 'keyUp', key: letter });
      await wait(20);
    }
  }

  async enter() {
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
    await this.tell('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key });
    await this.tell('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
    await wait(300);
  }
}

/** The page and the table side by side, and one number changed. The clock stands at the time in the content. @param {Hand} hand */
async function changeANumber(hand) {
  await hand.pressTwice('.win.sheets [data-market="IT"] [data-stock]');
  await hand.write('2900');
  await hand.enter();
  await hand.move([8, HEIGHT / 2]); // nothing is lit under it
  await wait(1200);
  for (const [selector, words] of Object.entries(WORDS)) {
    const says = await hand.ask(`document.querySelector(${JSON.stringify(selector)})?.innerText.replace(/\\s+/g, ' ')`);
    for (const word of words) if (!says?.includes(word)) throw new Error(`“${word}” isn’t in ${selector}, which says: ${says}`);
  }
}

const folder = resolve(process.argv[2] ?? join(import.meta.dirname, '../docs/pictures'));
mkdirSync(folder, { recursive: true });
const server = serve({ port: 0 });
await new Promise((yes) => server.listen(0, '127.0.0.1', () => yes(undefined)));
const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
const { address, stop } = await begin();
try {
  const call = await talk(address);
  for (const theme of ['light', 'dark']) {
    const { browserContextId } = await call('Target.createBrowserContext'); // nothing from the picture before
    const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    const hand = new Hand((method, params) => call(method, params, sessionId));
    await hand.tell('Page.enable');
    await hand.tell('Emulation.setFocusEmulationEnabled', { enabled: true });
    await hand.tell('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });
    await hand.tell('Page.navigate', { url: `http://127.0.0.1:${port}/?theme=${theme}&camera=1#beside` });
    await hand.until("document.documentElement.dataset.ready === '1'", 'the desk is ready');
    await wait(600);
    await changeANumber(hand);
    const { data } = await hand.tell('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    const picture = Buffer.from(data, 'base64');
    if (picture.length > HEAVIEST) throw new Error(`the picture weighs ${picture.length} bytes, and ${HEAVIEST} is the most`);
    writeFileSync(join(folder, `desk-${theme}.jpg`), picture);
    console.log(`desk-${theme}.jpg  ${Math.round(picture.length / 1000)} kB`);
    await call('Target.disposeBrowserContext', { browserContextId });
  }
} finally {
  server.close();
  await stop();
}
