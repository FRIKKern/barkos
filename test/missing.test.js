import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { SHARES, everything, lookEverywhere, without } from './help/everywhere.js';
import { comeIn, lend, set, until } from './help/lent.js';
import { open } from './stand-in/browser.js';

/**
 * Something may be missing, or not be what we expect, and the desk must stand all the same. The store mends what can be
 * mended and leaves out the rest (usable.js). The desk stands on what is left: it opens, and so does every window, every
 * menu and every answer in ⌘K, and where something is missing it says so in words a person would use.
 *
 * The desks where one thing is wrong at a time are in test/missing/. Here is what happens while somebody is looking, and what is said.
 */

const stock = (b, id) => b.text(`.tr[data-market="${id}"] [data-stock-now]`);

test('every kind of thing has its wrong values tried, in a file that is there', () => {
  assert.deepEqual(Object.values(SHARES).flat().sort(), [...new Set(everything().map(({ type }) => type))].sort());
  for (const share of Object.keys(SHARES)) assert.ok(existsSync(join(import.meta.dirname, 'missing', `${share}.test.js`)), share);
});

const lent = [];
after(() => lent.forEach((barkpark) => barkpark.close()));

test('a thing is deleted in front of you, and everything still opens', async () => {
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
  b.write('.rows input', '');
  await goes('ES');
  assert.equal(b.one('.rows input').value, '', 'also when she has wiped it out');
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
