import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './stand-in/browser.js';

/** Windows in the hand, and on their way into and out of the Dock. */

const box = (one) => one.getBoundingClientRect();
const near = (a, b, within = 0.6) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
const front = (b) => b.all('.win.on').map((one) => one.dataset.file).join();
const act = (b, file, name) => b.win(file).querySelector(`[data-window-act="${name}"]`);

/** A hand on the title bar. */
function hand(b, file = 'markets') {
  const bar = () => b.win(file).querySelector('.tb');
  const at = (type) => (x, y) => b.fire(bar(), type, { clientX: x, clientY: y });
  return { down: at('pointerdown'), move: at('pointermove'), up: at('pointerup') };
}

test('it follows the hand one to one, keeps its size and its shadow, and stands where it is let go', async () => {
  const b = await open();
  const window = b.win('markets');
  const { down, move, up } = hand(b);
  const from = box(window);
  const lies = () => window.querySelectorAll('i').map((sheet) => b.light(sheet)).join();
  const before = lies();
  down(600, 280);
  b.run(60);
  for (let i = 1; i <= 6; i++) {
    b.frame();
    move(600 + i * 40, 280 - i * 3);
    near(box(window).left, from.left + i * 40, 0.01);
    near(box(window).top, from.top - i * 3, 0.01);
  }
  assert.equal(lies(), before, 'it doesn’t rise in the hand');
  assert.doesNotMatch(window.style.transform, /scale/);
  up(840, 262);
  const there = box(window);
  near(there.left, from.left + 240, 0.01);
  assert.equal(window.style.transform, '', 'it stands');
  b.run(400);
  assert.deepEqual(box(window), there, 'however fast the hand was');
});

test('pulled out of the desk it is held back while it is in the hand, and not afterwards', async () => {
  const b = await open();
  const { down, move, up } = hand(b);
  down(100, 500);
  for (const [x, y] of [[-3000, 280], [9000, 280], [600, 9000], [1590, 10]]) { // where it is let go is not at the edge
    move(x, y);
    const held = box(b.win('markets'));
    assert.ok(held.right >= 80 && held.left <= 1520 && held.top >= 32 && held.top <= 952, `${x}, ${y}`);
  }
  const held = box(b.win('markets'));
  assert.deepEqual([held.left, held.top], [1520, 32]);
  up(1590, 10);
  b.settle();
  assert.deepEqual(box(b.win('markets')), held);
});

test('taken on its way out of the Dock it can be moved, and is whole when it is let go', async () => {
  const b = await open();
  const window = b.win('markets');
  const { width } = box(window);
  b.click(act(b, 'markets', 'away'));
  b.tap(b.button(/Sheets/, '.di'));
  b.run(100);
  const { down, move, up } = hand(b);
  down(600, 280);
  move(640, 290);
  const there = box(window);
  up(640, 290);
  near(box(window).left, there.left, 0.6);
  near(box(window).width, there.width, 1.5);
  b.settle();
  near(box(window).left, there.left, 0.6);
  assert.equal(box(window).width, width);
  assert.equal(window.style.transform + window.style.opacity, '');
});

test('it can be caught in flight, and put down still it lies still', async () => {
  const b = await open();
  const { down, move, up } = hand(b);
  const left = () => box(b.win('markets')).left;
  down(600, 280);
  move(700, 280);
  b.frame();
  move(760, 280);
  up(760, 280);
  b.run(30);
  const there = left();
  down(760, 280);
  near(left(), there);
  b.run(300);
  near(left(), there);
  up(760, 280);
  b.settle();
  near(left(), there, 1);
});

test('no window goes above the menu bar, and where it is let go is what counts', async () => {
  const b = await open();
  const { down, move, up } = hand(b);
  down(600, 500);
  move(600, -900);
  assert.equal(box(b.win('markets')).top, 32);
  up(600, 10);
  b.settle();
  assert.equal(b.win('markets').style.top, '32px');
  const from = box(b.win('launch')).left;
  const page = hand(b, 'launch');
  page.down(500, 80);
  page.up(560, 80);
  b.settle();
  assert.ok(box(b.win('launch')).left > from + 50, 'also when no move came between');
});

test('its edges change its size, down to the least it can be', async () => {
  const b = await open();
  const edge = b.win('markets').querySelector('[data-edge="se"]');
  const { left, top, width } = box(b.win('markets'));
  b.fire(edge, 'pointerdown', { clientX: 1350, clientY: 890 });
  b.fire(edge, 'pointermove', { clientX: 1250, clientY: 890 });
  b.frame();
  near(box(b.win('markets')).width, width - 100);
  b.fire(edge, 'pointerup', { clientX: 0, clientY: 0 });
  const now = box(b.win('markets'));
  assert.deepEqual([now.left, now.top, now.width, now.height], [left, top, 420, 276]);
});

test('the room a page got at its end for the size it was opened in goes with that size', async () => {
  for (const change of [
    (b) => b.click(act(b, 'launch', 'fill')),
    (b) => {
      const edge = b.win('launch').querySelector('[data-edge="se"]');
      b.fire(edge, 'pointerdown', { clientX: 700, clientY: 800 });
      b.fire(edge, 'pointermove', { clientX: 650, clientY: 800 });
      b.frame();
      b.fire(edge, 'pointerup', { clientX: 650, clientY: 800 });
    },
  ]) {
    const b = await open();
    const { style } = b.win('launch').querySelector('.page');
    style.setProperty('--more', '40px');
    change(b);
    b.settle();
    assert.equal(style.getPropertyValue('--more'), '');
  }
});

test('a press brings it to the front at once: surface, shadow, title and the mark in the Dock', async () => {
  const b = await open();
  b.tap(b.win('launch').querySelector('.title'));
  assert.equal(front(b), 'launch');
  assert.equal(b.text('.app-name'), 'Agility');
  assert.deepEqual(['launch', 'markets'].map((file) => b.light(b.win(file).querySelector('.up'))), [1, 0], 'no picture in between');
  const icon = b.button(/^Agility/, '.di');
  assert.equal(icon.querySelector('u').className, 'run f');
  assert.ok([...icon.querySelector('u').children].every((part) => !part.style.transform));
  b.frame();
  assert.equal(b.desk.motion.busy, false);
});

test('it leaves softly for its own icon, solid until it is behind the tray, and turns round where it is', async () => {
  const b = await open();
  const window = b.win('markets');
  const from = box(window);
  const icon = box(b.button(/Sheets/, '.di'));
  b.tap(act(b, 'markets', 'away'));
  assert.equal(front(b), 'launch', 'put away at once');
  const seen = [];
  for (let i = 0; i < 24 && window.style.display !== 'none'; i++) {
    b.frame();
    seen.push({ ...box(window), light: b.light(window) });
  }
  const way = icon.top - from.top;
  assert.ok(seen[0].top - from.top < way * 0.02 && seen[2].top - from.top < way * 0.16, 'it jumped off');
  const solid = seen.findLastIndex(({ light }) => light > 0.98) + 1;
  assert.ok(solid >= 12, `it dissolved after ${solid} pictures`);
  const last = seen.at(-2);
  near(last.left + last.width / 2, icon.left + 24, 4);
  b.click(b.button(/Sheets/, '.di'));
  near(box(window).width, from.width, 0.1);
  assert.equal(window.style.transform + window.style.opacity, '');

  b.tap(act(b, 'markets', 'away'));
  b.run(120);
  const half = box(window);
  b.tap(b.button(/Sheets/, '.di'));
  near(box(window).width, half.width, 1);
  for (let i = 0; i < 9; i++) {
    b.run(50);
    b.tap(i % 2 ? b.button(/Sheets/, '.di') : act(b, 'markets', 'away'));
  }
  b.click(b.button(/Sheets/, '.di'));
  assert.equal(window.style.display + window.style.transform + window.style.opacity, '');
});

test('it fills the desk and goes back, from one real rectangle to another, and never shows two sets of words', async () => {
  const b = await open();
  const from = box(b.win('markets'));
  b.tap(act(b, 'markets', 'fill'));
  near(box(b.win('markets')).width, from.width, 1);
  for (let i = 0; i < 8; i++) {
    b.frame();
    const old = b.element.querySelector('.win.gone');
    const words = b.light(b.win('markets').querySelector('.clip'));
    assert.ok(Math.min(old ? b.light(old) : 0, words) <= 0.05);
  }
  const half = box(b.win('markets'));
  assert.ok(half.width > from.width && half.width < 1576);
  b.tap(act(b, 'markets', 'fill'));
  near(box(b.win('markets')).width, half.width, 1);
  b.settle();
  near(box(b.win('markets')).width, from.width, 0.1);
  assert.equal(b.element.querySelector('.win.gone'), null);
  b.double(b.win('markets').querySelector('.title'));
  assert.equal(box(b.win('markets')).width, 1576);
});

test('closed, it is gone at once for the desk, and opened again it says what is true', async () => {
  const b = await open('#write');
  b.tap(b.button(/^Move 1,700/, '.decide button'));
  b.run(260);
  b.tap(act(b, 'launch', 'close'));
  assert.notEqual(front(b), 'launch');
  b.settle();
  assert.equal(b.win('launch'), undefined);
  b.click(b.button(/Agility/, '.di'));
  assert.match(b.text('.page'), /What we decidedWe moved 1,700 units/);
  assert.ok(b.all('.col p').every((one) => b.light(one) === 1));
});

test('a window that is closed has stopped listening, whatever it showed', async () => {
  const b = await open('#write');
  const listening = () => [b.store.watchers.size, b.desk.pace.watchers.size, b.desk.here.listeners.size];
  for (const file of ['markets', 'launch', 'still', 'tasks']) {
    if (b.win(file)) b.click(act(b, file, 'close'));
    const before = listening();
    b.desk.open(file);
    b.settle();
    assert.ok(listening()[1] > before[1], `${file} listens while it is open`);
    b.click(act(b, file, 'close'));
    assert.deepEqual(listening(), before, `${file} goes on listening`);
  }
});

test('nothing is told in advance about things at rest', async () => {
  const b = await open();
  b.tap(act(b, 'markets', 'fill'));
  b.run(60);
  b.command('k');
  b.run(60);
  b.press('Escape');
  b.settle();
  assert.deepEqual(b.all('[style]').filter((one) => one.style.willChange).map((one) => one.className), []);
});

for (const [w, h] of [[768, 954], [768, 1024], [768, 1041], [820, 1180], [834, 1194], [1280, 800], [1440, 900], [1600, 1000], [1920, 1200]])
  test(`at ${w} × ${h} fourteen whole markets can be seen, and no word is cut`, async () => {
    const b = await open('#desk', { size: { w, h } });
    const variable = (file, name) => Number(new RegExp(`--${name}:(\\d+)px`).exec(b.win(file).style.cssText)[1]);
    const [table, page] = [box(b.win('markets')), box(b.win('launch'))];
    assert.equal(table.height, 48 + variable('markets', 'sum') + 33 + 6 + 14 * variable('markets', 'rh') + 16);
    assert.ok(table.bottom <= h - 76);
    const title = page.top + 48 + variable('launch', 'pt');
    const lines = Math.min(600, page.width - (variable('launch', 'bm') - 48) - 96) < 460 ? 2 : 1; // as Chrome drew it, and as .back is laid out
    const sentence = title + 40 + variable('launch', 'lm') + 26 * lines;
    assert.ok(page.left + variable('launch', 'bm') >= table.left + 16);
    assert.ok(table.top >= sentence + 16 || table.top <= title, 'the table cuts the first sentence of the page');
    assert.ok(table.top <= sentence + variable('launch', 'hm'), 'the table cuts the heading under it');
    if (w < 1000) return; // there what you write on lies over the others
    const c = await open('#write', { size: { w, h } });
    assert.equal(box(c.win('launch')).bottom, box(c.win('still')).bottom);
  });

for (const [w, h] of [[1280, 720], [1440, 900], [1600, 1000], [1920, 1200]])
  test(`at ${w} × ${h} the page and the table stand beside each other, whole, and a number changed in one is told in the other`, async () => {
    const b = await open('', { size: { w, h } });
    const [page, table] = [box(b.win('launch')), box(b.win('markets'))];
    assert.ok(page.left >= 32 && table.left - page.right === 16 && table.right <= w - 32);
    assert.ok(page.top === table.top && page.bottom === table.bottom && page.top >= 32 && page.bottom <= h - 76);
    const variable = (name) => Number(new RegExp(`--${name}:(\\d+)px`).exec(b.win('markets').style.cssText)[1]);
    assert.ok(table.height >= 48 + variable('sum') + 33 + 6 + 14 * variable('rh') + 16, 'every market is seen');
    assert.match(b.text('.win.document'), /Eleven of fourteen markets have the stock they need/);
    b.double('.tr[data-market="IT"] [data-stock]');
    b.write('.rows input', '2900');
    b.key('Enter');
    b.settle();
    assert.match(b.text('.win.document'), /Twelve of fourteen markets have the stock they need/);
  });

for (const size of [{ w: 1440, h: 900 }, { w: 390, h: 844 }])
  test(`with no name in the address, at ${size.w} × ${size.h}, the page is in front, and one press on it changes the table`, async () => {
    const b = await open('', { size });
    assert.deepEqual([b.desk.windows.front().id, b.all('.win').length], ['launch', 2]);
    const stock = () => b.text('.tr[data-market="GB"] [data-stock-now]');
    assert.equal(stock(), '6,200');
    b.tap(b.button(/^Move 1,700/, '.decide button'));
    b.settle();
    assert.equal(stock(), '7,900');
    assert.match(b.text('.win.document'), /Twelve of fourteen markets have the stock they need/);
    b.tap(b.button(/^Undo/, '.decide button'));
    b.settle();
    assert.equal(stock(), '6,200');
  });

test('a smaller screen leaves no window out of reach', async () => {
  const b = await open('#desk', { size: { w: 1920, h: 1200 } });
  const { down, move, up } = hand(b);
  down(600, 280);
  move(1800, 1100);
  up(1800, 1100);
  b.settle();
  Object.assign(b.window, { innerWidth: 1280, innerHeight: 800 });
  for (const resize of b.window.listeners.get('resize')) resize();
  b.run(200);
  const { left, top } = box(b.win('markets'));
  assert.ok(left <= 1200 && top <= 752);
});
