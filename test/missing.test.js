import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { NEEDS, usable } from '../src/store/barkpark/usable.js';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { comeIn, lend, set, until } from './help/lent.js';
import { open } from './stand-in/browser.js';

/**
 * Something may be missing, or not be what we expect, and the desk must stand all the same. The store mends what can be
 * mended and leaves out the rest (usable.js). The desk stands on what is left: it opens, and so does every window, every
 * menu and every answer in ⌘K, and where something is missing it says so in words a person would use.
 */

const WRONG = [undefined, null, 7, -1, 99, 'something', '', {}, [null], { file: 7 }, { file: 'something' }, true, 'constructor'];
/** What a program says when it has nothing to say. */
const NONSENSE = /undefined|NaN|Infinity|\[object|\bnull\b/;
const MARKETS = ['DE', 'GB']; // one the desk knows by name, and one it doesn't

const stock = (b, id) => b.text(`.tr[data-market="${id}"] [data-stock-now]`);
const passage = (id, place, text, from = '') => ({ type: 'passage', id, page: 'launch', place, kind: 'p', from, text, gone: false });
/** Kelvin, and two paragraphs somebody has written: one of their own, and one over a sentence of the content. */
const everything = () => [...kelvin(), passage('note', 8001000, 'A note.'), passage('launch-what', 7000000, 'We wait.', 'what')];
const isTried = ({ type, id }) => type !== 'market' || MARKETS.includes(id);
const without = (...gone) => everything().filter(({ type, id }) => !gone.includes(type) && !gone.includes(`${type} ${id}`));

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
        yield { what: `${doc.type} ${doc.id} with ${field} ${JSON.stringify(shown[field])}`, docs: docs.map((one) => (one === doc ? shown : one)) };
      }
  }
}

/** Opens everything there is to open, and gives back what was wrong with it. */
function lookEverywhere(b) {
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
async function whatIsWrong(docs, scene = '#desk') {
  try {
    return lookEverywhere(await open(scene, { place: new Place({ docs }) }));
  } catch (fault) {
    return [`it doesn’t open: ${fault.message}`];
  }
}

test('whatever stands in one field of one thing, the desk opens, and so does everything on it', async () => {
  const wrong = [];
  let tried = 0;
  for (const { what, docs } of broken()) {
    tried += 1;
    wrong.push(...(await whatIsWrong(docs, tried % 2 ? '#desk' : '#write')).map((one) => `${what}: ${one}`));
  }
  assert.ok(tried > 200, `only ${tried} desks were tried`);
  assert.deepEqual(wrong, []);
});

test('whatever is deleted, one thing or all of a kind, the same is true', async () => {
  const wrong = [];
  const docs = everything();
  for (const gone of [...new Set(docs.map(({ type }) => type)), ...docs.filter(isTried).map(({ type, id }) => `${type} ${id}`)])
    for (const scene of ['#desk', '#write', '#command']) wrong.push(...(await whatIsWrong(without(gone), scene)).map((one) => `without ${gone}, ${scene}: ${one}`));
  assert.deepEqual(wrong, []);
});

test('whatever it is called, also by a word that means something to the program', async () => {
  const wrong = [];
  const docs = everything();
  for (const id of ['constructor', '__proto__', 'title', 'lead', 'headline'])
    for (const doc of new Map(docs.map((one) => [one.type, one])).values())
      for (const scene of ['#desk', '#write', '#command']) wrong.push(...(await whatIsWrong([...docs, { ...doc, id }], scene)).map((one) => `a ${doc.type} called ${id}, ${scene}: ${one}`));
  assert.deepEqual(wrong, []);
});

const lent = [];
after(() => lent.forEach((barkpark) => barkpark.close()));

test('and when it is deleted in front of you', async () => {
  const wrong = [];
  for (const [type, id, isOver] of [
    ['osTask', 'check', (b) => !b.has('.tk1[data-task="check"]')],
    ['osMarket', 'GB', (b) => !b.has('.tr[data-market="GB"]')],
    ['osDecision', 'february', (b) => /The decision is gone/.test(b.text('.decide'))],
    ['osPicture', 'still', (b) => /The picture is gone/.test(b.text('.under'))],
    ['osPerson', 'aiko', (b) => !b.desk.content.one('person', 'aiko')],
    ['osFile', 'markets', (b) => !b.desk.content.one('file', 'markets')],
  ]) {
    const barkpark = await lend();
    const b = await comeIn(barkpark, 'nora');
    for (const file of ['launch', 'still', 'tasks', 'markets']) b.desk.open(file);
    b.settle();
    await barkpark.announce(barkpark.store.apply([{ delete: { type, id } }]).events);
    await until(b, () => isOver(b), `the desk without ${id}`);
    b.settle();
    wrong.push(...lookEverywhere(b).map((one) => `${id}: ${one}`));
  }
  assert.deepEqual(wrong, []);
});

test('a market is deleted while somebody writes a number', async () => {
  const barkpark = await lend();
  const b = await comeIn(barkpark, 'nora');
  b.desk.open('markets');
  b.settle();
  const goes = async (id) => {
    await barkpark.announce(barkpark.store.apply([{ delete: { type: 'osMarket', id } }]).events);
    const has = new Set();
    await until(b, () => (has.add(b.document.activeElement.tag), !b.has(`.tr[data-market="${id}"]`)), `the table without ${id}`);
    b.settle();
    return [...has];
  };
  b.double('.tr[data-market="FR"] [data-stock]');
  b.write('.rows input', '57');
  assert.deepEqual(await goes('DE'), ['input'], 'the keys go where they went, all the way');
  assert.equal(b.one('.rows input').value, '57', 'another one: what is half written stands');
  assert.equal(b.document.activeElement, b.one('.rows input'), 'and the next letter goes on where it was');
  await goes('FR');
  assert.equal(b.has('.rows input'), false, 'this one: there is nothing to write in');
  assert.match(b.text('.notes'), /France is gone, so your number was not saved/);
  set(b, 'IT', 2500);
  assert.equal(stock(b, 'IT'), '2,500', 'and the table can be worked in');
});

test('a task that an older desk left as running is open, and nothing says that it runs', async () => {
  const docs = kelvin().map((doc) => (doc.id === 'check' ? { ...doc, state: 'running' } : doc));
  const b = await open('#write', { place: new Place({ docs }) });
  assert.match(b.text('.todo'), /^Open5.*Check stock against orders/);
  assert.doesNotMatch(b.element.textContent, /running|checked/i);
  b.click(b.button(/^Check stock/, '.tk1'));
  assert.match(b.text('.todo'), /^Open4.*Done3/);
});

test('a window says what is missing in it, and nothing more', async () => {
  const says = async (gone, where) => {
    const b = await open('#write', { place: new Place({ docs: without(gone) }) });
    b.desk.open('markets');
    b.settle();
    return b.text(where);
  };
  assert.equal(await says('page launch', '.win.document .app'), 'The page is gone');
  assert.equal(await says('decision february', '.decide'), 'The decision is gone');
  assert.equal(await says('market GB', '.decide'), 'The market it is about is gone');
  assert.equal(await says('picture still', '.under'), 'The picture is gone');
  assert.equal(await says('task approve', '.under'), 'The task is gone');
  assert.match(await says('person aiko', '.under'), /Waiting for Somebody/);
  assert.match(await says('person you', '.todo'), /1,700 unitsYou/);
});

test('what leads to a file that is gone says so, and nothing opens', async () => {
  const b = await open('#write', { place: new Place({ docs: without('file markets') }) });
  assert.equal(b.win('markets'), undefined);
  b.ask('mateo');
  b.press('Enter');
  b.settle();
  assert.match(b.text('.notes'), /That file is gone/);
  assert.equal(b.win('markets'), undefined);
});

test('a decision whose task is gone can still be made', async () => {
  const b = await open('#write', { place: new Place({ docs: without('task decide') }) });
  b.click(b.button(/^Move 1,700/, '.decide button'));
  assert.match(b.text('.decide'), /Decided by you/);
  assert.equal(b.desk.content.one('market', 'GB').stock, 7900);
});
