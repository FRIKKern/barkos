import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { dice } from './help/dice.js';
import { sit } from './help/pages.js';
import { rulesOf, readStyles } from './stand-in/boxes.js';
import { open } from './stand-in/browser.js';

/** What somebody who comes from a Mac expects of the windows, the Dock and the keys. */

const box = (one) => one.getBoundingClientRect();
const light = (b, file, name) => b.win(file).querySelector(`[data-window-act="${name}"]`);
const icon = (b, app) => b.all('.di').find((one) => one.dataset.app === app);
const front = (b) => b.desk.windows.front()?.id;
const lines = (b) => b.all('.menu:not(.leaving) button');
const words = (one) => one.childNodes.find((node) => node.nodeType === 3).data;
const line = (b, text) => lines(b).find((one) => words(one) === text);
const sees = (b) => b.all('.win').filter((one) => one.style.display !== 'none').sort((a, c) => a.style.zIndex - c.style.zIndex).map((one) => one.dataset.file).join(' ');

/** A finger that does what a browser does with the keys too. */
function touch(b, one, more = {}) {
  const at = { ...b.middle(one), ...more };
  b.fire(one, 'pointerdown', at);
  const next = one.closest('button, input');
  if (!b.fire(one, 'mousedown', at).prevented) next ? next.focus() : b.document.activeElement.blur();
  b.fire(one, 'pointerup', at);
  if (one.isConnected && !at.button) b.fire(one, 'click', at);
}
const second = (b, one) => (b.fire(one, 'pointerdown', { ...b.middle(one), button: 2 }), b.fire(one, 'pointerup', { ...b.middle(one), button: 2 }), b.fire(one, 'contextmenu', { button: 2 }));

/** Three tables, so that one app has several windows. */
const table = (id, title, order) => ({ type: 'file', id, order, kind: 'sheet', title, people: [] });
async function tables(scene = '#write', how = {}) {
  const b = await open(scene, { place: new Place({ docs: [...kelvin(), table('second', 'Second table', 20), table('third', 'Third table', 21)] }), ...how });
  for (const id of ['markets', 'second', 'third']) b.desk.open(id);
  b.settle();
  return b;
}

// ---------- the lights ----------

test('three lights stand 20 px apart, meet and never overlap, and say what they do', async () => {
  const b = await open();
  const lights = b.win('markets').querySelectorAll('.ctl button');
  assert.deepEqual(lights.map((one) => one.getAttribute('aria-label')), ['Close', 'Minimise', 'Fill the desk']);
  assert.ok(lights.every((one) => !one.hasAttribute('title') && one.querySelector('svg')));
  const rule = (selector) => rulesOf(readStyles()).filter((one) => one.selector === selector).map(({ body }) => body).join(';');
  assert.match(rule('.ctl button'), /width: 20px; height: 28px/);
  assert.match(rule('.ctl button::before'), /inset: 8px 4px;.*background: var\(--unlit\)/, '12 by 12, and grey');
  assert.match(rule('.win.on .ctl button::before'), /var\(--light\)/);
  assert.match(rule('.ctl:hover button::before'), /var\(--light\)/, 'near the pointer, also behind');
  assert.match(rule('.ctl:hover svg'), /opacity: 1/);
  assert.match(rule('.ctl:has(:focus-visible) svg'), /opacity: 1/);
});

test('the lights of a window behind work, and it stays behind', async () => {
  const b = await tables();
  touch(b, light(b, 'second', 'fill'));
  b.settle();
  assert.equal(sees(b), 'still tasks launch markets second third');
  assert.equal(box(b.win('second')).width, 1576);
  touch(b, light(b, 'second', 'away'));
  b.settle();
  assert.equal(sees(b), 'still tasks launch markets third');
  touch(b, light(b, 'markets', 'close'));
  b.settle();
  assert.equal(sees(b), 'still tasks launch third');
  assert.equal(front(b), 'third');
});

test('with ⌘ a window behind is moved where it lies; without, it comes to the front', async () => {
  const b = await open();
  const bar = b.win('launch').querySelector('.tb');
  const { left } = box(b.win('launch'));
  const drag = (more) => {
    b.fire(bar, 'pointerdown', { clientX: 300, clientY: 80, ...more });
    b.fire(bar, 'pointerup', { clientX: 350, clientY: 80, ...more });
    b.settle();
  };
  drag({ metaKey: true });
  assert.equal(box(b.win('launch')).left, left + 50);
  assert.equal(front(b), 'markets');
  drag({});
  assert.equal(box(b.win('launch')).left, left + 100);
  assert.equal(front(b), 'launch');
});

test('the words you are writing keep the keys while you see to a window behind', async () => {
  const b = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  b.pen.at('Nora recommends');
  const keys = () => b.document.activeElement === b.pen.box;
  assert.ok(keys());
  touch(b, light(b, 'tasks', 'fill'));
  touch(b, b.win('still').querySelector('.title'), { metaKey: true });
  touch(b, light(b, 'still', 'close'));
  second(b, icon(b, 'tasks'));
  b.press('Escape');
  touch(b, icon(b, 'document'));
  b.settle();
  assert.ok(keys());
  touch(b, icon(b, 'tasks'));
  assert.ok(!keys(), 'the page isn’t in front any more, so nothing more is written in it');
});

test('from ⌘K, too, the keys don’t go back to a window that has come behind', async () => {
  const b = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  b.pen.at('Nora recommends');
  b.ask('tasks');
  b.press('Enter');
  b.settle();
  assert.equal(front(b), 'tasks');
  assert.ok(b.document.activeElement !== b.pen.box);
});

test('when the front window goes, the next one is in front and has the keys', async () => {
  const b = await tables();
  for (const [name, next] of [['close', 'second'], ['away', 'markets']]) {
    touch(b, light(b, front(b), name));
    assert.equal(front(b), next);
    assert.equal(b.document.activeElement.closest('.win')?.dataset.file, next);
    b.settle();
  }
});

// ---------- the Dock ----------

test('an app comes forward with all its windows, in the order they had', async () => {
  const b = await tables();
  b.desk.open('second');
  b.desk.open('tasks');
  assert.equal(sees(b), 'still launch markets third second tasks');
  touch(b, icon(b, 'sheets'));
  assert.equal(sees(b), 'still launch tasks markets third second');
  b.settle();
  const picture = () => b.all('.win').map((one) => one.html).join();
  const before = picture();
  touch(b, icon(b, 'sheets'));
  for (let i = 0; i < 6; i++) {
    b.frame();
    assert.equal(picture(), before, 'in front already, nothing happens');
  }
});

test('if it is in front already nothing happens, also with a window in the Dock; if all are there, the last one comes back', async () => {
  const b = await tables();
  for (const id of ['second', 'third']) touch(b, light(b, id, 'away'));
  b.settle();
  touch(b, icon(b, 'sheets'));
  b.settle();
  assert.equal(sees(b), 'still tasks launch markets');
  touch(b, light(b, 'markets', 'away'));
  b.settle();
  for (const [app, id] of [['sheets', 'markets'], ['sheets', 'markets']]) {
    touch(b, icon(b, app));
    b.settle();
    assert.equal(front(b), id);
  }
  touch(b, light(b, 'markets', 'close'));
  b.settle();
  touch(b, icon(b, 'sheets'));
  b.settle();
  assert.equal(front(b), 'third');
  assert.equal(b.win('second').style.display, 'none');
});

test('the second button, ctrl and a long press open the same menu, and the app stays shut', async () => {
  const ways = {
    second,
    ctrl: (b, one) => (touch(b, one, { ctrlKey: true }), b.fire(one, 'contextmenu')),
    long(b, one) {
      b.fire(one, 'pointerdown', b.middle(one));
      b.run(450);
      assert.equal(b.has('.menu'), false, 'not before');
      b.run(80);
      assert.ok(b.has('.menu'));
      b.fire(one, 'pointerup', b.middle(one));
      b.fire(one, 'click', b.middle(one));
    },
  };
  for (const [name, way] of Object.entries(ways)) {
    const b = await open('#write');
    way(b, icon(b, 'sheets'));
    b.settle();
    assert.deepEqual(lines(b).map(words), ['Open'], name);
    assert.ok(!b.win('markets'), `${name} is no press`);
    touch(b, line(b, 'Open'));
    b.settle();
    assert.equal(front(b), 'markets');
    assert.equal(b.has('.menu'), false);
    touch(b, icon(b, 'tasks'));
    assert.equal(front(b), 'tasks', 'the next press is a press again');
  }
});

test('a short press, or one that slides off, opens no menu afterwards', async () => {
  const b = await open('#write');
  const one = icon(b, 'pictures');
  touch(b, one);
  b.run(300);
  b.fire(one, 'pointerdown', b.middle(one));
  b.run(300);
  assert.equal(b.has('.menu'), false, 'each press counts from its own beginning');
  b.fire(one, 'pointermove', { clientX: 10, clientY: 10 });
  b.run(600);
  assert.equal(b.has('.menu'), false);
});

test('one long stroke opens the menu and chooses in it', async () => {
  const b = await open('#write');
  const one = icon(b, 'tasks');
  b.fire(one, 'pointerdown', b.middle(one));
  b.run(520);
  b.fire(line(b, 'Hide'), 'pointermove', { buttons: 1 });
  assert.ok(line(b, 'Hide').classList.contains('at'));
  b.fire(line(b, 'Hide'), 'pointerup');
  b.settle();
  assert.equal(sees(b), 'still launch');
});

test('the menu of an open app knows its windows, which is in front and which are in the Dock', async () => {
  const b = await tables();
  touch(b, light(b, 'second', 'away'));
  b.settle();
  const sheets = () => (second(b, icon(b, 'sheets')), lines(b));
  assert.deepEqual(sheets().map(words), ['Launch markets', 'Second table', 'Third table', 'Hide', 'Quit']);
  const marks = lines(b).map((one) => one.querySelector('.ic').children[0]?.html ?? '');
  assert.ok(!marks[0] && marks[1] && marks[2] && marks[1] !== marks[2] && !marks[3]);
  touch(b, line(b, 'Second table'));
  b.settle();
  assert.equal(front(b), 'second');
  assert.equal(b.win('second').style.display, '');
  sheets();
  touch(b, line(b, 'Hide'));
  assert.equal(sees(b), 'still tasks launch');
  assert.ok(sheets().some((one) => words(one) === 'Show'));
  touch(b, line(b, 'Show'));
  assert.equal(sees(b), 'still tasks launch markets third second');
  sheets();
  touch(b, line(b, 'Quit'));
  b.settle();
  assert.equal(sees(b), 'still tasks launch');
  assert.deepEqual(sheets().map(words), ['Open']);
});

test('with every window in the Dock there is nothing to hide', async () => {
  const b = await open('#write');
  b.click(light(b, 'tasks', 'away'));
  second(b, icon(b, 'tasks'));
  assert.ok(line(b, 'Hide').disabled);
});

test('while a menu is open the Dock says no names, and the first press on an icon only closes it', async () => {
  const b = await open('#write');
  const over = (one) => b.fire(one, 'pointermove', b.middle(one));
  over(icon(b, 'tasks'));
  assert.ok(b.has('.di.named'));
  second(b, icon(b, 'tasks'));
  assert.ok(!b.has('.di.named'));
  over(icon(b, 'sheets'));
  assert.ok(!b.has('.di.named'));
  touch(b, icon(b, 'sheets'));
  b.settle();
  assert.equal(b.has('.menu'), false);
  assert.ok(!b.win('markets'));
});

test('from the keyboard arrow up opens it, letters choose, and Escape gives the keys back', async () => {
  const b = await open('#write');
  const one = icon(b, 'tasks');
  one.focus();
  b.press('ArrowUp');
  assert.equal(one.getAttribute('aria-expanded'), 'true');
  b.press('q');
  assert.equal(words(b.one('.menu .at')), 'Quit');
  b.press('ArrowRight');
  assert.ok(line(b, 'Quit'), 'the arrows to the side don’t lead to the menu bar');
  b.press('Escape');
  b.settle();
  assert.equal(b.has('.menu'), false);
  assert.ok(b.document.activeElement === one);
  assert.equal(one.getAttribute('aria-expanded'), 'false');
  b.press('ArrowUp');
  b.press('h');
  b.press('Enter');
  b.settle();
  assert.equal(sees(b), 'still launch');
});

// ---------- an app of its own ----------

test('⌘W closes the front window where BarkOS is an app of its own, and never BarkOS', async () => {
  const b = await tables('#write', { installed: true });
  b.desk.open('markets', { edit: 'GB' });
  b.one('.cell input').value = '6500';
  const w = (more) => b.press('w', { metaKey: true, ...more });
  assert.ok(w().prevented);
  assert.equal(b.desk.content.one('market', 'GB').stock, 6500, 'saved first');
  assert.equal(front(b), 'third');
  assert.ok(w({ repeat: true }).prevented);
  assert.equal(front(b), 'third', 'a key that is held closes one');
  for (let i = 0; i < 9; i++) assert.ok(w().prevented);
  b.settle();
  assert.equal(b.has('.win'), false);
});

test('⌘W is the browser’s in a tab, and the menu shows it only where it works', async () => {
  for (const installed of [false, true]) {
    const b = await open('#desk', { installed });
    const event = b.press('w', { metaKey: true });
    assert.equal(Boolean(event.prevented), installed);
    assert.equal(front(b), installed ? 'launch' : 'markets');
    b.click(b.button(/^File$/, '.mi'));
    assert.equal(Boolean(line(b, 'Close Window').querySelector('.k')), installed);
  }
});

test('the frame Chrome draws round the app has the tone of the desk', async () => {
  const b = await open('?theme=dark#desk');
  const tone = () => b.document.querySelector('meta[name="theme-color"]').getAttribute('content');
  assert.equal(tone(), '#101011');
  b.desk.look.to('light');
  assert.equal(tone(), '#ececed');
});

test('the browser’s own menu only comes up where there are words', async () => {
  const b = await open('#write');
  const stopped = (one) => Boolean(b.fire(one, 'contextmenu').prevented);
  for (const selector of ['.wall', '.menubar', '.mi', '.dock', '.di', '.tb', '.ctl button', '[data-edge]']) assert.ok(stopped(b.one(selector)), selector);
  assert.ok(stopped(b.element));
  assert.ok(!stopped(b.one('.page p')));
  b.desk.open('files');
  b.desk.open('markets');
  const plain = ['.tk1', '.still', '.live', '.win.files .tr', '.win.sheets .tr'];
  assert.deepEqual(plain.filter((selector) => !stopped(b.one(selector))), []);
  b.command('k');
  assert.ok(!stopped(b.one('.cmd input')));
});

// ---------- in every order ----------

/** What is always so, whatever has been done and however fast. */
function whole(b, said) {
  const { list } = b.desk.windows;
  const lying = list.filter(({ away, hidden }) => !away && !hidden);
  const top = lying.sort((a, c) => c.z - a.z)[0];
  assert.deepEqual(b.all('.win.on').map((one) => one.dataset.file), top ? [top.id] : [], `${said}: one is in front`);
  const keys = b.document.activeElement.closest('.win');
  assert.ok(!keys || keys === top?.frame.element, `${said}: the keys are in ${keys?.dataset.file}`);
  assert.equal(new Set(list.map(({ z }) => z)).size, list.length, `${said}: two lie in one place`);
}
/** And what is so when all has come to rest. */
function rests(b, said) {
  for (const { id, away, hidden, frame } of b.desk.windows.list) {
    const { style } = frame.element;
    assert.equal(style.display === 'none', away || hidden, `${said}: ${id}`);
    if (!away && !hidden) assert.equal(style.transform + style.opacity + style.pointerEvents + style.willChange, '', `${said}: ${id}`);
    const { x, y, w } = frame.place;
    assert.ok(y >= 32 && y <= 952 && x <= 1520 && x + w >= 80, `${said}: ${id} is out of reach`);
  }
  assert.ok(!b.element.querySelector('.win.gone'), said);
}

test('windows can be opened, moved, filled, put away, hidden and closed in any order, also in the middle of a movement', async () => {
  for (let seed = 1; seed <= 16; seed++) {
    const roll = dice(seed);
    const b = await tables('#write', { calm: seed % 8 === 0 });
    const pick = (of) => of[roll(of.length)];
    const done = [];
    for (let i = 0; i < 40; i++) {
      const seen = b.all('.win').filter((one) => one.style.display !== 'none' && one.style.pointerEvents !== 'none');
      const one = pick(seen);
      const what = pick(one ? ['close', 'away', 'away', 'fill', 'fill', 'drag', 'press', 'dock', 'dock', 'hide', 'show', 'open'] : ['dock', 'show', 'open']);
      done.push(`${what} ${one?.dataset.file ?? ''}`);
      if (['close', 'away', 'fill'].includes(what)) touch(b, one.querySelector(`[data-window-act="${what}"]`));
      if (what === 'press') touch(b, one.querySelector('.title'));
      if (what === 'dock') touch(b, pick(b.all('.di')));
      if (what === 'open') b.desk.open(pick(['markets', 'second', 'third', 'launch', 'tasks']));
      if (what === 'show') b.desk.windows.showAll();
      if (what === 'hide') b.desk.windows.hide((window) => window.id === one.dataset.file || window.app.id === b.desk.windows.get(one.dataset.file).app.id);
      if (what === 'drag') {
        const bar = one.querySelector('.tb');
        const more = { metaKey: roll(2) === 0 };
        b.fire(bar, 'pointerdown', { clientX: 500, clientY: 300, ...more });
        b.run(roll(60));
        b.fire(bar, 'pointermove', { clientX: 500 + roll(900) - 450, clientY: 300 + roll(900) - 450, ...more });
        b.run(roll(60));
        b.fire(bar, 'pointerup', { clientX: 500 + roll(900) - 450, clientY: 300 + roll(900) - 450, ...more });
      }
      const said = `${seed}: ${done.slice(-6).join(', ')}`;
      whole(b, said);
      b.run(pick([0, 17, 60, 140, 400]));
      if (i % 10 === 9) {
        b.settle();
        rests(b, said);
      }
    }
  }
});
