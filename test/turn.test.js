import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lend, signIn, until, visit } from './help/lent.js';
import { open } from './stand-in/browser.js';

const upright = { w: 390, h: 844 };
const across = { w: 844, h: 390 };
const places = (b) => b.desk.windows.list.map(({ frame }) => ({ ...frame.place }));

function resize(b, { w, h }) {
  Object.assign(b.window, { innerWidth: w, innerHeight: h });
  b.document.view = { w, h };
  for (const listen of b.window.listeners.get('resize')) listen();
  b.run(200);
}

function onScreen(b) {
  const { w, h } = b.desk.size;
  for (const { x, y, w: width, h: height } of places(b)) {
    assert.ok(x >= 0 && x + width <= w, 'neither edge is cut off');
    assert.ok(y >= 32 && y + height <= h - 76, 'between the menu bar and Dock');
  }
  assert.ok(b.desk.windows.get('markets').frame.place.h >= 151 + 3 * 28, 'at least three whole markets');
}

test('opened on its side, the table shows more than one market', async () => {
  const b = await open('#desk', { size: across, touch: true });
  onScreen(b);
});

for (const [from, to] of [[upright, across], [across, upright]]) {
  test('a turn from ' + from.w + ' px keeps every window in reach and a turn back gives each its own place', async () => {
    const b = await open('#desk', { size: from, touch: true });
    b.desk.open('files');
    b.settle();
    const before = places(b);
    resize(b, to);
    onScreen(b);
    resize(b, { ...to, h: to.h - 10 }); // the browser bar moves, without another turn
    resize(b, from);
    assert.deepEqual(places(b), before);
  });
}

test('the room a page got at its end stays when the keys of the phone come up, and goes with a turn', async () => {
  const b = await open('', { size: { w: 390, h: 480 }, touch: true });
  b.tap(b.win('launch').querySelector('[data-window-act="fill"]')); // so the keys make it lower
  b.settle();
  const { style } = b.win('launch').querySelector('.page');
  style.setProperty('--more', '40px');
  const { h } = b.desk.windows.get('launch').frame.place;
  resize(b, { w: 390, h: 400 });
  assert.ok(b.desk.windows.get('launch').frame.place.h < h);
  assert.equal(style.getPropertyValue('--more'), '40px', 'or what you write would jump');
  resize(b, { w: 480, h: 390 });
  assert.equal(style.getPropertyValue('--more'), '');
});

test('turned while search is open, it asks in words there is room for, and what is written stays', async () => {
  const b = await open('#desk', { size: across, touch: true });
  b.ask('Ital');
  const field = b.one('.cmd input');
  const hints = [upright, across].map((size) => (resize(b, size), field.getAttribute('placeholder')));
  assert.deepEqual(hints, ['Find a file or a person', 'Find a file, a person or something to do']);
  assert.ok(b.one('.cmd input') === field && b.document.activeElement === field && field.value === 'Ital');
});

test('and while it asks for a person, it still does', async () => {
  const b = await open();
  b.click(b.button(/^Share$/, '[data-file="markets"] button'));
  resize(b, upright);
  assert.equal(b.one('.cmd input').getAttribute('placeholder'), 'Name a person');
});

test('at 360 px the table still has room for the status after a turn', async () => {
  const b = await open('#desk', { size: { w: 780, h: 360 }, touch: true });
  resize(b, { w: 360, h: 780 });
  onScreen(b);
  assert.ok(b.desk.windows.front().frame.place.w >= 343);
});

test('a turn keeps the window filled by hand and green still gives its old place back', async () => {
  const b = await open('#desk', { size: upright, touch: true });
  const before = places(b);
  const green = b.win('launch').querySelector('[data-window-act="fill"]');
  b.click(green);
  const filled = places(b);
  resize(b, across);
  onScreen(b);
  assert.deepEqual(places(b)[0], b.desk.windows.whole());
  resize(b, upright);
  assert.deepEqual(places(b), filled);
  b.click(green);
  assert.deepEqual(places(b), before);
});

test('a window the turn has filled still gets its place back when green was pressed before turning back', async () => {
  const b = await open('#desk', { size: upright, touch: true });
  const before = places(b);
  const green = b.win('markets').querySelector('[data-window-act="fill"]');
  resize(b, across);
  b.click(green);
  resize(b, upright);
  b.click(green);
  assert.deepEqual(places(b), before);
});

test('the same change of size with a mouse leaves a window at the size it had', async () => {
  const b = await open('#desk', { size: upright });
  const before = places(b);
  resize(b, across);
  assert.deepEqual(places(b), before);
  const low = await open('#desk', { size: across });
  assert.equal(low.desk.windows.front().frame.place.h, 182);
});

/** A phone whose keyboard stands over the lower part of the page for as long as a field at the gate has the keys. */
async function atTheGate() {
  const b = visit(await lend(), { address: '', touch: true, size: { ...upright } });
  const high = (h) => (b.window.innerHeight = b.document.view.h = h);
  b.gate().addEventListener('focusin', ({ target }) => target.tag === 'input' && high(544));
  b.gate().addEventListener('focusout', () => high(upright.h));
  return b;
}

for (const last of ['password', 'email'])
  test('signed in from the ' + last + ' field on a phone, the windows are laid out on the whole screen', async () => {
    const b = await atTheGate();
    b.field('email').value = 'nora@kelvin.example';
    b.field('password').value = 'nora-in-the-test';
    b.field('password').focus();
    b.field(last).focus();
    assert.equal(b.window.innerHeight, 544, 'the keyboard is up while it is written');
    b.press('Enter');
    await until(b, () => b.desk && !b.gate(), 'the desk opens');
    b.settle();
    const whole = await open('', { touch: true, size: { ...upright } });
    assert.deepEqual(places(b), places(whole));
  });

test('a wrong password on a phone brings the keys back to the field', async () => {
  const b = await atTheGate();
  signIn(b, 'nora@kelvin.example', 'wrong');
  assert.ok(b.document.activeElement === b.document.body, 'nothing has the keys while it is asked');
  await until(b, () => b.gate().querySelector('.no'), 'it is said');
  assert.ok(b.document.activeElement === b.field('password'));
});
