import { enter } from './gate/enter.js';
import { start } from './start.js';
import { draftsIn, forgetful, isHalf } from './store/drafts.js';
import { kelvin } from './store/kelvin.js';
import { shared } from './store/lines.js';
import { MemoryStore } from './store/memory.js';
import { talkHere } from './talk/here.js';

/**
 * The desk in a browser. Which content it stands on is decided here and nowhere else.
 *
 * Usually that is the page's own memory, and all the windows of this browser share it, and BarkBot answers from it. For sign-in, tools/serve.js writes
 * the address of Barkpark in the page, and when the trial ends if there is one.
 */

/**
 * In the demo everything that has been done is gone with the last tab, and a page's words with it. What is only half written stays in the
 * tab when it is loaded again, and goes when the tab is closed: there is no Sign Out here to take it away.
 * @param {Window} window
 */
export function halfWritten(window) {
  let storage;
  try {
    storage = window.sessionStorage;
  } catch {} // closed to us, and the demo opens all the same
  const tab = { storage, locks: window.navigator.locks, person: 'you', window: crypto.randomUUID() };
  return (page) => (storage && isHalf(page) ? draftsIn({ ...tab, page }) : forgetful());
}

const inMemory = async ({ window, motion }) => {
  const channel = new window.BroadcastChannel('barkos');
  const me = { id: 'you', name: 'You' };
  const store = await shared({ locks: window.navigator.locks, channel, start: { docs: kelvin(), changes: [] } }, (line) => Object.assign(new MemoryStore({ line, me }), { began: kelvin() }));
  return { store, drafts: halfWritten(window), talk: talkHere(store, motion) };
};

/** @param {Window & typeof globalThis} window */
export async function openDesk(window) {
  const { document } = window;
  const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content');
  const site = meta('barkpark');
  const warning = document.querySelector('#unsupported');
  const common = [
    'Array.prototype.flat', 'Array.prototype.flatMap', 'String.prototype.normalize', 'Object.fromEntries', 'matchMedia',
    'Map.groupBy', 'Intl.Segmenter', 'crypto.randomUUID', 'navigator.locks.request', 'Object.hasOwn', 'Array.prototype.findLast',
    'Array.prototype.at', 'String.prototype.at', 'String.prototype.replaceAll', 'Promise.allSettled', 'queueMicrotask',
    'document.fonts.load', 'Image.prototype.decode', 'Element.prototype.replaceChildren', 'MutationObserver', 'requestAnimationFrame',
  ];
  const online = [
    'fetch', 'AbortController', 'AbortSignal.any', 'AbortSignal.timeout', 'TextEncoder', 'TextDecoderStream', 'BigInt.asUintN',
    'ReadableStream.prototype.pipeThrough', 'ReadableStream.prototype.getReader', 'localStorage', 'sessionStorage',
  ];
  try {
    const needs = common.concat(site ? online : ['BroadcastChannel']);
    const missing = needs.filter((name) => !name.split('.').reduce((part, key) => part?.[key], window));
    if (missing.length) {
      window.console.error('BarkOS needs', missing.join(', '));
      warning.hidden = false;
      return;
    }
    return await start({ window, element: document.querySelector('.desk'), open: site ? (room) => enter({ ...room, site, until: meta('until') }) : inMemory });
  } catch (error) {
    warning.textContent = 'BarkOS couldn’t open. Reload the page or try the latest version of Chrome.';
    warning.hidden = false;
    throw error;
  }
}
