import { enter } from './gate/enter.js';
import { start } from './start.js';
import { kelvin } from './store/kelvin.js';
import { shared } from './store/lines.js';
import { MemoryStore } from './store/memory.js';

/**
 * The desk in a browser. Which content it stands on is decided here and nowhere else.
 *
 * Usually that is the page's own memory, and all the windows of this browser share it. For sign-in, tools/serve.js writes
 * the address of Barkpark in the page, and when the trial ends if there is one.
 */

const inMemory = async () => {
  const channel = new BroadcastChannel('barkos');
  const me = { id: 'you', name: 'You' };
  return { store: await shared({ locks: navigator.locks, channel, start: { docs: kelvin(), changes: [] } }, (line) => new MemoryStore({ line, me })) };
};

const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.getAttribute('content');
const site = meta('barkpark');
await start({ window, element: document.querySelector('.desk'), open: site ? (room) => enter({ ...room, site, until: meta('until') }) : inMemory });
