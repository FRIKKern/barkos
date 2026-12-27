import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './stand-in/browser.js';

/** What the desk says stands on free ground: never on a window, on the Dock or on each other. Where there is none, it waits in the menu bar. */

const LONG = { says: 'You, in another window, changed the United Kingdom to 6,300 after you. Undo would bring back 2,900.', choices: [{ text: 'Keep 6,300' }, { text: 'Use 2,900' }] };
const NOTE = ['Scout: the February batch covers it, with 1,300 left over', { text: 'Move 1,700 units' }];
const at = (note) => note.dataset.at;
/** Also those on their way out. */
const all = (b) => b.element.querySelectorAll('.note');
const asks = (b, key, run) => b.desk.notes.ask(key, () => ({ says: `About ${key}?`, choices: [{ text: 'Fine', run }] }));
const question = (b) => b.one('.note.asks');
const said = (b) => b.one('.note:not(.asks)');
const box = (one) => one.getBoundingClientRect();
const isApart = (one, other) => one.right <= other.left || one.left >= other.right || one.bottom <= other.top || one.top >= other.bottom;
function check(b, when = 'at rest') {
  const { w, h } = b.desk.size;
  const half = parseFloat(b.one('.dock').style.width) / 2 + 16;
  const lying = b.all('.win').filter(({ style }) => style.display !== 'none').map(box);
  const standing = all(b).filter((note) => at(note) !== 'bar');
  for (const note of standing) {
    const [one, others] = [box(note), standing.filter((other) => other !== note).map(box)];
    assert.ok(one.left >= 16 && one.right <= w - 16 && one.top >= 32 && one.bottom <= h, `${when}: ${at(note)} is outside the screen`);
    for (const other of [{ left: w / 2 - half, right: w / 2 + half, top: h - 76, bottom: h }, ...lying, ...others]) assert.ok(isApart(one, other), `${when}: ${at(note)} lies on something`);
  }
  assert.equal(b.all('.told').length, all(b).length - standing.length, `${when}: what waits has its words in the menu bar`);
}
/** Until all is at rest, and in every picture on the way nothing lies on anything else. */
function watch(b) {
  for (let i = 0; i < 20; i++) {
    assert.equal(new Set(all(b).map(at)).size, all(b).length, `in picture ${i} two of them have the same place`);
    b.frame();
  }
  b.settle();
  check(b);
}
/** With a finger, by the title bar or an edge. */
function pull(b, id, grip, down) {
  const one = b.win(id).querySelector(grip);
  const from = b.middle(one);
  b.fire(one, 'pointerdown', from);
  for (const type of ['pointermove', 'pointerup']) b.fire(one, type, { ...from, clientY: from.clientY + down });
  b.settle();
}

test('a question lies over no window, and not on what was said before it', async () => {
  const b = await open('#write');
  for (const before of [() => {}, () => b.desk.notes.say('Something was done')]) {
    before();
    watch(b);
    asks(b, 'one');
    watch(b);
    b.click(b.button(/^Fine$/, '.note.asks button'));
    assert.equal(b.has('.note.asks'), false);
  }
});

test('what is said while a question waits stands clear of it, and neither moves afterwards', async () => {
  const b = await open('#write');
  asks(b, 'one');
  watch(b);
  const one = question(b);
  b.desk.notes.say('Something was done');
  watch(b);
  const note = said(b);
  assert.ok(question(b) === one);
  const place = at(note);
  b.tap(b.button(/^Fine$/, '.note.asks button'));
  watch(b);
  assert.ok(said(b) === note && at(note) === place, 'answered, and the note stays where it is');
  asks(b, 'two');
  watch(b);
  assert.ok(said(b) === note && at(note) === place, 'and it isn’t in the way of the next one');
  b.tap(b.button(/^Fine$/, '.note.asks button'));
  b.settle();
  b.desk.notes.say('Something else was done');
  watch(b);
  assert.equal(at(said(b)), 'over', 'with no question the gap is free');
});

test('a question that comes as a note goes, or after another one, is alone in its place from the first picture', async () => {
  const b = await open('#write');
  b.desk.notes.say('Something was done');
  watch(b);
  b.desk.notes.clear();
  asks(b, 'one', () => b.desk.notes.say('That was the answer'));
  asks(b, 'two');
  watch(b);
  b.tap(b.button(/^Fine$/, '.note.asks button'));
  watch(b);
  assert.match(question(b).textContent, /About two/);
  assert.equal(said(b).textContent, 'That was the answer');
});

for (const [w, h] of [[1000, 600], [1093, 504], [1200, 720], [1280, 800], [1366, 630], [1600, 1000]])
  test(`at ${w} × ${h} the longest question and a note cover nothing, wherever you put the window in front`, async () => {
    for (const scene of ['#desk', '#beside', '#write'])
      for (const grip of ['[data-drag]', '[data-edge="s"]']) {
        const b = await open(scene, { size: { w, h } });
        b.desk.notes.say(...NOTE);
        b.desk.notes.ask('long', () => LONG);
        watch(b);
        const { id, frame } = b.desk.windows.front();
        const { y } = frame.place;
        pull(b, id, grip, h);
        assert.equal(frame.place.y, grip === '[data-drag]' ? h - 48 : y, 'it stands where you put it');
        check(b, `${scene} ${grip}`);
      }
  });

test('a message on either side leaves room for five icons in the Dock', async () => {
  const b = await open('#beside', { size: { w: 1093, h: 504 } });
  b.desk.notes.say(...NOTE);
  b.desk.notes.ask('long', () => LONG);
  assert.deepEqual([at(said(b)), at(question(b))], ['right', 'left']);
  const middle = b.desk.size.w / 2;
  for (const width of [232, 288]) {
    assert.ok(box(said(b)).left >= middle + width / 2 + 16);
    assert.ok(box(question(b)).right <= middle - width / 2 - 16);
  }
});

test('where the windows have it all, its words wait in the menu bar, and a press brings all of it', async () => {
  const b = await open('#desk', { size: { w: 1000, h: 600 } });
  const sign = () => b.button(/About one/, '.told');
  const isOpen = () => question(b).classList.contains('open');
  pull(b, 'markets', '[data-edge="s"]', 600);
  b.desk.notes.say(...NOTE);
  let answers = 0;
  asks(b, 'one', () => answers++);
  assert.deepEqual(all(b).map(at), ['bar', 'bar']);
  b.click(sign());
  assert.ok(isOpen() && b.fire(question(b), 'mousedown').prevented, 'or the browser would take the caret away');
  b.key('Escape');
  assert.ok(!isOpen());
  sign().focus();
  b.key('Enter');
  assert.ok(isOpen() && b.document.activeElement.matches('.asks button'));
  b.command('k');
  b.settle();
  assert.ok(b.has('.cmd input'));
  b.key('Escape');
  assert.ok(!b.has('.cmd input') && isOpen() && b.document.activeElement.matches('.asks button'));
  b.key('Enter');
  assert.deepEqual([answers, b.all('.told').length], [1, 1]);
  b.desk.windows.hide(() => true);
  b.desk.notes.say('Done');
  b.desk.notes.ask('long', () => LONG);
  assert.equal(at(said(b)), 'over', 'hidden windows are in nobody’s way');
  check(b, 'beside a short note');
});

test('it gives way to what you lay on it, and otherwise stays, also when its words change', async () => {
  const b = await open('#write');
  b.desk.notes.say('Something was done');
  asks(b, 'one');
  watch(b);
  b.desk.notes.clear();
  b.settle();
  b.desk.notes.ask('one', () => ({ says: 'Other words', choices: [{ text: 'Fine' }] }));
  b.desk.notes.say('Something was done');
  assert.deepEqual([at(said(b)), at(question(b))], ['over', 'right']);
  b.desk.windows.fill('launch');
  watch(b);
  assert.deepEqual([at(said(b)), at(question(b))], ['left', 'right']);
});

test('a screen that gets lower, and one that is too narrow', async () => {
  const b = await open('#beside', { size: { w: 1280, h: 1000 } });
  asks(b, 'one');
  assert.equal(at(question(b)), 'over');
  b.window.innerHeight = b.document.view.h = 950;
  for (const resize of b.window.listeners.get('resize')) resize();
  b.run(200);
  assert.equal(at(question(b)), 'right');
  const c = await open('#desk', { size: { w: 600, h: 800 } });
  c.desk.notes.say(...NOTE);
  assert.deepEqual([at(said(c)), c.has('.told')], ['over', false], 'no room in the menu bar either: it is said where it always was');
});

for (const how of ['title bar', 'answer']) test(`after a message read with the keys, the ${how} gives them to the window in front`, async () => {
  const b = await open('#desk', { size: { w: 1000, h: 600 } });
  pull(b, 'markets', '[data-edge="s"]', 600);
  asks(b, 'one');
  b.button(/About one/, '.told').focus();
  b.key('Enter');
  assert.ok(b.document.activeElement.matches('.asks button'));
  if (how === 'answer') b.key('Enter');
  else b.tap(b.win('markets').querySelector('.title'));
  assert.ok(b.document.activeElement === b.one('.rows'));
});

test('a question that leaves the menu bar no longer takes Escape', async () => {
  const b = await open('#desk', { size: { w: 1000, h: 600 } });
  pull(b, 'markets', '[data-edge="s"]', 600);
  asks(b, 'one');
  b.click(b.button(/About one/, '.told'));
  assert.ok(question(b).classList.contains('open'));
  b.desk.windows.hide(() => true);
  b.desk.notes.ask('one', () => ({ says: 'Other words', choices: [{ text: 'Fine' }] }));
  assert.equal(at(question(b)), 'over');
  assert.ok(!b.press('Escape').stopped);
});
