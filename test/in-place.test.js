import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { PICTURE } from './help/clockwork.js';
import { open } from './stand-in/browser.js';

/** Whatever was done to a window, in the end it is there, whole and within reach. */

const box = (one) => one.getBoundingClientRect();
const act = (b, file, name) => b.tap(b.win(file).querySelector(`[data-window-act="${name}"]`));
const front = (b) => b.desk.windows.front()?.id;
const sees = (b) => b.all('.win').filter((one) => one.style.display !== 'none').sort((one, other) => one.style.zIndex - other.style.zIndex).map((one) => one.dataset.file).join(' ');

// ---------- an app that was hidden ----------

/** Three tables, so that one app has several windows. */
const table = (id, title, order) => ({ type: 'file', id, order, kind: 'sheet', title, people: [] });
async function tables() {
  const b = await open('#write', { place: new Place({ docs: [...kelvin(), table('second', 'Second table', 20), table('third', 'Third table', 21)] }) });
  for (const id of ['markets', 'second', 'third']) b.desk.open(id);
  b.settle();
  return b;
}
const icon = (b) => b.button(/^Sheets/, '.di');
/** The line with these words in the menu over the icon, or nothing. */
function line(b, words) {
  const at = { ...b.middle(icon(b)), button: 2 };
  b.fire(icon(b), 'pointerdown', at);
  b.fire(icon(b), 'pointerup', at);
  return b.all('.menu:not(.leaving) button').find((one) => one.textContent === words);
}

for (const [how, shows] of Object.entries({ 'Show in the Dock’s menu': (b) => b.tap(line(b, 'Show')), 'a press on the icon': (b) => b.tap(icon(b)) }))
  test(`${how} shows a hidden window also when its app is in front, and you stay in the window you were in`, async () => {
    const b = await tables();
    b.desk.windows.hide(({ id }) => id === 'second');
    assert.equal(sees(b), 'still tasks launch markets third');
    shows(b);
    b.settle();
    assert.equal(sees(b), 'still tasks launch markets second third');
    assert.equal(front(b), 'third');
    assert.equal(b.document.activeElement.closest('.win')?.dataset.file, 'third', 'and so do the keys');
  });

test('a file that is opened while its app is hidden brings the others forth', async () => {
  const b = await tables();
  act(b, 'third', 'close');
  act(b, 'second', 'away');
  b.settle();
  b.tap(line(b, 'Hide'));
  b.settle();
  assert.equal(sees(b), 'still tasks launch');
  b.desk.open('third');
  b.settle();
  assert.equal(sees(b), 'still tasks launch markets third', 'and what is in the Dock stays there');
  assert.ok(line(b, 'Hide'), 'the menu knows that nothing is hidden any more');
});

// ---------- an edge, while the window is on its way ----------

/** A hand on an edge. */
function hand(b, edge) {
  const at = (type) => (x, y) => b.fire(b.win('markets').querySelector(`[data-edge="${edge}"]`), type, { clientX: x, clientY: y });
  return { down: at('pointerdown'), move: at('pointermove'), up: at('pointerup') };
}
const lies = (b) => {
  const { left, top, width, height } = box(b.win('markets'));
  return { left, top, width, height };
};
/** It stands on whole pixels, in its own size and in full light. */
function isWhole(b) {
  const { style } = b.win('markets');
  assert.equal(style.transform + style.opacity, '');
  for (const [side, px] of Object.entries(lies(b))) assert.ok(Number.isInteger(px), `${side} is ${px}`);
}
/** On its way out of the Dock, for so many ms. */
async function comingOut(ms) {
  const b = await open();
  const goal = lies(b);
  act(b, 'markets', 'away');
  b.settle();
  b.tap(icon(b));
  b.run(ms);
  return { b, goal };
}
async function filling(ms) {
  const b = await open();
  act(b, 'markets', 'fill');
  b.run(ms);
  return { b, goal: { left: 12, top: 36, width: 1576, height: 862 } };
}

for (const [how, start] of Object.entries({ 'comes out of the Dock': comingOut, 'fills the desk': filling }))
  test(`an edge that is pressed and not moved while the window ${how} changes nothing`, async () => {
    const { b, goal } = await start(120);
    assert.ok(lies(b).width < goal.width, 'it is on its way');
    const { down, move, up } = hand(b, 'e');
    down(900, 300);
    move(900, 300); // a browser may say this though nothing has moved
    b.run(40);
    up(900, 300);
    b.settle();
    assert.deepEqual(lies(b), goal);
    isWhole(b);
  });

test('a press on an edge doesn’t forget the size the window had', async () => {
  const b = await open();
  const before = lies(b);
  act(b, 'markets', 'fill');
  b.settle();
  const { down, move, up } = hand(b, 'e');
  down(1586, 300);
  move(1586, 300);
  up(1586, 300);
  act(b, 'markets', 'fill');
  b.settle();
  assert.deepEqual(lies(b), before);
});

test('taken by an edge on its way out of the Dock, it is changed from what is seen, and stands there', async () => {
  const { b, goal } = await comingOut(120);
  const { down, move, up } = hand(b, 'se');
  down(900, 600);
  b.run(33);
  const seen = lies(b);
  move(930, 620);
  b.frame();
  const first = lies(b);
  isWhole(b);
  assert.ok(first.width >= seen.width + 29 && first.width < goal.width, `from ${seen.width} to ${first.width}, and it was to be ${goal.width}`);
  move(940, 625);
  b.frame();
  assert.deepEqual(lies(b), { ...first, width: first.width + 10, height: first.height + 5 });
  up(940, 625);
  const there = lies(b);
  b.settle();
  b.run(400);
  assert.deepEqual(lies(b), there);
  isWhole(b);
});

test('taken as soon as it leaves the Dock, it is never left smaller than a window can be', async () => {
  const { b } = await comingOut(17);
  const { down, move, up } = hand(b, 'e');
  down(800, 900);
  move(801, 900);
  assert.ok(lies(b).height < 276);
  b.frame();
  up(801, 900);
  b.settle();
  const { width, height, top } = lies(b);
  assert.ok(width >= 420 && height >= 276 && top <= 952, `${width} by ${height} at ${top}`);
  isWhole(b);
});

// ---------- a smaller screen ----------

test('back to its size on a screen that has become smaller, a window is still within reach', async () => {
  const b = await open();
  const bar = b.win('markets').querySelector('.tb');
  b.fire(bar, 'pointerdown', { clientX: 600, clientY: 280 });
  b.fire(bar, 'pointerup', { clientX: 2600, clientY: 1280 });
  b.settle();
  const { width, height } = lies(b);
  act(b, 'markets', 'fill');
  b.settle();
  Object.assign(b.window, { innerWidth: 1000, innerHeight: 700 });
  for (const resize of b.window.listeners.get('resize')) resize();
  b.run(200);
  act(b, 'markets', 'fill');
  b.settle();
  const now = lies(b);
  assert.ok(now.left <= 920 && now.top <= 652, `it stands at ${now.left}, ${now.top}`);
  assert.deepEqual([now.width, now.height], [width, height], 'and it has the size it had');
  isWhole(b);
});

// ---------- how long rows take ----------

const ROW = 32; // px, in the stand-in
const read = (file) => readFileSync(join(import.meta.dirname, '..', file), 'utf8');

/** One row goes, one comes in, and one has this far to go between the others. @returns {Promise<number>} ms until nothing moves */
async function rowsTake(far) {
  const b = await open();
  const box = b.document.createElement('div');
  box.className = 'rows';
  b.document.body.append(box);
  const row = (name) => {
    const one = b.document.createElement('div');
    one.className = 'tr';
    one.setAttribute('data-market', name);
    return one;
  };
  const [goes, travels, ...stay] = Array.from({ length: far / ROW + 3 }, (_, i) => row(`row ${i}`));
  const comes = row('new');
  box.append(goes, travels, ...stay);
  const top = () => travels.getBoundingClientRect().top;
  const from = top();
  const picture = () => box.children.map((one) => one.style.transform + one.style.opacity).join('|') + box.children.length;
  const list = { box, rows: '.tr', key: (one) => one.dataset.market };
  b.desk.moves.rows.change(list, (one) => one === goes, () => (goes.remove(), box.append(travels, comes)));
  let took = 0;
  for (let [ms, before] = [PICTURE, picture()]; ms < 1000; ms += PICTURE) {
    b.frame();
    if (picture() !== before) took = ms;
    before = picture();
  }
  assert.equal(top() - from, far, 'it went as far as we say');
  assert.ok(box.children.every((one) => b.light(one) === 1 && !one.style.transform));
  return took;
}

test('rows are at rest as soon as SHAPE.md and the tokens say, to the last pixel', async () => {
  const says = ['docs/SHAPE.md', 'src/motion/tokens.js'].map((file) => /within (\d+) ms up to (\d+) px, and within (\d+) at (\d+)/.exec(read(file))?.slice(1).map(Number));
  assert.ok(says[0], 'it is said');
  assert.deepEqual(says[0], says[1], 'and the same in both');
  const [ms, near, most, far] = says[0];
  for (const [px, within] of [[near, ms], [far, most]]) {
    const took = await rowsTake(Math.floor(px / ROW) * ROW);
    assert.ok(took > 100 && took <= within + PICTURE, `${px} px took ${took.toFixed(0)} ms`);
  }
});
