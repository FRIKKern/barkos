import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { here } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Place } from '../src/store/place.js';
import { Company } from './help/company.js';
import { until } from './help/lent.js';
import { breath } from './help/pages.js';
import { begin, open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

/** Take the clock, and draw the whole desk back. Looking changes nothing, and letting go is now. */

/** A desk where the start is known, and a hand on its clock. */
async function sit(place = new Place({ docs: kelvin() }), id = 'you', name = 'You', company = null) {
  const me = { id, name };
  const { browser: b, opened } = begin({ address: '#write' }, async () => ({
    store: Object.assign(new MemoryStore({ line: here(place), me, ...(company && { faces: company.join(me) }) }), { began: kelvin() }),
    others: Boolean(company),
  }));
  await opened;
  for (const file of ['markets', 'files']) b.desk.open(file);
  const hand = (type, px = 0) => b.fire(b.one('.clock'), type, { clientX: 1500 - px, buttons: type === 'pointerup' ? 0 : 1 });
  const rest = async () => { for (let i = 0; i < 4; i++) await breath(), b.settle(); };
  const does = { hold: () => hand('pointerdown'), pull: (px) => (hand('pointermove', px), b.frame()), draw: (px) => (b.hold(), b.pull(px)), letGo: () => hand('pointerup') };
  return Object.assign(b, { place, rest, pen: new Pen(b), ...does, was: (file) => b.one(`[data-then="${file}"]`), chip: () => b.text('.when'), isPast: () => b.element.classList.contains('past') });
}
const write = (b, number) => (b.double('.win[data-file="markets"] .tr[data-market="GB"] [data-stock]'), b.write('.rows input', String(number)));
const save = (b, number) => (write(b, number), b.key('Enter'), b.rest());
/** What the windows say: not who is there, nor where the keys are. */
function says(win) {
  const [page, table, list, still] = ['launch', 'markets', 'tasks', 'still'].map((file) => win(file).cloneNode(true));
  page.querySelectorAll('.car').forEach((one) => one.remove());
  return [[page, '[data-para], .lr, .decide'], [table, '[data-stock-now], .say, .fig, .tot, .st'], [list, '.gl, .tk1'], [still, '.under']].map(([box, what]) => box.querySelectorAll(what).map((one) => one.textContent));
}

test('a number, a sentence, a tick and the units go back together, there and back is one road, and letting go is now', async () => {
  const b = await sit();
  const living = () => says((file) => b.win(file));
  const held = [living()];
  const tick = () => b.click(b.all('.tk1').find((one) => /press list/.test(one.textContent)));
  for (const act of [() => save(b, 7000), () => (b.pen.at('Kelvin Two ships'), b.pen.type(' Soon.'), b.desk.saveAll()), tick, () => b.click('[data-act="move"]'), () => b.desk.undo()]) {
    await act();
    await b.rest();
    b.desk.windows.list.forEach(({ work }) => work.reopen?.()); // as it is when it is opened
    held.push(living());
  }
  assert.equal(new Set(held.map(String)).size, 5, 'each has changed something, and the last one took the units back');
  const [now, clock] = [living(), b.text('.clock')];
  b.draw(9);
  assert.deepEqual([b.chip(), b.has('.then'), b.isPast()], ['Now', false, false], 'a press shows the line, and changes nothing');
  const pictures = [];
  for (const back of [1, 2, 3, 4, 5, 6, 4, 2, 5, 1]) {
    b.pull(back * 24 - 9);
    assert.deepEqual(says(b.was), held[6 - back], `${back} back, every window in the same picture`);
    assert.equal(b.one('.then').innerHTML, (pictures[back] ??= b.one('.then').innerHTML), 'the same on the way home');
    assert.deepEqual(living(), now, 'and the desk itself is never told');
  }
  assert.match(b.chip(), /^You · Take back “Move 1,700 units” · ./);
  const here = () => [b.has('.then'), b.has('.when'), b.isPast(), b.text('.clock')];
  const mark = () => Number(/-?[\d.]+/.exec(b.one('.marks i').style.transform)[0]);
  b.pull(72);
  b.letGo();
  assert.deepEqual([...here(), mark()], [false, false, false, clock, -72], 'letting go is now in the same picture, and only the mark goes home');
  b.run(60);
  const way = mark();
  b.hold();
  assert.deepEqual([b.isPast(), mark(), way > -72 && way < -12], [true, way, true], 'pressed on its way, it is held where it was');
  b.letGo();
  b.run(400);
  assert.deepEqual([...here(), b.has('.marks')], [false, false, false, clock, false]);
});

test('half a sentence and half a number stay in the hand while others write, and the line stands still', async () => {
  const nora = await sit(undefined, 'nora', 'Nora Lind');
  const mateo = await sit(nora.place, 'mateo', 'Mateo Cruz');
  await save(nora, 8000);
  nora.pen.at('Nora recommends', 5);
  nora.pen.type('and Half ');
  const { where } = nora.pen;
  nora.draw(24);
  const seen = () => [nora.chip(), nora.one('.then').innerHTML];
  const past = seen();
  await save(mateo, 8200);
  await nora.rest();
  nora.pull(25);
  assert.deepEqual(seen(), past);
  nora.pull(48);
  nora.pull(24);
  assert.deepEqual(seen(), past, 'nor does the stop change when it is come to again');
  nora.pull(0);
  assert.match(nora.chip(), /^Now · [12] since$/);
  nora.letGo();
  assert.equal(nora.pen.where, where, 'every letter, and the caret');
  nora.run(1200);
  await nora.rest();
  write(nora, 74);
  nora.draw(24);
  nora.letGo();
  assert.deepEqual([nora.one('.rows input').value, nora.place.changes.size], ['74', 3], 'her two saves and his: a press on the clock is no press in the table');
});

test('nothing is done to a desk that is out of sight, and a letter comes home and is written', async () => {
  const b = await sit();
  await save(b, 7000);
  b.pen.at('Nora recommends', 5);
  for (const [key, more, isTaken] of [['z', { metaKey: true }, true], ['Backspace', {}, true], ['x', {}, false]]) {
    b.draw(24);
    b.press('Meta', { metaKey: true });
    assert.ok(b.isPast(), 'a key that does nothing alone changes nothing');
    assert.deepEqual([Boolean(b.press(key, more).prevented), b.isPast()], [isTaken, false], key);
    b.settle();
  }
  const clock = b.one('.clock');
  clock.focus();
  for (const [key, says] of [['ArrowLeft', /^1 You · Change stock/], ['Home', /^0 Before the first change$/]]) {
    b.press(key);
    assert.match(`${clock.getAttribute('aria-valuenow')} ${clock.getAttribute('aria-valuetext')}`, says);
  }
  b.tap('.win[data-file="launch"] [data-act="move"]');
  await b.rest();
  assert.deepEqual([b.isPast(), b.place.changes.size], [false, 1]);
});

test('the first stop is what stands there now, and nothing has another place', async () => {
  const b = await sit();
  b.click('[data-sort="stock"]');
  await save(b, 12000);
  for (const title of b.all('.tk1:not(.done) .tx').map((one) => one.textContent).filter((one) => !/^Decide/.test(one))) b.click(b.all('.tk1').find((one) => one.textContent.includes(title))), await b.rest();
  b.click('[data-act="move"]'); // it ticks a task from the page, and the task stays where it stood
  await b.rest();
  const living = () => says((file) => b.win(file));
  const now = living();
  assert.equal(b.text('.win[data-file="tasks"] .gl'), 'Open0');
  b.fire(b.one('.win.files [data-opens="launch"]'), 'pointerdown');
  b.draw(24);
  assert.deepEqual(says(b.was), now);
  assert.deepEqual([...b.was('files').querySelectorAll('.on')].map((one) => one.dataset.opens), ['launch'], 'and the file you have chosen is still the chosen one');
  b.letGo();
  b.settle();
  b.desk.windows.list.forEach(({ work }) => work.reopen?.());
  assert.notDeepEqual(living(), now, 'opened anew it would be another order');
});

test('a key that would press a button there presses nothing, and neither does a hand that has let go', async () => {
  const b = await sit();
  await save(b, 7000);
  b.all('.tk1')[0].focus();
  b.draw(24);
  assert.deepEqual([Boolean(b.press(' ').prevented), b.isPast()], [true, false]);
  b.letGo();
  b.settle();
  b.draw(24);
  b.fire(b.one('.clock'), 'pointermove', { clientX: 1400, buttons: 2 });
  assert.equal(b.isPast(), false, 'the other button is still down, and nobody holds the clock');
  b.settle();
  b.one('.clock').focus();
  b.click(b.all('.mi').find((one) => one.textContent === 'File'));
  const { open } = b.desk.menus;
  b.press('ArrowLeft');
  assert.deepEqual([b.isPast(), Boolean(b.desk.menus.open) && b.desk.menus.open !== open, b.place.changes.size], [false, true, 1], 'an open menu has the arrows');
});

test('nobody is there in the past, and a page that wasn’t made yet says so', async () => {
  const b = await sit();
  await save(b, 7000);
  b.click(b.button(/^New Page$/));
  await b.rest();
  const { id, title } = b.desk.files().at(-2);
  b.draw(24);
  for (const file of [id, 'files']) assert.ok(b.was(file).textContent.includes(title));
  assert.equal(b.all('.then .p, .then .who, .then .car, .then .mk').length, 0);
  b.pull(48);
  assert.equal(b.was(id).querySelector('.app').textContent, 'Not made yet');
  assert.equal(b.one('.then').innerHTML.includes(title), false, 'and nothing tells of it');
});

test('where others can be, a page goes back too, and the one who is on it now has no cursor there', async () => {
  const company = new Company();
  const nora = await sit(undefined, 'nora', 'Nora Lind', company);
  const mateo = await sit(nora.place, 'mateo', 'Mateo Cruz', company);
  const before = says((file) => nora.win(file));
  await save(nora, 7000);
  mateo.desk.open('launch'); // where somebody is, is told of the window in front
  mateo.settle();
  mateo.pen.at('Nora recommends', 20);
  const cursor = () => nora.win('launch').querySelector('.others .car');
  await until(nora, () => (mateo.frame(), cursor()), 'she sees where he is');
  nora.draw(39);
  assert.deepEqual(says(nora.was), before);
  assert.equal(nora.all('.then .others, .then .car').length, 0);
  nora.letGo();
  assert.ok(!nora.isPast() && cursor(), 'and now he is there again');
});

test('without a past that is proved, and where the start isn’t known, the clock is a clock', async () => {
  const b = await sit();
  for (const listen of b.place.listeners) listen({ docs: [{ ...b.place.docs.get('market GB'), stock: 1 }], changes: [] });
  b.draw(24);
  assert.equal(['.marks', '.when', '.then', '.clock[role]'].some((one) => b.has(one)), false);
  assert.equal((await open()).has('.clock[role]'), false);
});
