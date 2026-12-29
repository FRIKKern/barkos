import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The Chrome you have, with no window, a profile of its own and no way out but to 127.0.0.1, and a hand on what it shows. */

const PLACES = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
const HOW = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync', '--hide-scrollbars', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'];
const LONGEST = 20_000; // ms for something to happen

export const wait = (ms) => new Promise((go) => setTimeout(go, ms));

/** Starts the browser. @returns {Promise<{ page(address: string, size?: { width: number, height: number, sharp: number }): Promise<Hand>, stop(): Promise<void> }>} */
export async function begin() {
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
  const call = await talk(address);
  return {
    /** A page that knows nothing of the pages before it. */
    async page(address, size) {
      const { browserContextId } = await call('Target.createBrowserContext');
      const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
      const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
      const hand = new Hand((method, params) => call(method, params, sessionId), () => call('Target.disposeBrowserContext', { browserContextId }));
      await hand.tell('Page.enable');
      await hand.tell('Emulation.setFocusEmulationEnabled', { enabled: true });
      if (size) await hand.tell('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: size.sharp, mobile: false });
      await hand.tell('Page.navigate', { url: address });
      await hand.until("document.readyState === 'complete' && location.protocol === 'http:'", `${address} opens`);
      return hand;
    },
    async stop() {
      const ended = new Promise((yes) => chrome.on('exit', yes));
      chrome.kill();
      await ended;
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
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
export class Hand {
  /** @param {(method: string, params?: object) => Promise<any>} tell @param {() => Promise<any>} close */
  constructor(tell, close) {
    this.tell = tell;
    this.close = close;
  }

  /** @param {string} js */
  async ask(js) {
    const { result, exceptionDetails: no } = await this.tell('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
    if (no) throw new Error(`${js.slice(0, 200)}: ${no.exception?.description ?? no.text}`);
    return result.value;
  }

  /** Calls a function in the page. @param {string} name @param {any[]} given */
  call(name, ...given) {
    return this.ask(`${name}(${given.map((one) => JSON.stringify(one)).join(', ')})`);
  }

  /** @param {string} js @param {string} what */
  async until(js, what) {
    for (const from = Date.now(); Date.now() - from < LONGEST; await wait(100)) if (await this.ask(js)) return;
    throw new Error(`it never happened: ${what}`);
  }

  /** @param {string} selector @returns {Promise<{ x: number, y: number }>} */
  async middle(selector) {
    const place = await this.ask(`(() => { const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (!place) throw new Error(`there is no ${selector}`);
    return place;
  }

  /** @param {{ x: number, y: number }} place */
  move(place) {
    return this.tell('Input.dispatchMouseEvent', { type: 'mouseMoved', ...place });
  }

  /** Presses in the middle of what is seen, and takes the pointer away, so nothing is lit under it. @param {string} selector @param {(on: 'over' | 'down' | 'up') => Promise<void>} [see] called while the pointer is over it, while it is pressed and when it is let go @param {number} [times] */
  async press(selector, see = async () => {}, times = 1) {
    const place = await this.middle(selector);
    await this.move(place);
    await see('over');
    for (let clickCount = 1; clickCount <= times; clickCount++) {
      await this.tell('Input.dispatchMouseEvent', { type: 'mousePressed', ...place, button: 'left', buttons: 1, clickCount });
      await see('down');
      await this.tell('Input.dispatchMouseEvent', { type: 'mouseReleased', ...place, button: 'left', buttons: 0, clickCount });
      await see('up');
    }
    await this.move({ x: 4, y: 400 });
  }

  /** @param {string} letter */
  async type(letter) {
    await this.tell('Input.dispatchKeyEvent', { type: 'keyDown', key: letter, text: letter, unmodifiedText: letter });
    await this.tell('Input.dispatchKeyEvent', { type: 'keyUp', key: letter });
  }

  async enter() {
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 };
    await this.tell('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key });
    await this.tell('Input.dispatchKeyEvent', { type: 'keyUp', ...key });
  }

  /** What is seen. @param {{ format: 'png' | 'jpeg', quality?: number }} how @returns {Promise<string>} in base64 */
  async look(how) {
    return (await this.tell('Page.captureScreenshot', how)).data;
  }
}
