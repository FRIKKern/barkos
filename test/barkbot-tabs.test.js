import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shelf } from '../src/apps/barkbot/shelf.js';
import { WIN, ask, cites, field, go, put, restock, rolls, sit, stock } from './help/barkbot.js';
import { breath } from './help/pages.js';
import { Pen } from './stand-in/pen.js';

/** The files beside a conversation: the real apps, one of each, and each conversation has its own. */

const ON_WALL = '#desk'; // no file has a window of its own
const PANE = `${WIN} .pane`;
const tabs = (b) => b.all(`${PANE} .tab`).map((one) => [one.dataset.tab, ...['on', 'preview', 'pinned'].filter((name) => one.classList.contains(name))].join(' '));
const tab = (b, file, act) => b.all(`${PANE} .tab`).find((one) => one.dataset.tab === file).querySelectorAll('button').find((one) => one.dataset.act === act);
const places = async (how) => {
  const b = await sit({ address: ON_WALL, ...how });
  for (const id of ['markets', 'launch', 'tasks']) b.desk.windows.close(id);
  await b.rest();
  return b;
};
const lead = (b, type, id) => b.click(cites(b, type).find(({ dataset }) => dataset.id === id));
const sheet = (b) => b.desk.windows.get('barkbot').work.tabs.work.sheet;
const width = (b) => b.desk.windows.get('barkbot').frame.place.w;
const shown = (b) => b.all(`${PANE} .tr.on`).map(({ dataset }) => dataset.market);
const follow = (b) => b.click(`${WIN} .follow`);
/** A number is half written in the tab. */
const half = (b, number) => (b.double(`${PANE} .tr[data-market="GB"] [data-stock]`), b.write(`${PANE} .cell input`, number));

test('what is cited opens beside the conversation at the right place, and a number changed there is the same in the answer in every picture', async () => {
  const b = await places();
  assert.equal(b.one(`${WIN} .bot`).classList.contains('with'), false, 'no files, and only the conversation');
  lead(b, 'market', 'CH');
  assert.deepEqual([tabs(b), shown(b), b.desk.windows.get('markets')], [['markets on preview'], ['CH'], undefined]);
  b.click(stock(b));
  assert.deepEqual([tabs(b), shown(b)], [['markets on preview'], ['GB']], 'the same file is the same tab');
  half(b, '7000');
  b.press('Enter');
  const film = () => {
    const seen = new Set();
    for (let i = 0; i < 90; i++) {
      b.frame();
      const figure = stock(b).querySelector('.n').textContent;
      assert.equal(figure, b.text(`${PANE} .tr[data-market="GB"] [data-stock-now]`));
      seen.add(figure);
    }
    return seen;
  };
  assert.deepEqual([...film()], ['7,000'], 'what you wrote stands there at once, in the answer too');
  restock(b, 7600);
  const seen = film();
  assert.ok(seen.size > 5 && seen.has('7,600'), 'what somebody else changes travels');
  lead(b, 'decision', 'february');
  assert.deepEqual(b.all(`${PANE} .cited`).map(({ dataset }) => dataset.para), ['launch-what']);
  go(b, 'left');
  lead(b, 'task', 'press');
  assert.deepEqual(b.all(`${PANE} .tk1.on`).map(({ dataset }) => dataset.task), ['press']);
});

test('forty things cited in a row are one preview, and the first change makes a tab of it', async () => {
  const b = await places();
  for (let i = 0; i < 40; i++) i % 2 ? lead(b, 'decision', 'february') : b.click(stock(b));
  assert.deepEqual(tabs(b), ['launch on preview']);
  b.click(stock(b));
  half(b, '7000');
  b.press('Enter');
  await b.rest();
  assert.deepEqual(tabs(b), ['markets on']);
  lead(b, 'decision', 'february');
  assert.deepEqual(tabs(b), ['markets', 'launch on preview']);
  const pen = new Pen(b);
  pen.into(b.one(`${PANE} [data-para="launch-stand"]`), 0);
  pen.type('x');
  assert.deepEqual(tabs(b), ['markets', 'launch on'], 'words are a change too');
  go(b, 'left');
  lead(b, 'task', 'press');
  b.click(`${PANE} .tk1.on`);
  assert.deepEqual(tabs(b), ['tasks on'], 'and so is a tick');
});

test('each conversation has its own tabs and is as you left it, and what is pinned stands first in all of them, once', async () => {
  const b = await places();
  b.click(stock(b));
  const rows = b.one(`${PANE} .rows`);
  rows.scrollTop = 90;
  go(b, 'left');
  rows.scrollTop = 0; // a browser forgets it when it is off the page
  assert.deepEqual(tabs(b), []);
  lead(b, 'task', 'press');
  go(b, 'unblock');
  assert.deepEqual([tabs(b), b.one(`${PANE} .rows`).scrollTop, shown(b)], [['markets on preview'], 90, ['GB']]);
  lead(b, 'decision', 'february');
  b.click(tab(b, 'launch', 'pin'));
  b.click(stock(b));
  assert.deepEqual(tabs(b), ['launch pinned', 'markets on preview']);
  go(b, 'left');
  assert.deepEqual(tabs(b), ['launch pinned', 'tasks on preview']);
  b.click(`${WIN} [data-window-act="close"]`);
  b.desk.open('barkbot');
  assert.deepEqual(tabs(b), ['launch pinned', 'tasks on preview'], 'also when the window has been closed');
  b.click(tab(b, 'launch', 'shut'));
  go(b, 'unblock');
  assert.deepEqual(tabs(b), ['markets on preview'], 'to close it is to take the pin out');
});

test('an answer that comes while you are in another conversation shows what it rests on in its own', async () => {
  const b = await places();
  follow(b);
  ask(b, 'What blocks the launch?');
  go(b, 'left');
  await b.rest();
  assert.deepEqual(tabs(b), []);
  go(b, 'unblock');
  assert.deepEqual([tabs(b), shown(b)], [['markets on preview'], ['GB']]);
});

test('a file with a window of its own comes to the front there, and one that gets a window leaves the tab with nothing lost', async () => {
  const b = await places();
  b.desk.open('markets');
  b.desk.open('barkbot');
  b.click(stock(b));
  assert.deepEqual([b.desk.windows.front().id, tabs(b)], ['markets', []]);
  b.desk.windows.close('markets');
  b.settle();
  b.desk.open('barkbot');
  b.click(stock(b));
  half(b, '7001');
  b.desk.open('markets');
  await b.rest();
  assert.equal(b.desk.content.one('market', 'GB').stock, 7001);
  assert.deepEqual([b.all('.rows .tr[data-market="GB"]').length, b.text(`${PANE} .own span`)], [1, 'Launch markets is open in its own window']);
  b.desk.windows.close('markets');
  b.settle();
  assert.deepEqual([b.all('.rows .tr[data-market="GB"]').length, b.has(`${PANE} .own`)], [1, false], 'and it is here again');

  lead(b, 'decision', 'february');
  const pen = new Pen(b);
  pen.into(b.one(`${PANE} [data-para="launch-stand"]`), 0);
  pen.type('Half a wor');
  b.desk.open('launch');
  await b.rest();
  assert.deepEqual(b.all('.page [data-para="launch-stand"]').map((one) => one.textContent.slice(0, 10)), ['Half a wor']);
  b.desk.open('barkbot');
  b.click(`${PANE} [data-act="window"]`);
  assert.equal(b.desk.windows.front().id, 'launch');
});

test('⌘Z and ⌘S belong to what is in the tab when the keys are there', async () => {
  const b = await places();
  restock(b, 6500);
  await b.rest();
  lead(b, 'decision', 'february');
  const text = () => b.one(`${PANE} [data-para="launch-stand"]`).textContent;
  const before = text();
  const pen = new Pen(b);
  pen.into(b.one(`${PANE} [data-para="launch-stand"]`), 0);
  pen.type('x');
  assert.equal(text(), `x${before}`);
  b.press('z', { metaKey: true });
  await b.rest();
  assert.deepEqual([text(), b.desk.content.one('market', 'GB').stock], [before, 6500]);
  b.click(stock(b));
  half(b, '7100');
  b.press('s', { metaKey: true });
  assert.deepEqual([b.desk.content.one('market', 'GB').stock, b.one(`${PANE} .cell input`) === b.document.activeElement], [7100, true]);
});

test('Follow chat shows what an answer rests on, and leaves the keys, what you write and what you have kept alone', async () => {
  const b = await places();
  ask(b, 'What blocks the launch?');
  await b.rest();
  assert.deepEqual([tabs(b), b.one(`${WIN} .follow`).getAttribute('aria-checked')], [[], 'false'], 'nobody has asked for it');
  follow(b);
  go(b, 'left');
  assert.equal(b.one(`${WIN} .follow`).getAttribute('aria-checked'), 'false', 'each conversation has its own');
  go(b, 'unblock');
  let left = 0;
  field(b).focus();
  field(b).addEventListener('focusout', () => left++);
  ask(b, 'What blocks the launch?');
  await b.rest();
  assert.deepEqual([tabs(b), shown(b), left], [['markets on preview'], ['GB'], 0]);
  half(b, '71');
  b.desk.open('barkbot', { ask: 'Who has work left?' });
  await b.rest();
  assert.deepEqual([tabs(b), b.one(`${PANE} .cell input`).value, b.document.activeElement === field(b)], [['markets on'], '71', true], 'a number half written stays, also when the keys are elsewhere');
  b.one(`${PANE} .cell input`).focus();
  b.press('Escape');
  ask(b, 'Who has work left?');
  await b.rest();
  assert.deepEqual(tabs(b), ['markets', 'tasks on preview']);
  b.click(tab(b, 'tasks', 'shut'));
  assert.equal(b.one(`${WIN} .follow`).getAttribute('aria-checked'), 'false', 'whoever closes it wants no more of it');
  ask(b, 'Who has work left?');
  await b.rest();
  assert.deepEqual(tabs(b), ['markets on']);
});

test('Follow chat leaves the file you have gone to while the answer comes, also when ⌘K has the keys', async () => {
  const b = await places();
  follow(b);
  const goes = async (there) => {
    b.click(stock(b));
    ask(b, 'Who has work left?');
    there();
    await b.rest();
    return tabs(b);
  };
  assert.deepEqual(await goes(() => (b.tap(`${PANE} .tr[data-market="CH"]`), b.press('ArrowDown'))), ['markets on preview'], 'you go along its rows');
  assert.equal(b.one(PANE).contains(b.document.activeElement), true, 'and go on');
  assert.deepEqual(await goes(() => (b.tap(`${PANE} .tr[data-market="CH"]`), b.command('k'))), ['markets on preview'], 'and you come back to it from ⌘K');
  b.press('Escape');
  assert.deepEqual(await goes(() => b.one(`${PANE} .tr.on`).focus()), ['markets on preview'], 'you came there with Tab');
  assert.deepEqual(await goes(() => {}), ['tasks on preview'], 'and with you in the conversation it is shown');
});

test('the window grows for the first file, and is as it was after the last one, unless you have changed it', async () => {
  const b = await places();
  const { frame } = b.desk.windows.get('barkbot');
  const { place } = frame;
  assert.equal(place.w, 840);
  b.click(stock(b));
  assert.deepEqual([frame.place.w, frame.place.x], [1120, Math.min(place.x, b.desk.size.w - 1128)]);
  b.click(tab(b, 'markets', 'shut'));
  assert.deepEqual(frame.place, place);
  b.click(stock(b));
  frame.place = { ...frame.place, w: 1000 };
  b.click(tab(b, 'markets', 'shut'));
  assert.equal(frame.place.w, 1000);
  b.click(stock(b));
  assert.equal(frame.place.w, 1000, 'both have room there already');
  b.click(tab(b, 'markets', 'shut'));
  frame.place = place;
  b.desk.windows.minimise('barkbot');
  b.settle();
  b.desk.windows.get('barkbot').work.tabs.open('markets');
  assert.equal(frame.place.w, 840, 'nor does it grow in the Dock');
  const small = await places({ size: { w: 834, h: 1112 } });
  const before = width(small);
  small.click(stock(small));
  assert.deepEqual([width(small), tabs(small)], [before, ['markets on preview']], 'a tablet that stands up has no room to give');
});

test('covered by the file and back, what is half written, the tab and where you read are as they were', async () => {
  const b = await places();
  let isCovered = false;
  const { log, fromEnd, picture } = rolls(b, () => isCovered);
  put(b, 'And what if');
  log.scrollTop = Infinity;
  picture();
  const bot = () => ['with', 'reading'].map((name) => b.one(`${WIN} .bot`).classList.contains(name));
  b.click(stock(b));
  assert.deepEqual(bot(), [true, true]);
  log.scrollTop -= 30;
  picture();
  const { scrollTop } = log;
  assert.ok(scrollTop > 0);
  isCovered = true; // a file is in front of it, and the browser says that it has no height
  b.talk.ask('unblock', 'Who has work left?'); // and more is said meanwhile
  await b.rest();
  isCovered = false;
  b.click(`${PANE} [data-act="back"]`);
  assert.deepEqual([bot(), log.scrollTop, field(b).value, tabs(b)], [[true, false], scrollTop, 'And what if', ['markets on preview']], 'whoever read further up still does');
  b.click(`${WIN} [data-act="file"]`);
  assert.deepEqual(bot(), [true, true]);
  assert.ok(fromEnd() > 0);
  b.desk.open('barkbot', { ask: 'What blocks the launch?' });
  assert.deepEqual(bot(), [true, false], 'what is asked in ⌘K is seen');
  b.click(`${WIN} [data-act="file"]`);
  lead(b, 'decision', 'february');
  new Pen(b).into(b.one(`${PANE} [data-para="launch-stand"]`), 0);
  b.desk.open('barkbot', { ask: 'What blocks the launch?' });
  assert.equal(b.document.activeElement, field(b), 'and the keys are where you see it');
  b.document.activeElement.blur();
  b.press('x');
  assert.equal(b.document.activeElement, field(b), 'and the next letter too');
  lead(b, 'decision', 'february');
  Object.defineProperty(b.one(PANE), 'offsetWidth', { configurable: true, value: 0 }); // the window is made narrower, and the conversation is in front
  b.document.activeElement.blur();
  b.press('x');
  assert.equal(b.document.activeElement, field(b), 'and when it comes in front that way');
  delete b.one(PANE).offsetWidth;
  b.click(`${WIN} [data-act="file"]`);
  go(b, 'left');
  go(b, 'unblock');
  assert.deepEqual(bot(), [true, false], 'and so is a conversation somebody chooses');
});

test('looking back, the tabs stand as they do now, and what is in them is as it was then', async () => {
  const b = await places();
  b.click(stock(b));
  b.click(tab(b, 'markets', 'pin'));
  lead(b, 'decision', 'february');
  b.click(tab(b, 'markets'));
  restock(b, 7000);
  await b.rest();
  b.one(`${WIN} .log`).scrollTop = 50;
  b.one(`${PANE} .rows`).scrollTop = 70;
  b.draw(48);
  const then = b.was('barkbot');
  assert.deepEqual(then.querySelectorAll('.tab').map((one) => one.className), ['tab on pinned', 'tab preview']);
  assert.equal(then.querySelector('.tr[data-market="GB"] [data-stock-now]').textContent, '6,200');
  assert.deepEqual(['.log', '.rows'].map((name) => then.querySelector(name).scrollTop), [50, 70]);
  assert.equal(then.querySelectorAll('input, textarea').length, 0);
  b.letGo();
  assert.equal(b.text(`${PANE} .tr[data-market="GB"] [data-stock-now]`), '7,000');
});

test('a tab that is closed follows nothing more, however often', async () => {
  const b = await places();
  const count = () => [b.desk.pace.watchers.size, b.desk.windows.asking.size, b.desk.here.listeners?.size];
  const before = count();
  for (let i = 0; i < 100; i++) {
    i % 2 ? lead(b, 'decision', 'february') : b.tap(stock(b));
    b.tap(tab(b, i % 2 ? 'launch' : 'markets', 'shut'));
  }
  b.settle();
  assert.deepEqual(count(), before);
});

test('when a tab is closed the one after it comes to the front, and after the last one the one before it', () => {
  const shelf = new Shelf();
  for (const file of ['one', 'two', 'three']) shelf.open('here', file, false);
  shelf.open('here', 'two', true);
  assert.equal(shelf.front('here').isPreview, false, 'what is kept stays so');
  shelf.close('here', shelf.front('here'));
  assert.equal(shelf.front('here').file, 'three');
  shelf.close('here', shelf.front('here'));
  assert.equal(shelf.front('here').file, 'one');
});

test('from the keyboard: the arrows go along the tabs, Enter chooses, Backspace closes, and ⌘W closes the tab before the window', async () => {
  const b = await places({ installed: true });
  b.click(stock(b));
  b.double(tab(b, 'markets'));
  assert.deepEqual(tabs(b), ['markets on'], 'a double-click keeps it');
  lead(b, 'decision', 'february');
  assert.deepEqual(b.all(`${PANE} [role="tab"]`).map((one) => [one.getAttribute('aria-selected'), one.getAttribute('tabindex')].join()), ['false,-1', 'true,0']);
  tab(b, 'launch').focus();
  b.press('ArrowLeft');
  assert.deepEqual([b.document.activeElement === tab(b, 'markets'), tabs(b)[1]], [true, 'launch on preview']);
  b.press('Enter');
  assert.deepEqual([tabs(b), b.document.activeElement === tab(b, 'markets')], [['markets on', 'launch preview'], true], 'and the keys stay on it');
  b.press('Backspace');
  assert.deepEqual([tabs(b), b.document.activeElement === tab(b, 'launch')], [['launch on preview'], true]);
  b.press('w', { metaKey: true });
  assert.deepEqual([tabs(b), b.has(WIN), b.document.activeElement === field(b)], [[], true, true]);
  b.press('w', { metaKey: true });
  b.settle();
  assert.equal(b.has(WIN), false);
});

test('a file + fetches from its own window has the keys, and not the tab behind it', async () => {
  const b = await places();
  b.desk.open('tasks');
  b.desk.open('barkbot');
  b.click(stock(b));
  b.click(`${PANE} [data-act="add"]`);
  b.click(b.all('.menu:not(.leaving) button').find((one) => one.textContent === 'Tasks'));
  b.settle();
  assert.deepEqual([b.desk.windows.front().id, tabs(b), b.one(WIN).contains(b.document.activeElement)], ['tasks', ['markets on preview'], false]);
  b.press('Enter');
  assert.equal(b.has(`${PANE} .cell input`), false, 'and Enter opens no number there');
});

test('+ offers the files that can be opened, and View has what can be done with a tab', async () => {
  const b = await places();
  b.click(stock(b));
  b.click(`${PANE} [data-act="add"]`);
  const lines = () => b.all('.menu:not(.leaving) button').map((one) => one.textContent);
  assert.ok(lines().includes('Tasks') && !lines().includes('BarkBot') && !lines().includes('Files'));
  b.click(b.all('.menu:not(.leaving) button').find((one) => one.textContent === 'Tasks'));
  assert.deepEqual(tabs(b), ['markets preview', 'tasks on']);
  const does = (name) => b.desk.windows.front().app.menu(b.desk.services, b.desk.windows.front().work).view.find(({ text }) => text === name)?.run;
  assert.equal(does('Keep Tab'), undefined);
  does('Pin Tab')();
  assert.deepEqual(tabs(b), ['tasks on pinned', 'markets preview']);
  does('Close Tab')();
  assert.deepEqual(tabs(b), ['markets on preview']);
  does('Keep Tab')();
  assert.deepEqual(tabs(b), ['markets on']);
  await breath();
});
