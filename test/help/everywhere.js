/**
 * A desk where something is missing or isn't what we expect, looked at everywhere. Used by test/missing.test.js, which says why,
 * and by those in test/missing/. They are many hundred desks, so they are shared between files that can run at the same time.
 */
import { NEEDS, usable } from '../../src/store/barkpark/usable.js';
import { kelvin } from '../../src/store/kelvin.js';
import { Place } from '../../src/store/place.js';
import { open } from '../stand-in/browser.js';

/** Which kinds of things each file in test/missing/ puts wrong values in. Together they are all of them, and missing.test.js sees to that. */
export const SHARES = {
  people: ['person'],
  files: ['workspace', 'file'],
  work: ['task', 'decision', 'picture'],
  words: ['market', 'page', 'passage'],
};

const WRONG = [undefined, null, 7, -1, 99, 'something', '', {}, [null], { file: 7 }, { file: 'something' }, true, 'constructor'];
/** What a program says when it has nothing to say. */
const NONSENSE = /undefined|NaN|Infinity|\[object|\bnull\b/;
const MARKETS = ['DE', 'GB']; // one the desk knows by name, and one it doesn't

const passage = (id, place, text, from = '') => ({ type: 'passage', id, page: 'launch', place, kind: 'p', from, text, gone: false });
/** Kelvin, and two paragraphs somebody has written: one of their own, and one over a sentence of the content. */
export const everything = () => [...kelvin(), passage('note', 8001000, 'A note.'), passage('launch-what', 7000000, 'We wait.', 'what')];
export const isTried = ({ type, id }) => type !== 'market' || MARKETS.includes(id);
export const without = (...gone) => everything().filter(({ type, id }) => !gone.includes(type) && !gone.includes(`${type} ${id}`));

/** Every field of everything, with each wrong value in it that the store lets through. */
function* broken() {
  const docs = everything();
  for (const doc of docs.filter(isTried)) {
    const seen = new Set([JSON.stringify(usable(doc))]);
    for (const field of Object.keys(NEEDS[doc.type]))
      for (const value of WRONG) {
        const shown = usable({ ...doc, [field]: value });
        if (!shown || seen.has(JSON.stringify(shown))) continue;
        seen.add(JSON.stringify(shown));
        yield { type: doc.type, what: `${doc.type} ${doc.id} with ${field} ${JSON.stringify(shown[field])}`, docs: docs.map((one) => (one === doc ? shown : one)) };
      }
  }
}

/** Opens everything there is to open, and gives back what was wrong with it. */
export function lookEverywhere(b) {
  const wrong = [];
  const look = (where, run, box = b.element) => {
    if (wrong.length) return; // what is broken once is broken all over, and once is enough to hear of it
    try {
      run();
      const seen = box.innerHTML;
      const nonsense = seen.match(NONSENSE);
      if (nonsense) wrong.push(`${where}: it says “${seen.slice(Math.max(0, nonsense.index - 60), nonsense.index + 30)}”`);
    } catch (fault) {
      wrong.push(`${where}: ${fault.message}`);
    }
  };
  look('at first', () => {});
  for (const { id, title } of b.desk.files()) look(`the window ${title}`, () => b.desk.open(id));
  for (const { id } of b.desk.viewers) look(`seen as ${id}`, () => b.desk.viewAs(id));
  look('seen as yourself again', () => b.desk.viewAs(b.desk.me));
  b.settle();
  for (const name of ['File', 'Edit', 'View', 'Window']) look(`the menu ${name}`, () => b.desk.menus.show(name));
  b.desk.menus.show(null);
  for (const words of ['', 'uk', 'scout', 'view', 'share', 'units', 'approve', 'tasks'])
    look(`⌘K, “${words}”`, () => {
      b.ask(words);
      for (const [i] of b.all('.o').entries()) look(`⌘K, “${words}”, line ${i}`, () => b.desk.palette.choose(i), b.desk.palette.element);
    }, b.desk.palette.element);
  look('⌘K, left again', () => b.key('Escape'));
  return wrong;
}

/** @param {any[]} docs @param {string} [scene] */
export async function whatIsWrong(docs, scene = '#desk') {
  try {
    return lookEverywhere(await open(scene, { place: new Place({ docs }) }));
  } catch (fault) {
    return [`it doesn’t open: ${fault.message}`];
  }
}

/** Puts every wrong value in every field of the things in one share. Every second desk of them all has the page in front. @param {keyof typeof SHARES} share */
export async function withWrongFields(share) {
  const wrong = [];
  let tried = 0;
  for (const [i, { type, what, docs }] of [...broken()].entries()) {
    if (!SHARES[share].includes(type)) continue;
    tried += 1;
    wrong.push(...(await whatIsWrong(docs, i % 2 ? '#write' : '#desk')).map((one) => `${what}: ${one}`));
  }
  return { tried, wrong };
}
