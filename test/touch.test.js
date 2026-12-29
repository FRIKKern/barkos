import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

const front = (b) => b.desk.windows.front().id;
const files = (b) => b.button(/^Files/, '.di');
const row = '.files [data-opens="plan"]';
const page = '.win[data-file="plan"] .page';

async function withPage() {
  const docs = [...kelvin(), { type: 'page', id: 'plan', title: 'Garden' },
    { type: 'file', id: 'plan', kind: 'page', title: 'Garden', people: [], order: 20 }];
  const b = await open('#desk', { size: { w: 390, h: 844 }, place: new Place({ docs }) });
  tap(b, files(b));
  return b;
}

/** Some browsers tell us it was a finger only at the start of the tap. */
function tap(b, target) {
  const at = b.middle(target);
  for (const type of ['pointerdown', 'pointerup']) b.fire(target, type, { ...at, pointerType: 'touch' });
  b.fire(target, 'click', at);
  b.settle();
}

test('a finger can scroll Files without choosing, then one tap opens the file under it', async () => {
  const b = await withPage();
  for (const type of ['pointerdown', 'pointercancel']) b.fire(b.one(row), type, { pointerType: 'touch' });
  assert.equal(front(b), 'files');
  assert.ok(!b.has('.files .tr.on'));
  tap(b, b.one('.files [data-opens="tasks"] .tx'));
  assert.equal(front(b), 'tasks');
});

test('a page tapped in Files waits for a touch on its words, even when someone was writing there', async () => {
  const b = await withPage();
  tap(b, b.one(row));
  assert.equal(front(b), 'plan');
  const pen = new Pen(b, page);
  assert.ok(b.document.activeElement !== pen.box);
  pen.at('Garden').type('s');
  tap(b, files(b));
  tap(b, b.one(row));
  assert.equal(front(b), 'plan');
  assert.ok(b.document.activeElement !== pen.box);
  assert.equal(pen.text(pen.box), 'Gardens');
});

test('tapping a result opens a page for reading, also when search borrowed its keys', async () => {
  const b = await withPage();
  for (let i = 0; i < 2; i++) {
    b.ask('garden');
    tap(b, b.one('.o'));
    assert.equal(front(b), 'plan');
    assert.ok(b.document.activeElement !== b.one(page));
    new Pen(b, page).at('Garden');
  }
});

for (const how of ['mouse', 'keyboard']) test('after a finger opened Files, opening a page by ' + how + ' takes the next letter', async () => {
  const b = await withPage();
  if (how === 'mouse') {
    const target = b.one(row);
    const click = () => {
      for (const type of ['pointerdown', 'pointerup', 'click']) b.fire(target, type, { pointerType: 'mouse' });
    };
    click();
    assert.equal(front(b), 'files');
    click();
    b.fire(target, 'dblclick');
  } else {
    b.key('g');
    b.key('Enter');
  }
  assert.equal(front(b), 'plan');
  const pen = new Pen(b, page);
  assert.ok(b.document.activeElement === pen.box);
  pen.type('s');
  assert.equal(pen.text(pen.box), 'Gardens');
});

// ---------- a tablet with a real keyboard ----------

const words = (b, id) => b.win(id).querySelector('[data-para]').textContent;
const nobodyHasTheKeys = (b) => b.document.activeElement === b.document.body;

/** A key on a real keyboard. What the desk leaves alone, the browser writes where the keys are, and nowhere if nobody has them. */
function strike(b, letter) {
  const { prevented } = b.press(letter, { shiftKey: letter !== letter.toLowerCase() });
  const box = b.document.activeElement;
  if (!prevented && box.matches('.page')) new Pen(b, `.win[data-file="${box.closest('.win').dataset.file}"] .page`).type(letter);
}

/** Found in search, and opened with a finger. */
function tapUp(b, name) {
  b.ask(name);
  tap(b, b.one('.o'));
}

async function withTwoPages() {
  const b = await withPage();
  b.store.commit({ label: 'Make Harbour', edits: [{ type: 'page', id: 'quay', set: { title: 'Harbour' } }, { type: 'file', id: 'quay', set: { kind: 'page', title: 'Harbour', people: [], order: 21 } }] });
  b.settle();
  return b;
}

test('after a tap the first letter from a real keyboard is written once on the page, and can be undone', async () => {
  const b = await withPage();
  tap(b, b.one(row));
  assert.ok(nobodyHasTheKeys(b), 'the keyboard on the screen stays away');
  b.press('Shift');
  assert.ok(nobodyHasTheKeys(b), 'and Shift alone writes nothing');
  for (const letter of 'Sun') strike(b, letter);
  const pen = new Pen(b, page);
  assert.equal(pen.where, 'GardenSun|');
  pen.undo();
  assert.equal(pen.text(pen.box), 'Garden');
});

test('a page that is tapped up again takes the first letter where the person was writing, and nothing they had chosen goes', async () => {
  const b = await withPage();
  tap(b, b.one(row));
  const pen = new Pen(b, page);
  for (const [put, is] of [[() => pen.at('Garden', 3), 'Gars|den'], [() => pen.choose(['Gar', 0], ['Gar', 4]), 'Garss|den']]) {
    put();
    tap(b, files(b));
    tap(b, b.one(row));
    assert.ok(nobodyHasTheKeys(b));
    strike(b, 's');
    assert.equal(pen.where, is);
  }
});

test('the first letter goes to the page in front, also when another was tapped before it', async () => {
  const b = await withTwoPages();
  tapUp(b, 'garden');
  tapUp(b, 'harbour');
  strike(b, 's');
  assert.deepEqual([words(b, 'plan'), words(b, 'quay')], ['Garden', 'Harbours']);
  tapUp(b, 'garden');
  tap(b, b.win('plan').querySelector('[data-window-act="close"]'));
  assert.equal(front(b), 'quay');
  strike(b, 's');
  assert.equal(words(b, 'quay'), 'Harbourss');
  tapUp(b, 'garden');
  assert.equal(words(b, 'plan'), 'Garden', 'the one that was closed got nothing');
});

test('a key that is still held down from somewhere else writes nothing on the page that is tapped', async () => {
  const b = await withPage();
  tap(b, b.one(row));
  assert.ok(!b.press('s', { repeat: true }).prevented);
  assert.equal(words(b, 'plan'), 'Garden');
  strike(b, 's');
  assert.equal(words(b, 'plan'), 'Gardens', 'and the next one is written');
});

test('a tap that opens something else than a page writes nothing on the page behind', async () => {
  const b = await withPage();
  tap(b, b.one(row));
  tap(b, files(b));
  strike(b, 's');
  assert.equal(front(b), 'files');
  tap(b, b.one('.files [data-opens="tasks"]'));
  strike(b, 's');
  assert.equal(words(b, 'plan'), 'Garden');
});

for (const [what, show] of [
  ['search', (b) => (b.command('k'), b.document.activeElement.blur())],
  ['About', (b) => (tap(b, b.one('.dog')), tap(b, b.button(/^About BarkOS$/, '.menu button')), b.document.activeElement.blur())],
  ['a field', (b) => b.element.appendChild(b.document.createElement('input')).focus()],
])
  test('with ' + what + ' open over a page that was tapped, a letter isn’t written on the page', async () => {
    const b = await withPage();
    tap(b, b.one(row));
    show(b);
    strike(b, 's');
    assert.equal(words(b, 'plan'), 'Garden');
  });

test('when a finger has put search away, the first letter goes on where the person was writing', async () => {
  const b = await withPage();
  b.key('g');
  b.key('Enter');
  const pen = new Pen(b, page).at('Garden', 3);
  b.command('k');
  tap(b, b.one('.cmd .close'));
  assert.ok(nobodyHasTheKeys(b));
  strike(b, 's');
  assert.equal(pen.where, 'Gars|den');
});

test('the launch that is tapped up is still for reading, until its words are touched', async () => {
  const b = await withPage();
  const launch = () => b.win('launch').querySelector('.page').textContent;
  const was = launch();
  tapUp(b, 'kelvin two launch');
  assert.equal(front(b), 'launch');
  strike(b, 's');
  assert.ok(nobodyHasTheKeys(b));
  assert.equal(launch(), was);
  new Pen(b, '.win[data-file="launch"] .page').into(b.win('launch').querySelector('[data-para]'), 0);
  tap(b, files(b));
  tapUp(b, 'kelvin two launch');
  strike(b, 's');
  assert.equal(launch(), 's' + was);
});

test('a letter is not written on a page that nobody has asked for', async () => {
  const docs = kelvin().map((doc) => (doc.type === 'page' ? { type: 'page', id: doc.id, title: 'Garden' } : doc));
  const b = await open('#desk', { place: new Place({ docs }) });
  b.desk.windows.close('markets');
  b.settle();
  assert.equal(front(b), 'launch');
  strike(b, 's');
  assert.equal(words(b, 'launch'), 'Garden');
});

// ---------- a finger that scrolls ----------

const saved = (b) => b.desk.content.one('market', 'GB').stock;
const behind = { page: '.page p', tasks: '.list', files: '.files .rows' };

/** The table is in front of the page, the tasks and the files, with a number half written in it. */
async function halfWritten() {
  const b = await open();
  for (const file of ['tasks', 'files']) b.desk.open(file);
  b.settle();
  b.tap(b.win('markets').querySelector('.title'));
  b.double('.tr[data-market="GB"] [data-stock]');
  b.write('.sheets .rows input', '73');
  return b;
}

/** The browser takes the finger for its own as soon as it scrolls, and there is no click. */
function swipe(b, target, more) {
  for (const type of ['pointerdown', 'pointermove', 'pointercancel']) b.fire(target, type, { pointerType: 'touch', ...more });
  b.settle();
}

function stillHalfWritten(b) {
  assert.deepEqual([front(b), saved(b)], ['markets', 6200]);
  const field = b.one('.sheets .rows input');
  assert.equal(field.value, '73');
  assert.ok(b.document.activeElement === field, 'and the keyboard stays where it is');
  assert.equal(b.one('.sheets .tr.on').dataset.market, 'GB');
}

for (const [what, where] of Object.entries(behind))
  test(`a finger that scrolls the ${what} behind leaves the number half written and the window where it is, and a tap there does both`, async () => {
    const b = await halfWritten();
    swipe(b, b.one(where));
    stillHalfWritten(b);
    const window = b.one(where).closest('.win').dataset.file;
    tap(b, b.one(where));
    assert.deepEqual([front(b), saved(b)], [window, 73]);
  });

test('a finger that scrolls the table itself leaves the number half written, and a tap on a row saves it and chooses the row', async () => {
  const b = await halfWritten();
  const row = b.all('.sheets .tr').find((one) => one.dataset.market !== 'GB');
  swipe(b, row);
  stillHalfWritten(b);
  tap(b, row);
  assert.equal(saved(b), 73);
  assert.equal(b.one('.sheets .tr.on').dataset.market, row.dataset.market);
});

test('with two fingers down at once, the one that is lifted has tapped and the one that scrolls has not', async () => {
  const b = await halfWritten();
  const [list, page] = [b.one(behind.tasks), b.one(behind.page)];
  const by = (pointerId) => ({ pointerId, pointerType: 'touch' });
  b.fire(list, 'pointerdown', by(1));
  b.fire(page, 'pointerdown', by(2));
  b.fire(page, 'pointercancel', by(2));
  stillHalfWritten(b);
  b.fire(list, 'pointerup', by(1));
  assert.deepEqual([front(b), saved(b)], [list.closest('.win').dataset.file, 73]);
});

test('a finger is still a finger when the mouse is used before it is lifted', async () => {
  const b = await withPage();
  const by = { pointerId: 2, pointerType: 'touch' };
  b.fire(b.one(row), 'pointerdown', by);
  for (const type of ['pointerdown', 'pointerup']) b.fire(b.element, type, { pointerType: 'mouse' });
  b.fire(b.one(row), 'pointerup', by);
  b.fire(b.one(row), 'click');
  b.settle();
  assert.equal(front(b), 'plan');
});

test('what changes while a finger is down has no say in what it tapped', async () => {
  const by = { pointerId: 2, pointerType: 'touch' };
  const b = await halfWritten();
  const words = b.one('.tk1 .tx');
  const task = words.closest('.tk1');
  b.fire(words, 'pointerdown', by);
  words.replaceWith(words.cloneNode(true));
  b.fire(task, 'pointerup', by);
  assert.deepEqual([front(b), saved(b)], ['tasks', 73], 'the words were drawn anew, and the window comes forward all the same');

  const c = await halfWritten();
  c.fire(c.element, 'pointerdown', by);
  c.press('k', { metaKey: true });
  const search = c.document.activeElement;
  c.fire(c.element, 'pointerup', by);
  assert.equal(saved(c), 73);
  assert.ok(search.closest('.asking') && c.document.activeElement === search, 'and search keeps the keys');

  const d = await halfWritten();
  d.press('Escape');
  const gone = d.one('.sheets .tr[data-market="DE"]');
  d.fire(gone, 'pointerdown', by);
  d.tap('.sheets [data-only="late"]');
  assert.ok(gone.isConnected, 'it is still on its way out');
  const { chosen } = d.desk.windows.get('markets').work.sheet;
  d.fire(gone, 'pointerup', by);
  assert.deepEqual([d.desk.windows.get('markets').work.sheet.chosen, d.has('.sheets .tr.on')], [chosen, true], 'a row that isn’t there is not chosen');
});

test('with a mouse, a window comes forward and the number is saved as the button goes down', async () => {
  const b = await halfWritten();
  const list = b.one(behind.tasks);
  b.fire(list, 'pointerdown', { pointerType: 'mouse' });
  assert.deepEqual([front(b), saved(b)], [list.closest('.win').dataset.file, 73]);
});

test('a window that a finger takes by its title bar comes forward before it is moved', async () => {
  const b = await halfWritten();
  b.fire(b.win('files').querySelector('.title'), 'pointerdown', { pointerType: 'touch' });
  assert.deepEqual([front(b), saved(b)], ['files', 73]);
});

test('a finger beside an open menu closes it and does nothing else', async () => {
  const b = await halfWritten();
  tap(b, b.button(/^File/, '.mi'));
  assert.ok(b.has('.menu'));
  tap(b, b.one(behind.tasks));
  assert.ok(!b.has('.menu'));
  stillHalfWritten(b);
});
