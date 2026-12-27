import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onTopOf } from '../src/store/edits.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';
import { until } from './store/looking.js';

/** Launch markets: choosing, sorting, filtering, and writing a number. */

const codes = (b) => b.all('.tr').map((row) => row.dataset.market).join(' ');
const row = (b, id) => b.one(`.tr[data-market="${id}"]`);
const cell = (b, id = 'GB') => row(b, id).querySelector('[data-stock]');
const chosen = (b) => b.all('.tr.on').map((one) => one.dataset.market).join();
const writes = (b, id, number) => {
  b.double(cell(b, id));
  b.write('.rows input', number);
};
const change = (b, id, number, key = 'Enter') => {
  writes(b, id, number);
  b.key(key);
};
/** From the keyboard, and nothing has moved yet. */
const press = (b, words) => b.fire(b.button(words, '.seg button, .th'), 'click', { detail: 0 });
/** Somebody else changes a number, and it lands here. */
const comes = (b, id, stock) => {
  b.store.commit({ label: 'Theirs', edits: [onTopOf(b.desk.content.one('market', id), { stock })] });
  b.settle();
};
const stocks = (b) => codes(b).split(' ').map((id) => b.desk.content.one('market', id).stock);

test('fourteen markets, and one figure that says what is missing', async () => {
  const b = await open();
  assert.equal(b.all('.tr').length, 14);
  assert.equal(b.text('.sum'), '4,314units missing in three markets45,646 of 49,960 orders covered · 91%');
  assert.equal(b.all('.tr.hot').map((one) => one.dataset.market).join(), 'GB,IT,CH');
  assert.equal(b.all('.tr .gap').length, 3, 'a gap only where something is missing');
  assert.equal(row(b, 'CH').querySelector('.gap').style.transform, 'scaleX(1)');
});

test('it is chosen with a press or with the arrows, and the ring is only for the keyboard', async () => {
  const b = await open();
  b.click(row(b, 'IT'));
  assert.equal(chosen(b), 'IT');
  assert.ok(b.one('.rows').classList.contains('quiet'));
  b.key('ArrowDown');
  assert.equal(chosen(b), 'DK');
  assert.ok(!b.one('.rows').classList.contains('quiet'));
  for (const [key, id] of [['End', 'IE'], ['ArrowDown', 'IE'], ['Home', 'DE'], ['ArrowUp', 'DE']]) {
    b.key(key);
    assert.equal(chosen(b), id, key);
  }
});

test('the light jumps to the row you step to, and to the filter you press: nothing glides', async () => {
  const b = await open();
  b.click(row(b, 'IT'));
  b.press('ArrowDown');
  assert.equal(b.all('.rows .on').length, 1);
  assert.notEqual(b.one('.rows .on').dataset.market, 'IT');
  b.frame();
  assert.equal(b.desk.motion.busy, false, 'and nothing moves afterwards');
  b.ask('');
  b.settle();
  b.press('ArrowDown');
  b.run(110); // the answer beside it comes up to full light
  assert.equal(b.desk.motion.busy, false);
});

test('a column sorts, and turns round when it is pressed again', async () => {
  const b = await open();
  const sort = (name) => b.click(b.button(new RegExp(`^${name}`), '.th'));
  sort('Market');
  assert.match(codes(b), /^AT DK FI FR DE/);
  sort('Market');
  assert.match(codes(b), /^GB CH SE/);
  sort('Cover');
  assert.match(codes(b), /IT GB CH$/);
  assert.equal(b.all('.th svg').length, 1);
  sort('Pre-orders');
  assert.match(codes(b), /^DE GB FR/);
});

test('the filter shows those that wait, rows close up, and no words ever lie on others', async () => {
  const b = await open();
  const press = (words) => b.tap(b.button(words, '.seg button'));
  const watch = (ms) => {
    for (let t = 0; t < ms; t += 17) {
      b.frame();
      assert.deepEqual(b.overlaps(), []);
    }
  };
  press(/^Not ready/);
  watch(500);
  assert.equal(codes(b), 'GB IT CH');
  press(/^All/);
  watch(600);
  assert.equal(b.all('.tr').length, 14);
  press(/^Not ready/);
  watch(17);
  const there = b.light(row(b, 'DE'));
  assert.ok(there > 0.05 && there < 0.9, 'it is on its way out');
  press(/^All/);
  assert.ok(Math.abs(b.light(row(b, 'DE')) - there) < 0.01, 'turned round, it comes back from the light it had');
  watch(600);
  assert.ok(b.all('.tr').length === 14 && b.all('.tr').every((one) => b.light(one) === 1), 'turned round, all are there in full light');
});

test('a number can be written, and everything follows it', async () => {
  const b = await open();
  change(b, 'GB', '7,900');
  assert.match(row(b, 'GB').textContent, /7,900.*101%.*Ready/s);
  assert.match(b.text('.sum'), /two markets47,261 of 49,960 orders covered · 95%$/);
  assert.match(b.text('.live'), /2 not readyGBUnited Kingdom101%Ready/);
  assert.match(b.text('[data-sentence="stand"]'), /^Twelve of fourteen markets have the stock they need\. ItalyAiko is short/);
  assert.match(b.text('.note'), /United Kingdom changed from 6,200 to 7,900/);
  assert.match(b.text('.page'), /What we decide today/, 'a number decides nothing');
  b.click('.note .bt');
  assert.match(cell(b).textContent, /6,200/);
  assert.equal(b.has('.note'), false);
});

test('Escape keeps the old number, a press elsewhere saves the new one, and nonsense changes nothing', async () => {
  const b = await open();
  b.click(row(b, 'GB'));
  b.key('Enter');
  b.write('.rows input', '1');
  b.key('Escape');
  assert.match(cell(b).textContent, /6,200/);
  b.double(cell(b, 'IT'));
  b.write('.rows input', '2500');
  b.click(row(b, 'NO'));
  assert.match(cell(b, 'IT').textContent, /2,500/);
  assert.equal(chosen(b), 'NO', 'and that press did what it was meant for');
  change(b, 'DE', 'many');
  assert.match(cell(b, 'DE').textContent, /9,800/);
});

test('what one market has over does not help another', async () => {
  const b = await open();
  change(b, 'DE', '20000');
  assert.match(b.text('.sum'), /45,646 of 49,960/);
});

test('when every market is ready it is said everywhere, and an empty filter speaks', async () => {
  const b = await open();
  for (const id of ['GB', 'IT', 'CH']) change(b, id, '9000');
  assert.match(b.text('.sum'), /units to spare, every market is ready/);
  assert.match(b.text('[data-sentence="stand"]'), /^All fourteen markets have the stock they need/);
  assert.equal(b.text('[data-waiting]'), 'All ready');
  b.click(b.button(/^Not ready/, '.seg button'));
  assert.equal(b.text('.rows'), 'Every market has the stock it needs');
});

const lateWays = {
  'the filter': (b) => press(b, /^Not ready/),
  'the View menu': (b) => {
    b.tap(b.button(/^View$/, '.mi'));
    b.tap(b.button(/^Markets Not Ready/, '.menu button'));
  },
};
for (const [how, chooses] of Object.entries(lateWays))
  for (const [id, number, shown] of [['GB', '9999', 'IT CH'], ['DE', '5', 'DE GB IT CH']])
    test(`${id} is written to ${number}, and at once ${how} is asked for those that aren’t ready: they are shown, and no others`, async () => {
      const b = await open();
      writes(b, id, number);
      chooses(b);
      b.settle();
      assert.equal(codes(b), shown);
      assert.equal(b.text('[data-only="late"]'), `Not ready${shown.split(' ').length}`, 'as many as the button says');
      assert.ok(shown.includes(chosen(b)) && chosen(b), 'one that can be seen is chosen');
      assert.ok(b.all('.tr').every((one) => b.light(one) === 1));
      b.command('z');
      b.settle();
      assert.equal(codes(b), 'GB IT CH', 'taken back, it is as before');
    });

test('those that aren’t ready come and go as others change them, each to its place, and the keys stay where they are', async () => {
  const b = await open();
  b.click(b.button(/^Not ready/, '.seg button'));
  b.click(b.button(/^In stock/, '.th'));
  assert.equal(codes(b), 'GB IT CH');
  comes(b, 'GB', 100);
  assert.equal(codes(b), 'GB IT CH', 'no row changes its place by itself');
  b.ask('');
  b.settle();
  const keys = b.document.activeElement;
  comes(b, 'DE', 5);
  assert.equal(codes(b), 'GB IT DE CH');
  comes(b, 'IT', 9000);
  assert.equal(codes(b), 'GB DE CH');
  assert.ok(b.document.activeElement === keys && keys === b.one('.cmd input'), 'what is being written elsewhere goes on');
});

test('sorted by a number that is on its way, the column is put right once it has landed, and only then', async () => {
  const b = await open();
  writes(b, 'GB', '1');
  press(b, /^In stock/);
  b.settle();
  const sorted = codes(b);
  assert.deepEqual(stocks(b), stocks(b).toSorted((one, other) => other - one));
  comes(b, 'DE', 2);
  assert.equal(codes(b), sorted);
  b.double(cell(b, 'FR'));
  assert.equal(codes(b), sorted, 'nor when somebody begins to write');
  b.key('Escape');
  assert.equal(codes(b), sorted);
});

test('while a number is being written no row moves, and what waited comes afterwards', async () => {
  const b = await open();
  writes(b, 'GB', '1');
  press(b, /^In stock/);
  b.fire(cell(b, 'IT'), 'dblclick');
  const early = codes(b);
  b.settle();
  assert.ok(b.has('.rows input'));
  assert.equal(codes(b), early);
  assert.notDeepEqual(stocks(b), stocks(b).toSorted((one, other) => other - one));
  b.key('Escape');
  assert.deepEqual(stocks(b), stocks(b).toSorted((one, other) => other - one));
});

test('while you write a number, whoever is in another row stays there, and nobody’s colour is in your field', async () => {
  const b = await open();
  const mateo = () => row(b, 'GB').querySelector('.who')?.dataset.person;
  assert.equal(mateo(), 'mateo');
  b.double(cell(b, 'IT'));
  assert.equal(mateo(), 'mateo', 'he hasn’t gone anywhere');
  b.key('Escape');
  b.double(cell(b, 'GB'));
  assert.equal(mateo(), undefined, 'his letter would lie over your number');
  b.key('Escape');
  assert.equal(mateo(), 'mateo');
});

test('⌘Z in the field belongs to the words in it', async () => {
  const b = await open();
  change(b, 'GB', '7000');
  b.double(cell(b));
  b.command('z');
  b.key('Escape');
  assert.match(cell(b).textContent, /7,000/);
});

const italy = (b) => b.desk.content.one('market', 'IT').stock;

test('a double-click in the number selects what is there and Escape still throws it away', async () => {
  const b = await open();
  writes(b, 'IT', '29');
  const field = b.one('.rows input');
  b.double(field);
  assert.equal(italy(b), 2400);
  assert.ok(field.isConnected && b.document.activeElement === field);
  assert.equal(field.value, '29');
  b.key('Escape');
  await null;
  assert.equal(italy(b), 2400);
  assert.equal(b.store.known().length, 0);
});

for (const digits of ['2９００', '２９００'])
  test(`all the digits of ${digits} count`, async () => {
    const b = await open();
    change(b, 'IT', digits);
    assert.equal(italy(b), 2900);
  });

for (const key of ['Enter', 'Escape'])
  test(`${key} belongs to the keyboard while a digit is being made`, async () => {
    const b = await open();
    writes(b, 'IT', '29');
    const field = b.one('.rows input');
    for (const how of [{ isComposing: true }, { keyCode: 229 }]) {
      assert.ok(!b.press(key, how).prevented);
      assert.ok(field.isConnected && b.document.activeElement === field);
      assert.equal(italy(b), 2400);
    }
    b.write('.rows input', '2900');
    b.key(key);
    assert.equal(italy(b), key === 'Enter' ? 2900 : 2400);
  });

test('Done on a keypad with no Enter saves once and offers Undo', async () => {
  const b = await open();
  writes(b, 'IT', '2900');
  b.one('.rows input').blur();
  await null;
  b.settle();
  assert.ok(!b.has('.rows input'));
  assert.equal(italy(b), 2900);
  assert.equal(b.store.known().length, 1);
  assert.match(b.text('.note'), /Italy changed from 2,400 to 2,900/);
  b.click('.note .bt');
  assert.equal(italy(b), 2400);
});

test('search, another window and another tab leave the number in the field', async () => {
  const b = await open();
  writes(b, 'IT', '29');
  const field = b.one('.rows input');
  b.command('k');
  await null;
  assert.ok(b.document.activeElement === b.one('.cmd input'));
  b.key('Escape');
  assert.ok(b.document.activeElement === field);
  b.fire(field, 'focusout');
  await null;
  b.document.hasFocus = () => false;
  field.blur();
  await null;
  field.focus();
  b.document.hasFocus = () => true;
  b.document.hidden = true;
  field.blur();
  await null;
  b.document.hidden = false;
  field.focus();
  assert.ok(field.isConnected && field.value === '29');
  b.key('Escape');
  await null;
  assert.equal(italy(b), 2400);
  assert.equal(b.store.known().length, 0);
});

test('without Promise.withResolvers Italy can be changed, taken back and written about', async (t) => {
  const b = await open('#beside');
  const before = Promise.withResolvers;
  t.after(() => (Promise.withResolvers = before));
  Promise.withResolvers = undefined;
  change(b, 'IT', '2900');
  assert.equal(italy(b), 2900);
  assert.match(b.text('.page'), /Twelve of fourteen/);
  b.command('z');
  b.settle();
  assert.equal(italy(b), 2400);
  assert.match(b.text('.page'), /Eleven of fourteen/);
  new Pen(b).at('Nora recommends').type(' Today.');
  b.run(1200);
  await until(() => b.store.state === 'live', 'the changes to reach the place');
  assert.ok(b.place.everything().docs.some((doc) => doc.type === 'passage' && doc.text.endsWith(' Today.')));
});
