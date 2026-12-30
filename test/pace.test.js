import assert from 'node:assert/strict';
import { test } from 'node:test';
import { move } from '../src/launch/decision.js';
import { howItStands, notReady, standing } from '../src/launch/markets.js';
import { createMotion } from '../src/motion/motion.js';
import { kelvin } from '../src/store/kelvin.js';
import { here } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Pace } from '../src/store/pace.js';
import { Place } from '../src/store/place.js';
import { clockwork } from './help/clockwork.js';

/** A place, and somebody watching the markets, the decision and the tasks in it. */
function setUp({ calm = false } = {}) {
  const place = new Place({ docs: kelvin() });
  const time = clockwork();
  const motion = createMotion(time.window, { calm });
  const store = new MemoryStore({ line: here(place), me: { id: 'you', name: 'You' } });
  const pace = new Pace(store, motion);
  const seen = {};
  const moments = [];
  for (const type of ['market', 'decision', 'task'])
    pace.watch({ type }, ({ value, moment }) => {
      seen[type] = value;
      if (type === 'market') moments.push(moment);
    });
  const uk = () => seen.market.find((market) => market.id === 'GB');
  const task = () => seen.task.find((one) => one.id === 'decide');
  /** Everything that says how it stands with the United Kingdom. */
  const says = () => [standing(uk()) === 'ready', notReady(seen.market) === '2 not ready', /^Twelve/.test(howItStands(seen.market)), seen.decision[0].state === 'moved', task().state === 'done'];
  const other = new MemoryStore({ line: here(place), me: { id: 'nora', name: 'Nora Lind' } });
  return { time, store, other, pace, seen, uk, task, says, moments, decision: () => seen.decision[0], both: () => ({ decision: seen.decision[0], task: task() }) };
}
const T = { hold: 200 };

/** In every picture, everything says the same. Gives back when it turned. */
function turnsOnce({ time, says }, pictures = 60) {
  let turned = null;
  const before = says()[0];
  for (let i = 0; i < pictures; i++) {
    time.frame();
    const now = says();
    assert.ok(now.every((one) => one === now[0]), `after ${i + 1} pictures: ${now}`);
    if (now[0] !== before && turned === null) turned = i + 1;
  }
  return turned;
}

test('it is true at once, and the picture waits until the button has said so', () => {
  const desk = setUp();
  desk.pace.hold(T.hold);
  desk.pace.commit(move(desk.both(), '14:20'));
  desk.store.watch({ type: 'market', id: 'GB' }, ({ value }) => assert.equal(value.stock, 7900));
  desk.time.run(190);
  assert.equal(desk.uk().stock, 6200);
  desk.time.run(60);
  assert.ok(desk.uk().stock > 6200);
});

test('one value, one frame: the figure lands, and every word turns with it', () => {
  const desk = setUp();
  desk.pace.commit(move(desk.both(), '14:20'));
  const turned = turnsOnce(desk);
  assert.ok(turned >= 12 && turned <= 15, `it landed after ${turned} pictures`);
  assert.equal(desk.uk().stock, 7900, 'nothing ticks on after the words have turned');
});

test('on the way the figure only goes up, and never says that nothing is missing before it is so', () => {
  const desk = setUp();
  desk.pace.commit(move(desk.both(), '14:20'));
  const stocks = [];
  for (let i = 0; i < 40; i++) {
    desk.time.frame();
    stocks.push(desk.uk().stock);
  }
  assert.ok(stocks.every((stock, i) => !i || stock >= stocks[i - 1]));
  assert.ok(stocks.filter((stock) => stock < 7900).every((stock) => stock < 7815), String(stocks));
  assert.ok(new Set(stocks).size > 10, 'it is seen to travel');
});

test('undo turns the words back at once and lets the figure follow', () => {
  const desk = setUp();
  desk.pace.commit(move(desk.both(), '14:20'));
  desk.time.settle();
  desk.pace.undo();
  assert.equal(desk.decision().state, 'open');
  assert.equal(desk.task().state, 'open');
  assert.equal(desk.uk().stock, 7815);
  desk.time.frame();
  assert.deepEqual(desk.says(), [false, false, false, false, false], 'in the first picture everything says the same');
  desk.time.run(60);
  assert.ok(desk.uk().stock < 7815 && desk.uk().stock > 6200);
  desk.time.settle();
  assert.equal(desk.uk().stock, 6200);
});

test('an undo on the way turns it round from where it is', () => {
  const desk = setUp();
  desk.pace.commit(move(desk.both(), '14:20'));
  desk.time.run(100);
  const there = desk.uk().stock;
  desk.pace.undo();
  desk.time.frame();
  assert.ok(Math.abs(desk.uk().stock - there) < 200, `${there} → ${desk.uk().stock}`);
  desk.time.settle();
  assert.equal(desk.uk().stock, 6200);
  assert.equal(desk.decision().state, 'open');
});

test('an undo while the button still says so leaves everything as it was', () => {
  const desk = setUp();
  desk.pace.hold(T.hold);
  desk.pace.commit(move(desk.both(), '14:20'), { landed: () => assert.fail('it never landed') });
  desk.time.run(90);
  desk.pace.undo();
  desk.time.settle();
  assert.equal(desk.uk().stock, 6200);
  assert.deepEqual(desk.says(), [false, false, false, false, false]);
});

test('a window opened while the button still says so shows the same figure as the others', () => {
  const desk = setUp();
  desk.pace.hold(T.hold);
  desk.pace.commit(move(desk.both(), '14:20'));
  desk.time.run(50);
  let late;
  desk.pace.watch({ type: 'market', id: 'GB' }, ({ value }) => (late = value.stock));
  for (let i = 0; i < 40; i++) {
    assert.equal(late, desk.uk().stock);
    desk.time.frame();
  }
  assert.equal(late, 7900);
});

test('the place saying that it is saved is nothing to look at', async () => {
  const desk = setUp();
  desk.pace.hold(T.hold);
  await desk.pace.commit(move(desk.both(), '14:20')).done;
  desk.time.run(150);
  assert.equal(desk.uk().stock, 6200, 'the answer started the figures before the button was done');
});

test('what somebody else does is followed in the same way, without waiting', async () => {
  const desk = setUp();
  await desk.other.commit(move(desk.both(), '14:20')).done;
  assert.equal(desk.uk().stock, 6200);
  const turned = turnsOnce(desk);
  assert.ok(turned <= 16, `it landed after ${turned} pictures`);
});

test('two changes on top of each other end where the last one says', () => {
  const desk = setUp();
  desk.pace.commit(move(desk.both(), '14:20'));
  desk.time.run(100);
  desk.pace.commit({ label: 'More', edits: [{ type: 'market', id: 'GB', add: { stock: 100 } }, { type: 'market', id: 'IT', add: { stock: 500 } }] });
  desk.time.settle();
  assert.equal(desk.uk().stock, 8000);
  assert.equal(notReady(desk.seen.market), '1 not ready');
  assert.equal(desk.decision().state, 'moved');
});

test('a number somebody wrote is there at once, with everything that was on its way, and nothing old comes after it', () => {
  const desk = setUp();
  const stocks = () => ['GB', 'IT'].map((id) => desk.seen.market.find((market) => market.id === id).stock);
  desk.pace.commit({ label: 'More', edits: [{ type: 'market', id: 'GB', add: { stock: 1000 } }, { type: 'market', id: 'IT', add: { stock: 100 } }] });
  desk.time.run(60);
  let landed = 0;
  desk.pace.hold(T.hold);
  desk.pace.commit({ label: 'Written', edits: [{ type: 'market', id: 'GB', add: { stock: 700 } }] }, { written: true, landed: () => (landed += 1) });
  assert.deepEqual([...stocks(), landed], [7900, 2500, 1]);
  desk.pace.undo();
  const seen = [];
  for (let i = 0; i < 60; i++) desk.time.frame(), seen.push(desk.uk().stock);
  assert.ok(seen.every((stock, i) => !i || stock <= seen[i - 1]), String(seen));
  assert.ok(new Set(seen).size > 10, 'taken back, it travels, and what was on its way before doesn’t cut it short');
  assert.equal(seen.at(-1), 7200);
});

test('with reduced motion the figures change in place, and the words with them', () => {
  const desk = setUp({ calm: true });
  let landed = 0;
  desk.pace.commit({ label: 'Two', edits: [{ type: 'market', id: 'GB', add: { stock: 1700 } }, { type: 'market', id: 'IT', add: { stock: 500 } }] }, { landed: () => (landed += 1) });
  assert.equal(desk.uk().stock, 7900);
  assert.equal(notReady(desk.seen.market), '1 not ready');
  assert.equal(landed, 1);
});
