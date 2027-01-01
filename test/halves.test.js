import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './stand-in/browser.js';

/** A window drawn to the edge of the desk gets half of it, or a quarter, or all of it, and its own size again when it is drawn loose. */

const box = (one) => one.getBoundingClientRect();
const rect = ({ left, top, width, height }) => [left, top, width, height];
const lies = (b, id = 'markets') => rect(box(b.win(id)));
const light = (b, id, name) => b.win(id).querySelector(`[data-window-act="${name}"]`);

/** Where a window is said to land, or nothing. */
function lands(b) {
  b.run(150); // one that goes has gone
  const [one, ...more] = b.all('.lands');
  assert.equal(more.length, 0, 'one place at a time');
  return one && ['left', 'top', 'width', 'height'].map((side) => parseFloat(one.style[side]));
}

/** A hand that takes a window by its title bar, a third of the way in, and then goes where it is told. */
function take(b, id = 'markets', more = {}) {
  const bar = b.win(id).querySelector('.tb');
  const { left, top, width } = box(b.win(id));
  const from = { clientX: Math.round(left + width / 3), clientY: top + 20, ...more };
  const at = (type) => (x, y) => b.fire(bar, type, { ...from, clientX: x, clientY: y });
  b.fire(bar, 'pointerdown', from);
  return { x: from.clientX, y: from.clientY, move: at('pointermove'), up: at('pointerup'), cancel: at('pointercancel') };
}
/** Takes it straight there and lets go. */
function bring(b, x, y, id = 'markets', more = {}) {
  take(b, id, more).up(x, y);
  b.settle();
  return lies(b, id);
}

function resize(b, w, h) {
  Object.assign(b.window, { innerWidth: w, innerHeight: h });
  b.document.view = { w, h };
  for (const listen of b.window.listeners.get('resize')) listen();
  b.run(200);
}

const menu = (b) => b.button(/^Window$/, '.mi');
/** The line in the Window menu with these words. The menu stays open. */
function line(b, words) {
  if (b.desk.menus.open !== 'Window') b.click(menu(b));
  return b.button(new RegExp(`^${words}$`), '.menu:not(.leaving) button');
}
const choose = (b, words) => b.click(line(b, words));

const LEFT = [12, 36, 782, 862];
const RIGHT = [806, 36, 782, 862];
const WHOLE = [12, 36, 1576, 862];

test('where it lands is shown when the pointer is at the edge, whatever the window does, and not when it has gone back', async () => {
  const b = await open();
  const { move, up, y } = take(b);
  move(60, y);
  assert.ok(box(b.win('markets')).left < 0, 'the window is over the edge');
  assert.equal(lands(b), undefined, 'and the pointer is not');
  move(2, y);
  assert.deepEqual(lands(b), LEFT);
  const surface = b.one('.lands');
  const [under, over] = [b.win('launch'), b.win('markets')].map((one) => Number(one.style.zIndex));
  const { children } = b.element;
  assert.ok(Number(surface.style.zIndex) > under && Number(surface.style.zIndex) === over && children.indexOf(surface) < children.indexOf(b.win('markets')), 'over the others, and under the one you hold');
  move(60, y);
  assert.equal(lands(b), undefined);
  up(60, y);
  b.settle();
  assert.equal(box(b.win('markets')).width, 1112);
});

for (const [x, y, where, place] of [
  [0, 500, 'the left side', LEFT],
  [1599, 60, 'the right side, by a title bar as high up as it can be', RIGHT],
  [-40, 980, 'past the corner at the bottom', [12, 473, 782, 425]],
  [1599, 10, 'the corner at the top', [806, 36, 782, 425]],
  [800, 0, 'the top', WHOLE],
])
  test(`let go at ${where} it lies where it was shown, with the same air on all sides`, async () => {
    const b = await open();
    const { move, up } = take(b);
    move(x, y);
    assert.deepEqual(lands(b), place);
    up(x, y);
    b.settle();
    assert.deepEqual(lies(b), place);
    assert.equal(b.has('.lands'), false);
    assert.equal(b.win('markets').style.transform, '');
  });

test('Escape, a drag that is broken off and a window that goes take the offer away', async () => {
  const b = await open('#desk', { installed: true });
  b.double('.tr[data-market="IT"] [data-stock]');
  const field = b.one('.rows input');
  field.value = '71';
  const { move, up, y } = take(b);
  move(2, y);
  b.press('Escape');
  assert.ok(b.one('.rows input') === field && field.value === '71', 'the number you were writing is not what you leave');
  move(3, y);
  assert.equal(lands(b), undefined, 'not as long as it is still there');
  move(300, y);
  move(3, y);
  assert.deepEqual(lands(b), LEFT, 'but when it comes again');
  b.press('Escape');
  up(3, y);
  b.settle();
  assert.equal(box(b.win('markets')).width, 1112);

  const broken = take(b);
  broken.move(300, 400);
  broken.move(2, 400);
  assert.deepEqual(lands(b), LEFT);
  broken.cancel(2, 400);
  b.settle();
  assert.equal(box(b.win('markets')).width, 1112);
  assert.equal(lands(b), undefined);

  const closed = take(b);
  closed.move(300, 400);
  closed.move(2, 400);
  assert.deepEqual(lands(b), LEFT);
  b.press('w', { metaKey: true });
  closed.move(2, 410);
  assert.equal(lands(b), undefined);
  closed.up(2, 410);
  b.settle();
  assert.deepEqual([b.win('markets'), lands(b)], [undefined, undefined]);
});

test('the size it had is remembered once, from side to side, and every way back leads to it', async () => {
  const ways = {
    'the green light': (b) => b.click(light(b, 'markets', 'fill')),
    'a double click that slips 3 px': (b) => {
      const hand = take(b);
      hand.move(hand.x + 3, hand.y);
      hand.up(hand.x + 3, hand.y);
      assert.deepEqual(lies(b), RIGHT, 'it hasn’t moved');
      b.double(b.win('markets').querySelector('.title'));
    },
    'Back to Size': (b) => choose(b, 'Back to Size'),
  };
  for (const [name, back] of Object.entries(ways)) {
    const b = await open();
    const own = lies(b);
    assert.deepEqual(bring(b, 0, 500), LEFT);
    assert.deepEqual(bring(b, 1599, 500), RIGHT, 'drawn straight over');
    choose(b, 'Left Half');
    assert.deepEqual(lies(b), LEFT);
    choose(b, 'Right Half');
    assert.deepEqual(lies(b), RIGHT);
    back(b);
    assert.deepEqual(lies(b), own, name);
  }
});

for (const [name, x] of [['half the desk', 0], ['all of it', 800]])
  test(`drawn loose from ${name}, it has its own size in the hand, which has it by the same place all the way`, async () => {
    const b = await open();
    const own = box(b.win('markets'));
    bring(b, x, x ? 0 : 500);
    const laid = box(b.win('markets'));
    const { move, up, x: px, y } = take(b);
    const held = (to) => {
      const now = box(b.win('markets'));
      return { share: (to - now.left) / now.width, down: now.top };
    };
    move(px + 4, y + 2);
    assert.deepEqual(rect(box(b.win('markets'))), rect(laid), 'not by a hand that slips');
    move(px + 6, y);
    const first = box(b.win('markets'));
    assert.ok(Math.abs(first.left - laid.left) <= 2 && Math.abs(first.width - laid.width) <= 1, `it jumped to ${first.left}, ${first.width} wide`);
    for (let i = 0; i < 24; i++) {
      const to = px + 6 + Math.min(i, 12) * 9; // and then the hand is still while the size goes on
      move(to, y + 20);
      b.frame();
      const { share, down } = held(to);
      assert.ok(Math.abs(share - 1 / 3) < 0.01, `in picture ${i} it is held at ${share}`);
      assert.ok(Math.abs(down - laid.top - 20) <= 1);
    }
    const now = box(b.win('markets'));
    assert.deepEqual([now.width, now.height], [own.width, own.height], 'before it is let go');
    up(px + 114, y + 20);
    b.settle();
    assert.ok(Math.abs(box(b.win('markets')).left - now.left) <= 0.5);
    assert.equal(b.win('markets').style.transform, '');
    b.click(light(b, 'markets', 'fill'));
    assert.deepEqual(lies(b), WHOLE, 'it has no other size to go back to');
  });

test('let go while its size is still changing, it ends where the hand left it', async () => {
  const b = await open();
  bring(b, 800, 0);
  const { move, up, x, y } = take(b);
  move(x + 100, y + 100);
  b.run(50);
  up(x + 100, y + 100);
  const before = box(b.win('markets'));
  b.frame();
  assert.ok(Math.abs(box(b.win('markets')).left - before.left) < before.width * 0.15, 'from where it is');
  b.settle();
  const { left, width } = box(b.win('markets'));
  assert.ok(width === 1112 && Math.abs((x + 100 - left) / width - 1 / 3) < 0.008, `${left}, ${width}`);
});

test('a place too small for the window isn’t offered: then the corner gives the half, and the line in the menu is grey', async () => {
  const low = await open('#desk', { size: { w: 1280, h: 600 } });
  const { move } = take(low);
  move(0, 10);
  assert.deepEqual(lands(low), [12, 36, 622, 462], 'two tables can’t stand over each other here');

  const b = await open('#write', { size: { w: 768, h: 1024 } });
  b.desk.open('markets');
  b.settle();
  take(b).move(0, 500);
  assert.equal(lands(b), undefined);
  assert.ok(line(b, 'Left Half').disabled && line(b, 'Right Half').disabled);
  b.key('Escape');
  b.desk.open('tasks');
  b.settle();
  assert.ok(!line(b, 'Left Half').disabled, 'the tasks can be smaller');
  choose(b, 'Left Half');
  assert.ok(line(b, 'Left Half').disabled && !line(b, 'Right Half').disabled, 'it is there already');
});

test('halves are halves on another screen, and when they are opened again', async () => {
  const b = await open();
  const own = lies(b);
  bring(b, 1599, 500);
  bring(b, 0, 500, 'launch');
  resize(b, 1281, 800);
  const [page, table] = [lies(b, 'launch'), lies(b)];
  assert.deepEqual([page, table], [[12, 36, 622, 662], [646, 36, 623, 662]], 'and 12 px between them, to the last pixel');
  b.click(light(b, 'markets', 'close'));
  b.click(b.button(/^Sheets/, '.di'));
  assert.deepEqual(lies(b), table);
  resize(b, 1600, 1000);
  b.click(light(b, 'markets', 'fill'));
  assert.deepEqual(lies(b), own);
});

test('a window behind is laid with ⌘ and stays behind', async () => {
  const b = await open();
  assert.deepEqual(bring(b, 0, 500, 'launch', { metaKey: true }), LEFT);
  assert.equal(b.desk.windows.front().id, 'markets');
});

test('a finger on a tablet needs not go to the very last pixel, and on a phone nothing is offered', async () => {
  const b = await open('#desk', { size: { w: 1180, h: 820 }, touch: true });
  take(b, 'markets', { pointerType: 'touch' }).move(20, 400);
  assert.deepEqual(lands(b), [12, 36, 572, 682]);
  const phone = await open('#desk', { size: { w: 844, h: 390 }, touch: true });
  const { move, up } = take(phone, 'markets', { pointerType: 'touch' });
  const { width } = box(phone.win('markets'));
  for (const [x, y] of [[0, 200], [400, 0]]) {
    move(x, y);
    assert.equal(lands(phone), undefined);
  }
  up(400, 0);
  phone.settle();
  assert.equal(box(phone.win('markets')).width, width);
});

test('with reduced motion it has its size at once, and nothing is stretched', async () => {
  const b = await open('#desk', { calm: true });
  bring(b, 800, 0);
  const { move, x, y } = take(b);
  move(x + 50, y + 50);
  assert.equal(box(b.win('markets')).width, 1112);
  assert.doesNotMatch(b.win('markets').style.transform, /scale/);
});
