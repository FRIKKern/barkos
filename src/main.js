import { enter } from './gate/enter.js';
import { start } from './start.js';
import { kelvin } from './store/kelvin.js';
import { shared } from './store/lines.js';
import { MemoryStore } from './store/memory.js';

/**
 * The desk in a browser. Which content it stands on is decided here and nowhere else.
 *
 * Usually that is the page's own memory, and all the windows of this browser share it. The server of the trial writes in the
 * page where its Barkpark is (tools/serve.js), and then the way goes through signing in.
 */

const inMemory = async () => {
  const channel = new BroadcastChannel('barkos');
  const me = { id: 'you', name: 'You' };
  return { store: await shared({ locks: navigator.locks, channel, start: { docs: kelvin(), changes: [] } }, (line) => new MemoryStore({ line, me })) };
};

const site = document.querySelector('meta[name="barkpark"]')?.getAttribute('content');
await start({ window, element: document.querySelector('.desk'), open: site ? (room) => enter({ ...room, site }) : inMemory });
