import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, set, until } from './help/lent.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

const files = (b) => b.click(b.button(/^Files/, '.di'));
const chosen = (b) => b.text('.win.files .tr.on .tx');
const stock = (b) => b.desk.content.one('market', 'GB').stock;

function make(b) {
  files(b);
  b.click(b.button(/^New Page$/, '.win.files button'));
  const { id } = b.desk.windows.front();
  new Pen(b, `.win[data-file="${id}"] .page`).type('Garden').enter().type('Buds');
  return id;
}

async function refused() {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  const id = make(b);
  await until(b, () => b.has('.note.asks'), 'the new page is refused');
  return { park, b, id };
}

test('a refused page isn’t called by a name it no longer has', async () => {
  const { b } = await refused();
  assert.match(b.text('.note.asks'), /^The page you made was not saved/);
});

test('Not Now puts away the question and leaves a way back to the draft after a reload', async () => {
  const { park, b, id } = await refused();
  b.click(b.button(/^Not Now$/, '.note.asks button'));
  assert.ok(!b.has('.note.asks'));
  const back = await again(park, b);
  back.click(back.button(/^Try Again$/, '.note.asks button'));
  await until(back, () => park.store.read('osPage', id)?.title === 'Garden' &&
    park.store.list('osPassage').some((line) => line.page === id && line.text === 'Buds'), 'the title and the words are saved');
  assert.ok(!(await again(park, back)).has('.note.asks'));
});

test('Share on a refused page explains what happened and leaves search closed', async () => {
  const { b, id } = await refused();
  b.click(b.win(id).querySelector('[data-window-act="share"]'));
  assert.ok(!b.has('.cmd input'));
  assert.match(b.text('.note:not(.asks)'), /file is gone/);
  assert.ok(b.has('.note.asks'));
});

for (const way of ['⌘Z', 'Edit']) test(`${way} after New Page says why the page stays before touching an older number`, async () => {
  const b = await open();
  set(b, 'GB', 71);
  const id = make(b);
  files(b);
  const undo = () => {
    if (way === '⌘Z') return b.command('z');
    b.click(b.button(/^Edit$/, '.mi'));
    b.click(b.button(/^Undo/, '.menu button'));
  };
  undo();
  assert.equal(stock(b), 71);
  assert.ok(b.desk.content.one('page', id));
  assert.match(b.text('.note'), /stays/);
  undo();
  assert.equal(stock(b), 6200);
});

test('Files says why the chosen file stays when Delete or ⌘⌫ is pressed', async () => {
  const b = await open();
  files(b);
  b.click('.win.files [data-opens="tasks"]');
  for (const [key, metaKey] of [['Delete', false], ['Backspace', true]]) {
    assert.ok(b.press(key, { metaKey }).prevented);
    assert.match(b.text('.note'), /can’t be deleted yet/);
    assert.equal(chosen(b), 'Tasks');
    b.desk.notes.clear();
    b.settle();
  }
});

test('letters in Files choose by name, also when two names start alike', async () => {
  const b = await open();
  files(b);
  b.key('k');
  assert.equal(chosen(b), 'Kelvin Two launch');
  b.key('t');
  b.key('z');
  assert.equal(chosen(b), 'Tasks');
  for (let i = 0; i < 2; i++) {
    b.click(b.button(/^New Page$/, '.win.files button'));
    files(b);
  }
  b.key('u');
  assert.equal(chosen(b), 'Untitled');
  for (const key of 'ntitled 2') b.key(key);
  assert.equal(chosen(b), 'Untitled 2');
});

test('⌘↓ opens the chosen file', async () => {
  const b = await open();
  files(b);
  b.click('.win.files [data-opens="tasks"]');
  assert.ok(b.press('ArrowDown', { metaKey: true }).prevented);
  assert.equal(b.desk.windows.front().id, 'tasks');
});

test('Share cannot offer a page whose file is all that is left', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  const id = make(b);
  await until(b, () => b.win(id).querySelector('.sub').textContent === 'Saved', 'the page is saved');
  await park.announce(park.store.apply([{ delete: { type: 'osPage', id } }]).events);
  await until(b, () => !b.desk.content.one('page', id), 'the page is gone');
  assert.ok(b.desk.content.one('file', id));
  b.click(b.win(id).querySelector('[data-window-act="share"]'));
  assert.ok(!b.has('.cmd input'));
  assert.match(b.text('.note'), /gone/);
});
