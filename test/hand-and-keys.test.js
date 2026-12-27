import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { page, sit, two } from './help/pages.js';
import { open } from './stand-in/browser.js';

/** What the hand of somebody who comes from a Mac does without a thought: goes on writing, looks into a menu, puts a window away. */

const icon = (b, name) => b.all('.di').find((one) => one.dataset.app === name);
const light = (b, file, name) => b.win(file).querySelector(`[data-window-act="${name}"]`);
const title = (b, file) => b.win(file).querySelector('.title');
const menu = (b, name) => b.all('.mi').find((one) => one.dataset.menu === name);
const front = (b) => b.desk.windows.front()?.id;
const isOpen = (b) => b.has('.menu:not(.leaving)');
const writes = (b) => b.document.activeElement === b.pen.box;

/** A press as a browser has it: what can take the keys gets them, and anywhere else nobody has them. */
function touch(b, one) {
  const at = b.middle(one);
  const down = b.fire(one, 'pointerdown', at);
  // Search can close under the pointer. A cancelled pointerdown has no mousedown after it.
  const under = one.isConnected ? one : b.element;
  const next = under.closest('button, input, [tabindex], [contenteditable]');
  if (!down.prevented && !b.fire(under, 'mousedown', at).prevented) next ? next.focus() : b.document.activeElement.blur();
  b.fire(under, 'pointerup', at);
  if (one.isConnected) b.fire(one, 'click', at);
}

const nora = () => sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
/** A browser has one caret, and a field takes it along: nothing is left of it on the page. */
const loseCaret = (b) => b.pen.selection.collapse(b.one('.clock .time').firstChild, 0);

const ways = {
  'its title bar': (b) => touch(b, title(b, 'launch')),
  'the Dock': (b) => touch(b, icon(b, 'document')),
  'closing what lay over it': (b) => touch(b, light(b, 'markets', 'close')),
  'hiding that': (b) => b.desk.windows.hide(({ id }) => id === 'markets'),
};
for (const [how, comesBack] of Object.entries(ways))
  test(`the page comes to the front by ${how}, and the next letter stands where the last one did`, async () => {
    const b = await nora();
    b.pen.at('Nora recommends', 15);
    touch(b, icon(b, 'sheets'));
    b.settle();
    assert.ok(b.document.activeElement === b.one('.rows'), 'the table has the keys');
    loseCaret(b);
    comesBack(b);
    b.settle();
    assert.equal(front(b), 'launch');
    assert.ok(writes(b), 'and now the page has them');
    b.pen.type(' warmly');
    assert.ok(page(b).some((text) => text.startsWith('Nora recommends warmly')));
  });

test('a table that comes to the front has the keys, also when nobody had them', async () => {
  const b = await open();
  touch(b, title(b, 'launch'));
  assert.ok(b.document.activeElement === b.document.body, 'nobody has been writing on the page, and nobody is put there');
  touch(b, light(b, 'launch', 'close'));
  assert.ok(b.document.activeElement === b.one('.rows'));
});

test('after ⌘K or Share and Escape, and a press where nothing can be written, you write on where you were', async () => {
  const b = await nora();
  b.pen.at('Nora recommends', 15);
  const { where } = b.pen;
  const nowhere = ['.wall', '.clock', '.dock', '.win.document .title', '.win.document [data-edge="e"]'].map((selector) => () => touch(b, b.one(selector)));
  for (const does of [() => b.command('k'), () => touch(b, b.button(/^Share$/, '.win.document .tb button')), ...nowhere]) {
    does();
    if (b.has('.cmd input')) loseCaret(b);
    b.press('Escape');
    b.settle();
    assert.ok(writes(b));
    assert.equal(b.pen.where, where);
  }
});

test('what somebody writes before my place while I am in another window moves it along', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Nora recommends', 15);
  touch(nora, icon(nora, 'tasks'));
  loseCaret(nora);
  mateo.pen.at('Nora recommends', 0).type('Mateo: ');
  await run(1500);
  touch(nora, title(nora, 'launch'));
  assert.match(nora.pen.where, /^Mateo: Nora recommends\|/);
});

test('a press beside an open menu closes it, and presses nothing', async () => {
  const b = await open('#write');
  const task = () => b.button(/Write to the press list/, '.tk1');
  const state = () => [front(b), b.all('.win').length, b.text('.todo')].join();
  const before = state();
  for (const lies of [task, () => light(b, 'tasks', 'close'), () => title(b, 'still')]) {
    touch(b, menu(b, 'File'));
    assert.ok(isOpen(b));
    touch(b, lies());
    assert.ok(!isOpen(b));
    b.settle();
    assert.equal(state(), before);
  }
  touch(b, task());
  b.settle();
  assert.notEqual(state(), before, 'the next press is a press again');
});

test('one stroke: let go beside the menu, it goes and nothing is chosen; let go on another line than it began on, that one is chosen', async () => {
  const b = await open('?theme=dark#desk');
  const does = (type, one) => b.fire(one, type, { ...b.middle(one), buttons: 1 });
  does('pointerdown', menu(b, 'File'));
  does('pointermove', b.one('.menu button'));
  does('pointerup', b.one('.wall'));
  assert.ok(!isOpen(b));
  does('pointerdown', menu(b, 'View'));
  does('pointerup', menu(b, 'View'));
  assert.ok(isOpen(b), 'let go on its own title it stays');
  const [toLight, toDark] = b.all('.menu:not(.leaving) button');
  let isHeld = false;
  toDark.setPointerCapture = () => (isHeld = true);
  does('pointerdown', toDark);
  does('pointermove', toLight);
  does('pointerup', toLight);
  assert.equal(b.desk.theme, 'light');
  assert.ok(!isOpen(b) && !isHeld, 'held by the first line, a browser would never speak of the second');
});

test('closed and opened again, a window stands where it stood, and green still gives back the size it had', async () => {
  const b = await open();
  const lies = () => {
    const { left, top, width, height, cssText } = b.win('markets').style;
    return [left, top, width, height, /--rh:\d+px/.exec(cssText)[0]].join();
  };
  const again = () => (b.click(light(b, 'markets', 'close')), b.click(icon(b, 'sheets')), lies());
  const bar = b.win('markets').querySelector('.tb');
  b.fire(bar, 'pointerdown', { clientX: 600, clientY: 280 });
  b.fire(bar, 'pointerup', { clientX: 500, clientY: 330 });
  const own = lies();
  assert.equal(again(), own);
  b.click(light(b, 'markets', 'fill'));
  const whole = lies();
  assert.equal(again(), whole);
  b.click(light(b, 'markets', 'fill'));
  assert.equal(lies(), own);
});

test('a window that fills the desk goes on filling it when the browser gets another size', async () => {
  const b = await open('#desk', { size: { w: 1280, h: 800 } });
  b.click(light(b, 'markets', 'fill'));
  Object.assign(b.window, { innerWidth: 1600, innerHeight: 1000 });
  for (const resize of b.window.listeners.get('resize')) resize();
  b.run(200);
  const { left, top, width, height } = b.win('markets').style;
  assert.deepEqual([left, top, width, height], ['12px', '36px', '1576px', '862px']);
});

test('an icon bounces when its app opens, and lies still when a window goes into the Dock, comes out of it, or is one more', async () => {
  const more = { type: 'file', id: 'second', order: 20, kind: 'sheet', title: 'Second table', people: [] };
  const b = await open('#write', { place: new Place({ docs: [...kelvin(), more] }) });
  const drawing = icon(b, 'sheets').querySelector('.ic');
  const bounces = (run) => {
    run();
    let isMoved = false;
    for (let i = 0; i < 45; i++) isMoved = (b.frame(), isMoved || drawing.style.transform !== '');
    return isMoved;
  };
  assert.ok(bounces(() => b.desk.open('markets')));
  assert.ok(!bounces(() => b.tap(light(b, 'markets', 'away'))));
  assert.ok(!bounces(() => b.tap(icon(b, 'sheets'))));
  assert.ok(!bounces(() => b.desk.open('second')));
});

test('the Dock doesn’t wake for a window that is dragged over it', async () => {
  const b = await open();
  const [bar, tasks] = [b.win('markets').querySelector('.tb'), icon(b, 'tasks')];
  b.fire(bar, 'pointerdown', { clientX: 600, clientY: 280 });
  b.fire(tasks, 'pointermove', { ...b.middle(tasks), buttons: 1 });
  assert.ok(!b.has('.di.named'));
  b.fire(bar, 'pointerup', b.middle(tasks));
  b.fire(tasks, 'pointermove', b.middle(tasks));
  assert.ok(b.has('.di.named'), 'let go, the pointer is only a pointer again');
});

test('when a menu sends the front window away, the next arrow goes to the table', async () => {
  for (const [name, words] of [['App', /^Hide Tasks$/], ['File', /^Close Window$/], ['Window', /^Minimise$/], ['App', /^Quit Tasks$/]]) {
    const b = await open();
    b.click('.tr[data-market="IT"]');
    b.click(icon(b, 'tasks'));
    assert.ok(b.document.activeElement === b.document.body);
    b.fire(menu(b, name), 'pointerdown');
    const line = b.button(words, '.menu button');
    b.fire(line, 'pointermove', { buttons: 1 });
    b.document.body.focus();
    assert.ok(b.document.activeElement === line);
    b.fire(line, 'pointerup');
    assert.equal(front(b), 'markets');
    b.press('ArrowDown');
    assert.equal(b.one('.tr.on').dataset.market, 'DK', String(words));
  }
});

function half(b) {
  b.desk.open('markets', { edit: 'GB' });
  b.document.writes('71');
  return b.one('.cell input');
}

const stock = (b) => b.desk.content.one('market', 'GB').stock;
function stillWriting(b, field) {
  assert.ok(field.isConnected && b.document.activeElement === field);
  assert.equal(field.value, '71');
  assert.equal(stock(b), 6200);
}

test('the press that leaves a menu cannot save a number or close a window', async () => {
  const b = await open();
  const field = half(b);
  const close = light(b, 'markets', 'close');
  for (const target of [b.one('.tr[data-market="IT"]'), close]) {
    touch(b, menu(b, 'File'));
    touch(b, target);
    assert.ok(!isOpen(b));
    assert.equal(front(b), 'markets');
    stillWriting(b, field);
  }
  touch(b, close);
  assert.equal(front(b), 'launch');
  assert.equal(stock(b), 71);
});

test('a number stays in the hand through ⌘-drag, a light behind and a look in the Dock', async () => {
  const b = await open('?theme=light#beside');
  const field = half(b);
  const page = b.win('launch');
  const before = page.getBoundingClientRect();
  const drag = (one, dx) => {
    const at = { ...b.middle(one), metaKey: true };
    b.fire(one, 'pointerdown', at);
    b.fire(one, 'pointerup', { ...at, clientX: at.clientX + dx });
    b.settle();
    assert.equal(front(b), 'markets');
    stillWriting(b, field);
  };
  drag(page.querySelector('.tb'), 10);
  assert.equal(page.getBoundingClientRect().left, before.left + 10);
  drag(page.querySelector('[data-edge="w"]'), 24);
  assert.equal(page.getBoundingClientRect().width, before.width - 24);
  touch(b, light(b, 'launch', 'fill'));
  assert.equal(front(b), 'markets');
  stillWriting(b, field);
  const app = icon(b, 'document');
  for (const type of ['pointerdown', 'pointerup']) b.fire(app, type, { button: 2 });
  assert.ok(isOpen(b));
  b.key('Escape');
  stillWriting(b, field);
  b.key('Escape');
  assert.equal(stock(b), 6200);
  assert.ok(!b.has('.cell input'));
});

test('back from search or the Window menu the keys still go to the number', async () => {
  const b = await open();
  const field = half(b);
  for (const atOnce of [true, false]) {
    b.command('k');
    if (!atOnce) b.settle();
    touch(b, b.one('.veil'));
    await null;
    stillWriting(b, field);
    b.settle();
    assert.ok(!b.has('.cmd'));
  }
  touch(b, menu(b, 'Window'));
  touch(b, b.button(/Launch markets/, '.menu button'));
  stillWriting(b, field);
});

test('answering a question and pressing the sign in the menu bar leave a half-written number alone', async () => {
  const b = await open();
  const field = half(b);
  b.desk.notes.ask('one', () => ({ says: 'About one?', choices: [{ text: 'Fine' }] }));
  touch(b, b.button(/^Fine$/, '.note.asks button'));
  b.settle();
  assert.ok(!b.has('.note.asks'));
  stillWriting(b, field);
  const sign = b.document.createElement('button');
  sign.className = 'told';
  b.one('.menubar').append(sign);
  touch(b, sign);
  stillWriting(b, field);
});

test('a finger that slides off a line chooses nothing, even when the browser held it there', async () => {
  const b = await open();
  b.tap(menu(b, 'File'));
  const line = b.button(/^Close Window$/, '.menu button');
  let held = true;
  line.hasPointerCapture = (id) => held && id === 7;
  line.releasePointerCapture = (id) => (held = id !== 7);
  b.fire(line, 'pointerdown', { ...b.middle(line), pointerId: 7 });
  const wall = b.one('.wall');
  b.fire(held ? line : wall, 'pointerup', { ...b.middle(wall), pointerId: 7 });
  assert.ok(!isOpen(b));
  assert.equal(front(b), 'markets');
});

test('a cancelled stroke ends there, even if another menu opens before the finger lifts', async () => {
  const b = await open();
  const file = menu(b, 'File');
  b.fire(file, 'pointerdown');
  b.fire(file, 'pointercancel');
  assert.ok(!isOpen(b));
  b.fire(file, 'click', { detail: 0 });
  b.fire(b.button(/^Close Window$/, '.menu:not(.leaving) button'), 'pointerup');
  assert.ok(isOpen(b));
  assert.equal(front(b), 'markets');
});

test('a table reopened on a smaller screen fits inside it', async () => {
  const b = await open();
  b.click(light(b, 'markets', 'close'));
  Object.assign(b.window, { innerWidth: 1000, innerHeight: 700 });
  for (const resize of b.window.listeners.get('resize')) resize();
  b.run(200);
  b.click(icon(b, 'sheets'));
  const { left, right, top, bottom } = b.win('markets').getBoundingClientRect();
  assert.ok(left >= 0 && right <= 1000 && top >= 32 && bottom <= 700);
});

test('changing the answer under Tab leaves the keys in search, then Escape gives them back', async () => {
  const b = await open();
  b.click('.tr[data-market="IT"]');
  b.ask('uk');
  const field = b.one('.cmd input');
  b.press('Tab');
  assert.ok(b.document.activeElement === b.one('.ans .go'));
  assert.ok(b.has('.cmd .mir.off'));
  b.press('ArrowDown');
  assert.ok(!b.has('.cmd .mir.off'));
  assert.ok(b.document.activeElement === field && field.value === 'uk');
  b.press('Escape');
  b.press('ArrowDown');
  assert.equal(b.one('.tr.on').dataset.market, 'DK');
});

test('holding ⌘K only opens once and composing a letter keeps Escape', async () => {
  const b = await open('?theme=light#desk', { calm: true });
  b.ask('uk');
  const field = b.one('.cmd input');
  assert.ok(b.press('k', { metaKey: true, repeat: true }).prevented);
  assert.ok(b.desk.palette.isOpen && b.document.activeElement === field);
  assert.ok(!b.press('Escape', { isComposing: true }).prevented);
  assert.ok(b.desk.palette.isOpen && field.value === 'uk');
  b.command('k');
  assert.ok(!b.desk.palette.isOpen);
});
