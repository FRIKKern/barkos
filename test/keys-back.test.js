import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sit } from './help/pages.js';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { open } from './stand-in/browser.js';

/** Where the keys go when search is put away: one rule, whichever way it is left and whatever happened to the desk meanwhile. */

/** A press with a mouse or a finger. Search may go as it begins. */
function hit(b, selector, pointerType) {
  const target = b.one(selector);
  const how = { ...b.middle(target), pointerType };
  for (const type of ['pointerdown', 'pointerup', 'click']) b.fire(target, type, how);
}
const byHand = {
  Escape: (b) => b.press('Escape'),
  '⌘K': (b) => b.command('k'),
  'the cross': (b) => hit(b, '.cmd .close', 'mouse'),
  'a press beside it': (b) => hit(b, '.veil', 'mouse'),
};
const byFinger = {
  'a finger on the cross': (b) => hit(b, '.cmd .close', 'touch'),
  'a finger beside it': (b) => hit(b, '.veil', 'touch'),
};
const everyWay = { ...byHand, ...byFinger };

const active = (b) => b.document.activeElement;
const isNobodys = (b) => active(b) === b.document.body;
const rows = (b) => b.win('markets').querySelector('.rows');
const strike = (b, key) => b.fire(active(b), 'keydown', { key });
const nora = () => sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');

/** Search comes, something happens, and search is left. The picture is still on its way out when the keys are looked for. */
function through(b, leave, meanwhile = () => {}) {
  b.command('k');
  b.run(200); // or it would never have been seen, and would be gone at once
  assert.ok(active(b) === b.one('.cmd input'), 'search has the keys');
  meanwhile(b);
  leave(b);
  assert.ok(!b.desk.palette.isOpen && b.has('.cmd'), 'search is left, and still seen');
}

for (const [way, leave] of Object.entries(everyWay)) {
  test(`${way}: the table that had the keys has them again`, async () => {
    const b = await open();
    b.click('.tr[data-market="IT"]');
    rows(b).focus();
    through(b, leave);
    assert.ok(active(b) === rows(b));
    b.press('ArrowDown');
    assert.equal(b.one('.tr.on').dataset.market, 'DK');
  });

  for (const [what, goes] of Object.entries({
    'is closed': (b) => b.desk.windows.close('tasks'),
    'goes into the Dock': (b) => b.desk.windows.minimise('tasks'),
    'is hidden': (b) => b.desk.windows.hide(({ id }) => id === 'tasks'),
  }))
    test(`${way}: when the window that had the keys ${what} meanwhile, the table under it has them`, async () => {
      const b = await open();
      b.click('.tr[data-market="IT"]');
      b.desk.open('tasks');
      b.settle();
      b.win('tasks').querySelector('.app button').focus();
      through(b, leave, goes);
      assert.equal(b.desk.windows.front().id, 'markets');
      assert.ok(active(b) === rows(b));
      b.press('ArrowDown');
      assert.equal(b.one('.tr.on').dataset.market, 'DK');
    });

  test(`${way}: when no window is left, nobody has the keys`, async () => {
    const b = await open();
    rows(b).focus();
    through(b, leave, () => [...b.desk.windows.list].forEach(({ id }) => b.desk.windows.close(id)));
    assert.equal(b.desk.windows.front(), undefined);
    assert.ok(isNobodys(b));
  });

  test(`${way}: if nobody had the keys, nobody has them, and search lets go of them at once`, async () => {
    const b = await open();
    active(b).blur();
    through(b, leave);
    assert.ok(isNobodys(b));
  });

  test(`${way}: when the button on a page that had the keys is gone, the next letter takes nothing that was chosen`, async () => {
    const b = await nora();
    b.pen.choose(['Nora recommends', 0], ['Nora recommends', 4]);
    const was = b.pen.text(b.pen.para('Nora recommends'));
    const move = b.button(/^Move/, '.win.document .decide button');
    move.focus();
    through(b, leave, () => move.remove());
    assert.ok(isNobodys(b));
    strike(b, 's');
    assert.equal(b.pen.text(b.pen.para('recommends')), `${was.slice(0, 4)}s${was.slice(4)}`);
  });
}

test('Enter on an answer: what it opens has the keys, and not whoever had them', async () => {
  const b = await open();
  b.desk.open('tasks');
  b.settle();
  b.win('tasks').querySelector('.app button').focus();
  b.ask('norw');
  b.run(200);
  b.press('Enter');
  assert.equal(b.desk.windows.front().id, 'markets');
  assert.ok(active(b) === rows(b));
  assert.equal(b.one('.tr.on').dataset.market, 'NO');
});

test('Enter on the move: the table is made ready behind search and has the keys, and not the button in it that had them', async () => {
  const b = await open();
  const had = b.win('markets').querySelector('[data-sort="stock"]');
  had.focus();
  assert.ok(active(b) === had);
  b.ask('uk');
  b.settle();
  b.press('Enter', { metaKey: true });
  assert.ok(active(b) === rows(b));
  assert.equal(b.one('.tr.on').dataset.market, 'GB');
});

/** Nora has written on the page, and the table lies over it with the keys. */
async function overThePage() {
  const b = await nora();
  b.pen.at('Nora recommends', 15);
  const { where } = b.pen;
  b.desk.open('markets');
  b.settle();
  rows(b).focus();
  return { b, where };
}
for (const [way, leave] of Object.entries(byHand))
  test(`${way}: when the table over a page is closed meanwhile, you write on where you were`, async () => {
    const { b, where } = await overThePage();
    through(b, leave, () => b.desk.windows.close('markets'));
    assert.ok(active(b) === b.pen.box);
    assert.equal(b.pen.where, where);
  });
for (const [way, leave] of Object.entries(byFinger))
  test(`${way}: when the table over a page is closed meanwhile, the page is there for reading`, async () => {
    const { b } = await overThePage();
    through(b, leave, () => b.desk.windows.close('markets'));
    assert.ok(isNobodys(b), 'the keyboard on the screen stays down');
  });
