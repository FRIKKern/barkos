import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WIN, ask, cites, field, go, sit, stock } from './help/barkbot.js';
import { Pen } from './stand-in/pen.js';
import { Element } from './stand-in/tree.js';

/** A file beside the conversation, or in front of it: who has the keys, and where you were in it. */

const PANE = `${WIN} .pane`;
const places = async (how) => {
  const b = await sit({ address: '#desk', ...how });
  for (const id of ['markets', 'launch', 'tasks']) b.desk.windows.close(id);
  await b.rest();
  return b;
};
const lead = (b, type, id) => b.click(cites(b, type).find(({ dataset }) => dataset.id === id));
const front = (b) => b.all(`${PANE} .tab.on`).map(({ dataset }) => dataset.tab).join();
const words = (b) => b.one(`${PANE} .page`).textContent;
const isIn = (b, box) => b.one(box).contains(b.document.activeElement);
const byFinger = (b, one) => {
  const at = { ...b.middle(one), pointerType: 'touch' };
  for (const type of ['pointerdown', 'pointerup', 'click']) b.fire(one, type, at);
  b.settle();
};
/** A page of your own, in the tab. Nora's is opened for reading (document/index.js). */
const mine = (b) => {
  const [id, title] = ['mine', 'Mine'];
  b.desk.commit({ label: 'Make a page', edits: [{ type: 'page', id, set: { title } }, { type: 'file', id, set: { kind: 'page', title, people: [], order: 99 } }] });
  b.desk.windows.get('barkbot').work.tabs.open(id);
  b.settle();
};
const inDock = (b) => b.all('.di').find((one) => one.dataset.app === 'barkbot');

/** A window with room for one at a time, as the style sheets have it: what is not in front has no width. @param {any} t */
function narrow(t) {
  const { get, ...how } = Object.getOwnPropertyDescriptor(Element.prototype, 'offsetWidth');
  const window = { isAway: false }; // in the Dock
  t.after(() => Object.defineProperty(Element.prototype, 'offsetWidth', { ...how, get }));
  Object.defineProperty(Element.prototype, 'offsetWidth', {
    ...how,
    get() {
      const bot = this.closest('.bot');
      const name = ['pane', 'talks', 'talk'].find((one) => this.classList.contains(one));
      if (!bot || !name) return get.call(this);
      const seen = bot.classList.contains('reading') ? 'pane' : bot.classList.contains('listing') ? 'talks' : 'talk';
      return name === seen && !window.isAway ? 400 : 0;
    },
  });
  return window;
}

/** A box that says it stands at the top, and can’t be rolled, while nobody sees it. */
function rollsInSight(b, box) {
  const pane = b.one(PANE);
  const isSeen = () => pane.offsetWidth > 0 && box.isConnected;
  let top = 0;
  Object.defineProperty(box, 'scrollTop', { get: () => (isSeen() ? top : 0), set: (to) => isSeen() && (top = Math.max(0, to)) });
  return { roll: (to) => ((box.scrollTop = to), b.fire(box, 'scroll')), forget: () => (top = 0) };
}

/** Tells the desk of a new width when the test says so. */
async function measured() {
  const b = await places({ isOpen: false });
  const watchers = new Set();
  b.window.ResizeObserver = class {
    constructor(tell) { this.tell = tell; }
    observe() { watchers.add(this); }
    unobserve() {}
    disconnect() { watchers.delete(this); }
  };
  b.desk.open('barkbot');
  await b.rest();
  return { b, watchers, isLaid: () => [...watchers].forEach(({ tell }) => tell([])) };
}

test('opened again from the Dock with the file in front, the file has the keys, and the first letter stands in it', async (t) => {
  narrow(t);
  const b = await places();
  mine(b);
  b.click(`${WIN} [data-window-act="close"]`);
  b.click(inDock(b));
  assert.equal(b.one(PANE).offsetWidth, 400, 'the file is all there is to see');
  assert.equal(isIn(b, PANE), true);
  const before = words(b).length;
  b.document.activeElement.blur();
  b.press('Q');
  assert.deepEqual([words(b).length, words(b).includes('Q'), field(b).value, isIn(b, PANE)], [before + 1, true, '', true]);
});

test('opened with a finger it asks for no keyboard, and the first letter from a real one stands in the file', async (t) => {
  narrow(t);
  const b = await places();
  mine(b);
  b.click(`${WIN} [data-window-act="close"]`);
  byFinger(b, inDock(b));
  assert.equal(b.document.activeElement, b.document.body);
  const before = words(b).length;
  b.press('Q');
  assert.deepEqual([words(b).length, words(b).includes('Q'), field(b).value], [before + 1, true, '']);
  b.click(`${PANE} [data-act="back"]`);
  b.document.activeElement.blur();
  b.press('Q');
  assert.equal(b.document.activeElement, field(b), 'and in the conversation it is the field that has them');
});

test('a page a finger has just turned to has the first letter too', async (t) => {
  narrow(t);
  const b = await places();
  mine(b);
  b.click(`${PANE} [data-act="back"]`);
  byFinger(b, b.one(`${WIN} [data-act="file"]`));
  b.document.activeElement.blur();
  b.press('Q');
  assert.deepEqual([words(b).includes('Q'), field(b).value], [true, '']);
});

test('a file that has gone to a window of its own leaves the keys with its tab, and not with a field nobody sees', async (t) => {
  narrow(t);
  const b = await places();
  b.click(stock(b));
  b.desk.open('markets');
  b.click(inDock(b));
  assert.deepEqual([b.has(`${PANE} .own`), isIn(b, `${PANE} .tab`)], [true, true]);
});

test('in the Dock you are in no file, and Follow chat goes on', async (t) => {
  const window = narrow(t);
  const b = await places();
  b.click(`${WIN} .follow`);
  b.click(stock(b));
  b.click(`${PANE} [data-act="back"]`);
  ask(b, 'Who has work left?');
  b.document.activeElement.blur();
  window.isAway = true;
  await b.rest();
  assert.equal(front(b), 'tasks');
});

test('in a table the first letter brings the keys to the table, and not to a field nobody sees', async (t) => {
  narrow(t);
  const b = await places();
  b.click(stock(b));
  b.click(`${WIN} [data-window-act="close"]`);
  byFinger(b, inDock(b));
  b.press('ArrowDown');
  b.press('Q');
  assert.equal(isIn(b, PANE), true);
});

test('where you were in a file is remembered while it is seen, also when the conversation has been in front of it', async (t) => {
  narrow(t);
  const b = await places();
  b.click(stock(b));
  const { roll, forget } = rollsInSight(b, b.one(`${PANE} .rows`));
  roll(90);
  b.click(`${PANE} [data-act="back"]`);
  go(b, 'left');
  forget(); // it is off the page
  go(b, 'unblock');
  assert.equal(b.one(PANE).offsetWidth, 0);
  b.click(`${WIN} [data-act="file"]`);
  assert.equal(b.one(`${PANE} .rows`).scrollTop, 90);
});

test('a file that comes into sight without the keys is rolled to where you were too, and nothing asks for that once the window is closed', async (t) => {
  narrow(t);
  const { b, watchers, isLaid } = await measured();
  b.click(stock(b));
  const { roll, forget } = rollsInSight(b, b.one(`${PANE} .rows`));
  roll(90);
  b.click(`${PANE} [data-act="back"]`);
  go(b, 'left');
  forget();
  go(b, 'unblock');
  isLaid();
  byFinger(b, b.one(`${WIN} [data-act="file"]`));
  assert.equal(isIn(b, PANE), false);
  isLaid();
  assert.equal(b.one(`${PANE} .rows`).scrollTop, 90);
  roll(40);
  isLaid();
  assert.equal(b.one(`${PANE} .rows`).scrollTop, 40, 'and only once');
  b.click(`${WIN} [data-window-act="close"]`);
  assert.equal(watchers.size, 0);
});

test('what Follow chat shows behind the conversation is at the right place when you turn to it', async (t) => {
  narrow(t);
  const b = await places();
  b.click(`${WIN} .follow`);
  ask(b, 'Who has work left?');
  await b.rest();
  const chosen = () => b.all(`${PANE} .tk1.on`).length;
  assert.deepEqual([front(b), chosen(), b.one(PANE).offsetWidth], ['tasks', 0, 0]);
  b.click(`${WIN} [data-act="file"]`);
  assert.equal(chosen(), 1);
});

test('what you press is shown, and not what Follow chat had ready behind the conversation', async (t) => {
  narrow(t);
  for (const press of [(b, cite) => b.click(cite), (b, cite) => (cite.focus(), b.key('Enter'))]) {
    const { b, isLaid } = await measured();
    b.click(`${WIN} .follow`);
    ask(b, 'Who has work left?');
    await b.rest();
    const [first, second] = b.all(`${WIN} .talk [data-type="task"]`).slice(-2);
    assert.notEqual(first.dataset.id, second.dataset.id);
    assert.deepEqual([front(b), b.one(PANE).offsetWidth], ['tasks', 0]);
    press(b, second);
    isLaid();
    b.settle();
    const chosen = () => b.all(`${PANE} .tk1.on`).map(({ dataset }) => dataset.task);
    assert.deepEqual(chosen(), [second.dataset.id]);
    const here = b.one(`${WIN} [data-talk].on`).dataset.talk;
    go(b, here === 'left' ? 'unblock' : 'left');
    go(b, here);
    b.click(`${WIN} [data-act="file"]`);
    isLaid();
    assert.deepEqual(chosen(), [second.dataset.id], 'also when you come back to it');
  }
});

test('what you press stays in sight, and where you were in the file before does not come back', async (t) => {
  narrow(t);
  const { b, isLaid } = await measured();
  b.click(stock(b));
  const { roll, forget } = rollsInSight(b, b.one(`${PANE} .rows`));
  const top = () => b.one(`${PANE} .rows`).scrollTop;
  const away = () => {
    b.click(`${PANE} [data-act="back"]`);
    go(b, 'left');
    forget();
    go(b, 'unblock');
  };
  roll(90);
  away();
  b.click(stock(b));
  isLaid();
  assert.equal(top(), 0, 'the table is where the market is');
  away();
  b.click(`${WIN} [data-act="file"]`);
  isLaid();
  assert.equal(top(), 0, 'also when you come back to it');
});

test('the keys go to where you wrote last on a page, and it isn’t rolled away from what you read', async (t) => {
  narrow(t);
  const b = await places();
  const turn = () => {
    b.one(`${PANE} .page`).scrollTop = 700;
    b.click(`${PANE} [data-act="back"]`);
    b.click(`${WIN} [data-act="file"]`);
    return [b.one(`${PANE} .page`).scrollTop, isIn(b, `${PANE} .page`)];
  };
  mine(b);
  assert.deepEqual(turn(), [700, true]);
  b.click(`${PANE} [data-act="back"]`);
  lead(b, 'decision', 'february');
  new Pen(b, `${PANE} .page`).into(b.one(`${PANE} [data-para="title"]`), 0);
  assert.deepEqual(turn(), [700, true]);
});

test('whoever comes to a file with Tab is in it, also while ⌘K has the keys', async () => {
  const b = await places();
  b.click(`${WIN} .follow`);
  b.click(stock(b));
  ask(b, 'Who has work left?');
  b.one(`${PANE} .rows`).focus();
  b.command('k');
  await b.rest();
  assert.equal(front(b), 'markets');
  b.press('Escape');
  field(b).focus(); // and back with Tab
  ask(b, 'Who has work left?');
  b.command('k');
  await b.rest();
  assert.equal(front(b), 'tasks');
});

test('Follow chat leaves the file that has the keys, also when the last press was in the conversation', async () => {
  const b = await places();
  b.click(`${WIN} .follow`);
  b.click(stock(b));
  ask(b, 'Who has work left?');
  b.one(`${PANE} .rows`).focus();
  b.tap(`${WIN} .log`); // not every browser takes the keys away for that
  await b.rest();
  assert.deepEqual([front(b), isIn(b, PANE)], ['markets', true]);
});

test('a question a finger has asked in ⌘K leaves the first letter to the conversation', async () => {
  const b = await places();
  mine(b);
  byFinger(b, b.one(`${PANE} .page`));
  b.desk.open('barkbot', { ask: 'What blocks the launch?' });
  b.document.activeElement.blur();
  b.press('Q');
  assert.deepEqual([b.document.activeElement === field(b), words(b).includes('Q')], [true, false]);
});

test('a file + opens has the keys after a mouse, and not after a finger', async () => {
  const b = await places();
  lead(b, 'decision', 'february');
  const opens = (press) => {
    press(b.one(`${PANE} [data-act="add"]`));
    press(b.all('.menu:not(.leaving) button').find((one) => one.textContent === 'Launch markets'));
    return [front(b), isIn(b, `${PANE} .spot`)];
  };
  assert.deepEqual(opens((one) => byFinger(b, one)), ['markets', false]);
  b.click(b.all(`${PANE} .tab [data-act="shut"]`).at(-1));
  assert.deepEqual(opens((one) => b.click(one)), ['markets', true]);
});

test('from the keyboard, what is cited takes the place of a number half written, and the keys stay where they were', async () => {
  const b = await places();
  b.click(stock(b));
  b.double(`${PANE} .tr[data-market="GB"] [data-stock]`);
  b.write(`${PANE} .cell input`, '7000');
  const cite = cites(b, 'decision').find(({ dataset }) => dataset.id === 'february');
  cite.focus();
  b.key('Enter');
  assert.deepEqual([front(b), b.document.activeElement === cite, b.desk.content.one('market', 'GB').stock], ['launch', true, 7000]);
});

test('⌘W closes the tab you are in when nobody has the keys, and the window when you are in the conversation', async () => {
  const b = await places({ installed: true });
  go(b, 'left');
  lead(b, 'task', 'press');
  b.tap(`${PANE} .tk1.on`); // its row is drawn again, and the keys are gone
  b.document.activeElement.blur();
  b.press('w', { metaKey: true });
  b.settle();
  assert.deepEqual([front(b), b.has(WIN)], ['', true]);
  lead(b, 'task', 'press');
  b.tap(`${WIN} .log`);
  b.document.activeElement.blur();
  b.press('w', { metaKey: true });
  b.settle();
  assert.equal(b.has(WIN), false);
});

test('from a number half written you can go to another tab with the keys, and they are still there', async () => {
  const b = await places();
  b.desk.windows.get('barkbot').work.tabs.open('launch', undefined, { isPreview: false });
  b.click(stock(b));
  b.double(`${PANE} .tr[data-market="GB"] [data-stock]`);
  b.write(`${PANE} .cell input`, '7000');
  const button = (file) => b.one(`${PANE} .tab[data-tab="${file}"]`).firstElementChild;
  button('markets').focus(); // Shift + Tab
  b.key('ArrowLeft');
  assert.ok(b.document.activeElement === button('launch'));
  b.key('Enter');
  assert.deepEqual([front(b), b.desk.content.one('market', 'GB').stock], ['launch', 7000]);
  assert.ok(b.document.activeElement === button('launch'), 'and the next arrow goes on from there');
});

test('the row an answer led you to is seen whole, also when the window is made lower, and whoever has rolled away is left in peace', async () => {
  const { b, isLaid } = await measured();
  const table = (high) => {
    const rows = b.one(`${PANE} .rows`);
    Object.defineProperty(rows, 'clientHeight', { configurable: true, get: () => high });
    return rows;
  };
  lead(b, 'market', 'GB');
  const row = b.one(`${PANE} .tr[data-market="GB"]`);
  const end = () => row.offsetTop + row.offsetHeight - table(high).scrollTop;
  let high = 400;
  table(high);
  isLaid();
  assert.equal(table(high).scrollTop, 0, 'nothing moves while there is room');
  high = row.offsetTop + row.offsetHeight - 10;
  table(high);
  isLaid();
  assert.ok(end() < high && row.offsetTop >= table(high).scrollTop, `it ends at ${end()} of ${high}`);
  table(0); // in the Dock
  isLaid();
  high = 400;
  table(high).scrollTop = row.offsetTop + row.offsetHeight + 40;
  isLaid();
  const away = b.one(`${PANE} .rows`).scrollTop;
  table((high = 60));
  isLaid();
  assert.equal(b.one(`${PANE} .rows`).scrollTop, away);
  table(high).scrollTop = 0;
  assert.ok(end() > high);
  table((high = 50));
  isLaid();
  assert.equal(table(high).scrollTop, 0, 'whichever way');
  b.click(stock(b));
  assert.ok(end() <= high, 'pressed again, it is whole at once');
});
