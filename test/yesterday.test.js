import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asks, atWork, dayGoes, goesTo, HOUR, isOnlyAClock, lent, living, MIDNIGHT, ONE, questions, rest, sit, tick, tool } from './help/days.js';
import { says } from './help/hand.js';
import { again, move, set, until } from './help/lent.js';
import { DAY } from './stand-in/browser.js';
import { No } from './store/fake-documents.js';

/** Looking back on a Barkpark: as far as the day goes, and only where it can be proved. The Barkpark is a stand-in. */

test('two at work: every window goes back together through the day, to how it began, and just the same after a reload', async () => {
  const barkpark = await lent();
  const [nora, mateo] = [await sit(barkpark, 'nora'), await sit(barkpark, 'mateo')];
  const held = [living(nora)];
  const writes = () => {
    nora.pen.at('Kelvin Two ships');
    nora.pen.type(' Soon.');
    nora.pen.at('Nora recommends').enter().type('A line of hers.');
    nora.desk.saveAll();
    return until(nora, () => nora.text('.win.document .sub') === 'Saved', 'her words are saved');
  };
  for (const act of [() => set(nora, 'GB', 7000), writes, () => tick(mateo, /press list/), () => move(mateo), () => mateo.desk.undo()]) {
    await act();
    await rest(barkpark, nora, mateo);
    held.push(living(nora));
  }
  assert.equal(new Set(held.map(String)).size, 5, 'each has changed something, and the last one took the units back');
  for (const come of [() => nora, async () => atWork(await again(barkpark, nora))]) {
    const b = await come();
    const now = living(b);
    assert.equal(b.one('.clock').getAttribute('role'), 'slider');
    await asks(b);
    b.draw(9);
    for (const back of [1, 2, 3, 4, 5, 6, 2, 6]) {
      b.pull(back * 24 - 9);
      assert.deepEqual(says(b.was), held[6 - back], `${back} back`);
      assert.deepEqual(says((file) => b.win(file)), now, 'and the desk itself is never told');
    }
    assert.equal(b.chip(), 'As the day began');
    b.pull(15);
    assert.match(b.chip(), /^Mateo.* · Take back “Move 1,700 units” · 14:20$/);
    b.letGo();
    b.settle();
  }
});

test('what was done yesterday stands as the day begins, also when it is taken back or gone on with today', async () => {
  const barkpark = await lent(async (barkpark) => {
    const nora = await sit(barkpark, 'nora');
    nora.pen.at('Nora recommends').enter().type('A line from yesterday.');
    nora.desk.saveAll();
    await until(nora, () => nora.text('.win.document .sub') === 'Saved', 'it is saved');
    set(nora, 'GB', 7000);
    await rest(barkpark, nora);
    nora.store.close();
  });
  const nora = await sit(barkpark, 'nora');
  const morning = living(nora);
  nora.desk.undo();
  await rest(barkpark, nora);
  nora.pen.at('A line from yesterday.').type(' And today.');
  nora.desk.saveAll();
  await until(nora, () => nora.text('.win.document .sub') === 'Saved', 'it is saved');
  await rest(barkpark, nora);
  await asks(nora);
  nora.draw(72);
  assert.deepEqual([nora.chip(), says(nora.was)], ['As the day began', morning]);
  nora.pull(48);
  assert.match(nora.chip(), /^You · Take back “Change stock in .*” · 14:20$/);
});

test('a move that is saved while the clock strikes twelve is wholly today’s', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  const before = living(nora);
  let time = MIDNIGHT - 1;
  barkpark.store.clock = () => time++; // the change is written the day before, and what it did the day after
  move(nora);
  await rest(barkpark, nora);
  await asks(nora);
  nora.draw(48);
  assert.deepEqual(says(nora.was), before);
});

test('a thing that lacks something is shown in the past as it is shown now', async () => {
  const bare = (id, title) => ({ create: { _type: 'osTask', _id: id, title, who: 'nora' } });
  const barkpark = await lent((barkpark) => tool(barkpark, bare('one', 'A bare one'), bare('two', 'Another bare one')));
  const nora = await sit(barkpark, 'nora');
  const before = living(nora);
  tick(nora, /A bare one/);
  await rest(barkpark, nora);
  await asks(nora);
  nora.draw(48);
  assert.deepEqual(says(nora.was), before);
});

test('when Barkpark doesn’t answer the clock is a clock, and the next time the hand comes it is asked again', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  barkpark.past = () => { throw new No(500, 'internal', 'something went wrong'); };
  nora.comes();
  await until(nora, () => questions(barkpark) === 1, 'it has been asked');
  for (let i = 0; i < 5; i++) await new Promise((go) => setTimeout(go, 3));
  assert.ok(isOnlyAClock(nora));
  delete barkpark.past;
  await asks(nora);
  nora.comes();
  nora.draw(48);
  assert.equal(nora.chip(), 'As the day began');
  assert.equal(questions(barkpark), 2, 'and when it has answered, not again that day');
  nora.letGo();
  nora.settle();
  goesTo(barkpark, DAY + HOUR);
  set(nora, 'GB', 6500);
  await rest(barkpark, nora);
  nora.comes();
  assert.ok(nora.store.began, 'also when more has been saved since: what it answered still stands');
});

test('what was saved while the lid was closed is heard after the hand came: then Barkpark is asked again', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  goesTo(barkpark, MIDNIGHT - 2 * HOUR);
  const { events } = barkpark.store.apply([{ patch: { type: 'osMarket', id: 'IT', set: { stock: 1 } } }]);
  await asks(nora);
  barkpark.announce(events);
  await until(nora, () => nora.store.said.get('market IT').stock === 1, 'she has heard of it');
  nora.settle();
  const before = living(nora);
  goesTo(barkpark, DAY + HOUR);
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  assert.ok(isOnlyAClock(nora), 'Barkpark hasn’t answered yet');
  await until(nora, () => nora.store.began, 'it has been asked again');
  nora.draw(48);
  assert.deepEqual([nora.chip(), says(nora.was)], ['As the day began', before]);
});

test('a hand that stands on the clock over midnight doesn’t take hold of yesterday’s line', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  await asks(nora);
  dayGoes(nora);
  goesTo(barkpark, DAY + ONE);
  assert.ok(isOnlyAClock(nora), 'it is asked as the hand takes hold, and there is no answer yet');
  await until(nora, () => nora.store.began, 'the new day has begun');
  nora.draw(24);
  assert.equal(nora.chip(), 'Nothing has been done today');
});

test('a desk that stands open through the night begins the new day anew, and never shows yesterday’s line as today’s', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  await asks(nora);
  const { since } = nora.store;
  dayGoes(nora);
  goesTo(barkpark, DAY + ONE);
  nora.comes();
  assert.ok(isOnlyAClock(nora), 'Barkpark hasn’t answered yet');
  await until(nora, () => nora.store.began && nora.store.since !== since, 'the new day has begun');
  nora.draw(24);
  assert.equal(nora.chip(), 'Nothing has been done today');
});

test('an answer that has been on its way since yesterday says nothing about today', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  let answer;
  barkpark.past = () => new Promise((go) => (answer = () => go({ documents: [] })));
  nora.comes();
  await until(nora, () => answer, 'it has been asked');
  delete barkpark.past;
  dayGoes(nora);
  goesTo(barkpark, DAY + ONE);
  await asks(nora);
  const { began, since } = nora.store;
  answer();
  for (let i = 0; i < 5; i++) await new Promise((go) => setTimeout(go, 3));
  assert.deepEqual([nora.store.began === began, nora.store.since], [true, since]);
  nora.draw(24);
  assert.equal(nora.chip(), 'Nothing has been done today');
});
