import assert from 'node:assert/strict';
import { test } from 'node:test';
import { halfWritten } from '../src/main.js';
import { draftPages } from '../src/store/drafts.js';
import { kelvin } from '../src/store/kelvin.js';
import { here } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Place } from '../src/store/place.js';
import { talkHere } from '../src/talk/here.js';
import { ask, field, go, put } from './help/barkbot.js';
import { again, comeIn, lend, set, stock, until } from './help/lent.js';
import { TASKS, write } from './help/new-task.js';
import { breath } from './help/pages.js';
import { cell, row, writes } from './help/table.js';
import { begin } from './stand-in/browser.js';

/** A number in the table and a question to BarkBot are there when you come back, however the page went. And nothing is put in the table by itself. */

const FIELD = '.rows input';
const LINE = '.half';
const drafts = (b) => Object.keys(b.kept.local).filter((name) => /draft/.test(name));
const button = (b, words) => b.button(words, `${LINE} button`);

/** Nora has written half a number, and the page is gone in the same moment. */
async function left(number = '4300', meanwhile = async () => {}) {
  const park = await lend();
  const before = await comeIn(park, 'nora');
  const [was, units] = [stock(before), park.units()];
  writes(before, 'GB', number);
  await meanwhile(park);
  const b = await again(park, before);
  return { park, b, was, units };
}

test('a number is half written, and the tab is gone: the field opens with it, and says what is there now', async () => {
  const { park, b, was, units } = await left();
  assert.equal(b.one(FIELD).value, '4300');
  assert.equal(b.one(FIELD).closest('.tr').dataset.market, 'GB');
  assert.match(b.text(LINE), new RegExp(`^4,300 is not saved\\. The United Kingdom still says ${was}\\.`));
  assert.notEqual(b.document.activeElement, b.one(FIELD), 'the keys are nobody’s until somebody takes them');
  assert.equal(park.units(), units);
});

test('it is never put in the table by itself: not by a press somewhere else, another window, ⌘S or the page going again', async () => {
  const { park, b, units } = await left();
  b.command('s');
  b.tap(FIELD);
  b.one(FIELD).focus();
  b.command('s'); // also when the caret stands in it: she has not touched the number
  await breath();
  assert.equal(park.units(), units);
  assert.equal(b.one(FIELD).value, '4300');
  assert.match(b.text(LINE), /4,300 is not saved/);
  b.click(row(b, 'NO'));
  assert.ok(!b.has(FIELD), 'the field closes');
  assert.match(b.text(LINE), /4,300 is not saved/, 'and nobody forgets it');
  b.desk.open('launch');
  b.desk.open('markets');
  b.window.listeners.get('pagehide').forEach((tell) => tell({}));
  const later = await again(park, b);
  assert.equal(later.one(FIELD).value, '4300', 'and it is there once more');
  later.desk.windows.close('markets');
  later.settle();
  later.desk.open('markets');
  assert.equal(later.one(FIELD).value, '4300', 'also when the window has been closed');
  assert.equal(park.units(), units);
  assert.equal(later.has('.note'), false);
});

test('Enter uses it, and nothing is left in the browser', async () => {
  const { park, b } = await left();
  b.tap(FIELD);
  b.one(FIELD).focus();
  b.key('Enter');
  assert.equal(stock(b), '4,300');
  await until(b, () => park.units() === 4300, 'it is saved');
  assert.ok(!b.has(`${LINE} p`));
  assert.deepEqual(drafts(b), []);
});

test('so does the button, also when the field has closed, and the other one lets it go', async () => {
  const { park, b } = await left();
  b.click(row(b, 'NO'));
  b.click(button(b, /^Use 4,300$/));
  await until(b, () => park.units() === 4300, 'it is saved');
  assert.deepEqual([b.has(`${LINE} p`), drafts(b)], [false, []]);

  const other = await left();
  other.b.click(button(other.b, new RegExp(`^Keep ${other.was}$`)));
  assert.deepEqual([other.b.has(FIELD), other.b.has(`${LINE} p`), drafts(other.b)], [false, false, []]);
  assert.equal(other.park.units(), other.units);
});

test('Esc lets it go, and so it does while it is written the first time', async () => {
  const { park, b, units } = await left();
  b.one(FIELD).focus();
  b.key('Escape');
  assert.deepEqual([b.has(FIELD), b.has(`${LINE} p`), drafts(b)], [false, false, []]);
  writes(b, 'GB', '77');
  assert.equal(drafts(b).length, 1);
  b.key('Escape');
  assert.deepEqual(drafts(b), []);
  set(b, 'GB', 4400);
  assert.deepEqual(drafts(b), [], 'and nothing is left of what is saved');
  await until(b, () => park.units() === 4400, 'it is saved');
  assert.notEqual(units, 4400);
});

test('whoever goes on writing in it has a number like any other: a press somewhere else saves it', async () => {
  const { park, b } = await left();
  b.one(FIELD).focus();
  b.write(FIELD, '4350');
  assert.match(b.text(LINE), /^4,350 is not saved/);
  b.click(row(b, 'NO'));
  await until(b, () => park.units() === 4350, 'it is saved');
  assert.deepEqual([b.has(`${LINE} p`), drafts(b)], [false, []]);
});

test('Mateo has changed the number meanwhile: Nora sees his before she uses hers, and isn’t asked twice', async () => {
  const { park, b } = await left('4300', async (park) => {
    const mateo = await comeIn(park, 'mateo');
    set(mateo, 'GB', 5000);
    await until(mateo, () => park.units() === 5000, 'his is saved');
  });
  assert.match(b.text(LINE), /^4,300 is not saved\. The United Kingdom is 5,000 now\./);
  b.click(button(b, /^Use 4,300$/));
  await until(b, () => park.units() === 4300, 'hers is saved');
  assert.equal(b.has('.note.asks'), false);
});

test('Mateo changes it while hers is waiting for an answer: the line follows', async () => {
  const { park, b } = await left();
  const mateo = await comeIn(park, 'mateo');
  set(mateo, 'GB', 5000);
  await until(b, () => /is 5,000 now/.test(b.text(LINE)), 'she sees it');
  assert.equal(b.one(FIELD).value, '4300');
  set(mateo, 'GB', 4300);
  b.click(row(b, 'NO'));
  await until(b, () => !b.has(`${LINE} p`), 'he has saved the same, and there is nothing left to decide');
});

test('he changes it while her field is open, and she uses hers: the line has told her, so she isn’t asked', async () => {
  const { park, b } = await left();
  set(await comeIn(park, 'mateo'), 'GB', 5000);
  await until(b, () => /is 5,000 now/.test(b.text(LINE)), 'she sees it');
  b.one(FIELD).focus();
  b.key('Enter');
  await until(b, () => park.units() === 4300 || b.has('.note.asks'), 'hers is saved');
  assert.deepEqual([park.units(), b.has('.note.asks')], [4300, false]);
});

test('the one that was left is decided while another number is written: that one isn’t saved by the press', async () => {
  const { park, b, was } = await left();
  const units = park.units('DE');
  b.click(row(b, 'DE'));
  b.double(cell(b, 'DE'));
  b.write(FIELD, '9000');
  b.click(button(b, /^Keep /));
  assert.deepEqual([b.one(FIELD).closest('.tr').dataset.market, b.one(FIELD).value, b.has(`${LINE} button`)], ['DE', '9000', false]);
  await breath();
  assert.deepEqual([park.units('DE'), stock(b)], [units, was]);
  b.key('Escape');
});

test('the market is gone when she is back: it is said, with her number, and nothing is left', async () => {
  const { b } = await left('4300', (park) => park.announce(park.store.apply([{ delete: { type: 'osMarket', id: 'GB' } }]).events));
  assert.match(b.text('.note'), /^United Kingdom is gone, so 4,300 was not saved/);
  assert.deepEqual([b.has(FIELD), b.has(`${LINE} p`), drafts(b)], [false, false, []]);
});

test('the number in a tab that is open is that tab’s', async () => {
  const park = await lend();
  const one = await comeIn(park, 'nora');
  writes(one, 'GB', '4300');
  const two = await comeIn(park, 'nora', { kept: { ...one.kept, session: undefined } });
  assert.deepEqual([two.has(FIELD), two.has(`${LINE} p`)], [false, false]);
  assert.equal(one.one(FIELD).value, '4300');
  one.key('Enter');
  await until(one, () => park.units() === 4300, 'it is saved');
});

test('one number at a time: another market can be written in, and the one that was left waits', async () => {
  const { park, b } = await left();
  b.click(row(b, 'DE')); // the table is drawn anew when the field closes
  b.double(cell(b, 'DE'));
  assert.equal(b.one(FIELD).closest('.tr').dataset.market, 'DE');
  b.write(FIELD, '9000');
  b.key('Enter');
  await until(b, () => park.units('DE') === 9000, 'it is saved');
  assert.match(b.text(LINE), /^4,300 is not saved/);
  b.double(cell(b, 'GB'));
  assert.equal(b.one(FIELD).value, '4300', 'the field opens with it whenever it is opened');
});

test('what is half written is taken for no page', () => {
  const storage = { 'barkos draft nora launch 1': '', 'barkos draft nora half-written number 2': '', 'barkos draft nora half-written question 3': '' };
  assert.deepEqual([...draftPages(/** @type {any} */ (storage), 'nora')], ['launch']);
});

// ---------- BarkBot ----------

/** The demo, where BarkBot answers, in a tab that can be loaded again. */
async function demo(kept) {
  const { browser: b, opened } = begin({ address: '#write', kept }, async ({ window, motion }) => {
    const store = new MemoryStore({ line: here(new Place({ docs: kelvin() })), me: { id: 'you', name: 'You' } });
    return { store, talk: talkHere(store, motion), drafts: halfWritten(window) };
  });
  await opened;
  b.settle();
  b.desk.open('barkbot');
  return Object.assign(b, { kept: b.window.kept });
}
const reloaded = (b) => (b.window.navigator.locks.goes(), demo(b.kept));
const half = (b) => Object.keys(b.kept.session).filter((name) => /draft/.test(name));

test('half a question is there when the page is loaded again, in the conversation it was written in', async () => {
  const first = await demo();
  put(first, 'What about');
  go(first, 'left');
  put(first, 'Who has the most');
  const b = await reloaded(first);
  assert.equal(field(b).value, 'Who has the most', 'you are where you were');
  go(b, 'unblock');
  assert.equal(field(b).value, 'What about');
  assert.equal(b.all('.you').length > 0 && b.all('.you').some((one) => /What about/.test(one.textContent)), false, 'and it hasn’t been asked');
});

test('a question that is asked, or wiped out, is not half written any more', async () => {
  const b = await demo();
  put(b, 'Who has work');
  assert.equal(half(b).length, 1);
  ask(b, 'Who has work left?');
  assert.deepEqual(half(b), []);
  put(b, 'And');
  put(b, '');
  assert.deepEqual(half(b), []);
  assert.equal(field(await reloaded(b)).value, '');
});

test('in the demo nothing is left when the tab is closed, and half a number is there after a reload', async () => {
  const first = await demo();
  first.desk.open('markets');
  writes(first, 'GB', '4300');
  assert.deepEqual([half(first).length, Object.keys(first.kept.local)], [1, []]);
  const b = await reloaded(first);
  b.desk.open('markets');
  assert.equal(b.one(FIELD).value, '4300');
});

test('a task that is half written under the other name is on its line too, and lies in the browser once', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  b.desk.open('tasks');
  write(b, 'Call the pri');
  b.key('Escape');
  const { local } = b.kept;
  const [name] = drafts(b);
  local.setItem(name.replace('half-written task', 'new-task'), local.getItem(name));
  local.removeItem(name);
  assert.match(drafts(b).join(), /^barkos draft \S+ new-task \S+$/);
  const later = await again(park, b);
  later.desk.open('tasks');
  await until(later, () => /Call the pri/.test(later.text(`${TASKS} .tkn`)), 'her words are there');
  assert.match(drafts(later).join(), /^barkos draft \S+ half-written task \S+$/);
});
