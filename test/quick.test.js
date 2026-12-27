import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './stand-in/browser.js';

/** Nothing takes longer than on a Mac: from the press to the last change on the screen, and not only until it is nearly there. */

const PICTURE = 1000 / 60;
const box = (one) => one.getBoundingClientRect();
const act = (b, file, name) => b.win(file).querySelector(`[data-window-act="${name}"]`);

/** ms until nothing on the desk has changed any more. */
function until(b, limit = 2000) {
  const seen = () => b.all('[style]').map((one) => [one.style.transform, one.style.opacity].join()).join('|');
  let [ms, last, before] = [0, 0, seen()];
  for (; ms < limit; ) {
    b.frame();
    ms += PICTURE;
    const now = seen();
    if (now !== before) last = ms;
    before = now;
  }
  return last;
}

test('a menu is there in full light in the picture of the press, and is gone in a tenth of a second', async () => {
  const b = await open();
  b.fire(b.button(/^File$/, '.mi'), 'pointerdown');
  assert.equal(b.light(b.one('.menu')), 1);
  b.settle();
  b.fire(b.one('.wall'), 'pointerdown');
  b.run(110);
  assert.equal(b.has('.menu'), false);
});

test('a window that is new comes up where it shall stand, and only its icon bounces', async () => {
  const b = await open('#write');
  b.tap(b.button(/^Sheets/, '.di'));
  const window = b.win('markets');
  const { left, top, width, height } = window.style;
  const [w, h] = [width, height].map(parseFloat);
  const middle = () => [box(window).left + box(window).width / 2, box(window).top + box(window).height / 2];
  const at = [parseFloat(left) + w / 2, parseFloat(top) + h / 2];
  let light = 0;
  for (let ms = PICTURE; ms < 160; ms += PICTURE) {
    b.frame();
    assert.ok(box(window).width >= w * 0.959 && box(window).width <= w + 0.01, `${box(window).width} of ${w}`);
    middle().forEach((x, i) => assert.ok(Math.abs(x - at[i]) < 0.6, 'it stays where it is'));
    assert.ok(b.light(window) >= light && b.light(window) <= 1);
    light = b.light(window);
  }
  assert.ok(light > 0.9);
  b.frame();
  assert.equal(window.style.transform + window.style.opacity, '', 'whole after 160 ms');
  assert.match(b.button(/^Sheets/, '.di').querySelector('.ic').style.transform, /translate3d/, 'the icon is still in the air');
  b.settle();
});

test('a new window can be closed, put away and taken in the hand while it comes', async () => {
  for (const what of ['close', 'away', 'hand']) {
    const b = await open('#write');
    b.tap(b.button(/^Sheets/, '.di'));
    b.run(50);
    const window = b.win('markets');
    const before = b.light(window);
    if (what === 'hand') {
      const bar = window.querySelector('.tb');
      b.fire(bar, 'pointerdown', { clientX: 600, clientY: 280 });
      b.fire(bar, 'pointermove', { clientX: 640, clientY: 290 });
      b.fire(bar, 'pointerup', { clientX: 640, clientY: 290 });
    } else b.tap(act(b, 'markets', what));
    assert.ok(Math.abs(b.light(window) - before) < 0.05, `${what}: from where it is`);
    b.settle();
    if (what === 'close') assert.equal(b.win('markets'), undefined);
    else {
      assert.equal(window.style.display === 'none', what === 'away');
      if (what === 'away') b.click(b.button(/^Sheets/, '.di')); // in the Dock it is still as small as its icon
      assert.equal(window.style.display + window.style.transform + window.style.opacity, '', `${what}: whole when it is at rest`);
    }
  }
});

test('out of the Dock it comes in 300 ms, to the last pixel', async () => {
  const b = await open();
  b.click(act(b, 'markets', 'away'));
  b.tap(b.button(/^Sheets/, '.di'));
  const window = b.win('markets');
  assert.ok(box(window).width < 60, 'from its icon');
  b.run(285);
  assert.notEqual(window.style.transform, '');
  b.run(35);
  assert.equal(window.style.transform + window.style.opacity, '');
});

test('a window grows by Apple’s rule: 0.2 s for each 150 px, never under 120 ms and never over 300', async () => {
  for (const [short, ms] of [[30, 120], [120, 160], [180, 240], [900, 300]]) {
    const b = await open();
    b.click(act(b, 'markets', 'fill'));
    const { frame } = b.desk.windows.get('markets');
    const whole = frame.place;
    frame.place = { ...whole, w: whole.w - short };
    frame.put();
    b.desk.windows.get('markets').before = null;
    b.tap(act(b, 'markets', 'fill'));
    const took = until(b);
    assert.ok(took <= ms + PICTURE && took > ms - 2 * PICTURE, `${short} px took ${took.toFixed(0)} ms, and not ${ms}`);
    assert.equal(b.element.querySelector('.win.gone'), null);
    assert.equal(b.light(b.win('markets').querySelector('.clip')), 1);
  }
});

test('inside the Dock the icons follow the pointer in the same picture', async () => {
  const b = await open();
  const [, icon, next] = b.all('.di');
  const size = (one = icon) => Number(/scale\(([\d.]+)/.exec(one.querySelector('.ic').style.transform)?.[1] ?? 1);
  const over = (x) => b.fire(icon, 'pointermove', { clientX: box(icon).left + x, clientY: box(icon).top + 20 });
  over(24);
  assert.equal(size(), 1, 'coming to it they grow, and don’t jump');
  b.settle();
  assert.equal(size(), 1.15);
  over(24 + 56); // on the middle of the next one
  const there = [size(), size(next)];
  assert.ok(Math.abs(there[0] - 1.0664) < 0.0002 && there[1] === 1.15, `at once: ${there}`);
  b.frame();
  assert.deepEqual([size(), size(next)], there, 'nothing trails after');
});

/** ms until none of these has moved or changed its light any more. */
function rowsUntil(b, rows) {
  const seen = () => b.all(rows).map((one) => [one.dataset.market ?? one.dataset.task, one.style.transform, one.style.opacity].join()).join('|');
  let [last, before] = [0, seen()];
  for (let ms = PICTURE; ms < 1000; ms += PICTURE) {
    b.frame();
    const now = seen();
    if (now !== before) last = ms;
    before = now;
  }
  return last;
}

test('rows that close up are at rest within 250 ms of the press, many or few, and also those that wait for the first', async () => {
  const b = await open();
  for (const words of [/^Not ready/, /^All/]) {
    b.tap(b.button(words, '.seg button'));
    const took = rowsUntil(b, '.tr');
    assert.ok(took > 100 && took <= 250 + PICTURE, `${words} took ${took.toFixed(0)} ms`);
  }
  const c = await open('#write');
  c.tap(c.button(/Write to the press list/, '.tk1'));
  const took = rowsUntil(c, '[data-task]');
  assert.ok(took > 60 && took <= 250 + PICTURE, `the tasks took ${took.toFixed(0)} ms`);
});
