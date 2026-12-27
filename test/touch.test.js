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
