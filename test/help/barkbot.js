import { onTopOf } from '../../src/store/edits.js';
import { kelvin } from '../../src/store/kelvin.js';
import { here } from '../../src/store/lines.js';
import { MemoryStore } from '../../src/store/memory.js';
import { Place } from '../../src/store/place.js';
import { talkHere } from '../../src/talk/here.js';
import { begin } from '../stand-in/browser.js';
import { takesTheClock } from './hand.js';
import { breath } from './pages.js';

/** BarkBot on a desk, and what somebody does there. */

export const WIN = '.win[data-file="barkbot"]';

/** A desk with BarkBot open, and its door. @param {any} [how] `door` is another door than the one in this page */
export async function sit({ address = '#write', door = talkHere, place = new Place({ docs: kelvin() }), isOpen = true, ...how } = {}) {
  let talk;
  const { browser: b, opened } = begin({ address, ...how }, async ({ motion }) => {
    const store = Object.assign(new MemoryStore({ line: here(place), me: { id: 'you', name: 'You' } }), { began: kelvin() });
    talk = door(store, motion);
    return { store, talk };
  });
  await opened;
  if (isOpen) b.desk.open('barkbot');
  const rest = async () => { for (let i = 0; i < 4; i++) await breath(), b.settle(); };
  await rest();
  return Object.assign(takesTheClock(b), { place, rest, talk });
}

export const field = (b) => b.one(`${WIN} textarea`);
export const put = (b, words) => b.write(`${WIN} textarea`, words);
export const ask = (b, words) => (field(b).focus(), put(b, words), b.press('Enter'));
export const cites = (b, type, box = b.one(WIN)) => box.querySelectorAll('.cite').filter(({ dataset }) => dataset.type === type);
export const stock = (b, box) => cites(b, 'market', box).find(({ dataset }) => dataset.id === 'GB' && dataset.field === 'stock');
export const restock = (b, units) => b.desk.commit({ label: 'Change stock', edits: [onTopOf(b.desk.content.one('market', 'GB'), { stock: units })] });
export const go = (b, id) => b.click(`${WIN} [data-talk="${id}"]`);
export const says = (one) => one.textContent.replace(/\s+/g, ' ').trim();

/** The conversation gets the room the field leaves, can't be rolled past its end, and tells of a roll in the next picture: as in a browser. Where something is in front of it, it has no height. */
export function rolls(b, isCovered = () => false) {
  const log = b.one(`${WIN} .log`);
  const room = () => 400 - 28 * b.all(`${WIN} .offers button`).length - 22 * field(b).value.split('\n').length;
  const end = () => 600 + log.textContent.length - room();
  let top = 0;
  Object.defineProperties(log, {
    clientHeight: { get: () => (isCovered() ? 0 : room()) },
    scrollHeight: { get: () => (isCovered() ? 0 : end() + room()) },
    scrollTop: { get: () => (top = Math.min(top, end())), set: (to) => (top = Math.max(0, Math.min(to, end()))) },
  });
  return { log, picture: () => b.fire(log, 'scroll'), fromEnd: () => end() - log.scrollTop };
}
