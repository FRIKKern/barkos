import assert from 'node:assert/strict';
import { test } from 'node:test';
import { says, takesTheClock } from './help/hand.js';
import { again, comeIn, lend, move, set, until } from './help/lent.js';
import { DAY } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

/**
 * Looking back on a Barkpark: as far as the day goes, and only where it can be proved. The Barkpark is a stand-in.
 * There are 24 px from stop to stop. The first is how it stood after the last thing done, so one change has two.
 */

const ONE = 86_400_000; // ms in a day
const HOUR = ONE / 24;
const MIDNIGHT = new Date(DAY).setHours(0, 0, 0, 0);
const goesTo = (barkpark, time) => (barkpark.store.clock = () => time);
const tool = (barkpark, ...mutations) => barkpark.announce(barkpark.store.apply(mutations).events);
const questions = (barkpark) => barkpark.asked.filter(([, path]) => path.includes('/history/')).length;

/** Kelvin was put in two days ago, `yesterday` was yesterday, and now it is today. */
async function lent(yesterday = async () => {}) {
  const barkpark = await lend({ empty: true });
  goesTo(barkpark, DAY - 2 * ONE);
  await barkpark.fill();
  goesTo(barkpark, DAY - ONE);
  await yesterday(barkpark);
  goesTo(barkpark, DAY);
  return barkpark;
}

/** The windows that are looked at, open, and a hand for the clock. */
function atWork(b) {
  for (const file of ['markets', 'files']) b.desk.open(file);
  b.settle();
  return Object.assign(takesTheClock(b), { pen: new Pen(b) });
}
const sit = async (barkpark, id) => atWork(await comeIn(barkpark, id, { address: '#write' }));

/** Until everything is saved, and everybody has heard of it. */
async function rest(barkpark, ...desks) {
  const hasAll = ({ store }) => store.state === 'live' && [...store.said.values()].filter(({ type }) => type === 'change').length === barkpark.store.list('osChange').length;
  await until(desks[0], () => (desks.slice(1).forEach((b) => b.frame()), desks.every(hasAll)), 'everybody has heard all of it');
  desks.forEach((b) => b.settle());
}

/** The hand comes to the clock, and Barkpark says how the day began. */
async function asks(b) {
  b.comes();
  await until(b, () => b.store.began, 'Barkpark has told how the day began');
}
/** The windows as they are when they are opened, and what they say. */
function living(b) {
  b.desk.windows.list.forEach(({ work }) => work.reopen?.());
  return says((file) => b.win(file));
}
const isOnlyAClock = (b) => (b.draw(24), b.letGo(), !['.marks', '.when', '.then'].some((one) => b.has(one)));
/** The lid is closed for a day, and opened again. */
const dayGoes = (b) => ((b.window.slept += ONE), b.document.listeners.get('visibilitychange').forEach((tell) => tell()), b.settle());
const tick = (b, words) => b.click(b.all('.tk1').find((one) => words.test(one.textContent)));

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

test('what another tool did yesterday is no hindrance, and what it does today leaves only a clock', async () => {
  const outside = {
    'a number': [{ patch: { type: 'osMarket', id: 'IT', set: { stock: 1 } } }],
    'words on the page': [{ patch: { type: 'osPage', id: 'launch', set: { why: 'Somebody else’s words.' } } }],
    'a number, and back again': [1, 4000].map((stock) => ({ patch: { type: 'osMarket', id: 'IT', set: { stock } } })),
  };
  const set4000 = { patch: { type: 'osMarket', id: 'IT', set: { stock: 4000 } } };
  for (const [what, mutations] of Object.entries(outside)) {
    const barkpark = await lent((barkpark) => tool(barkpark, ...mutations, set4000));
    const nora = await sit(barkpark, 'nora');
    set(nora, 'GB', 7000);
    await rest(barkpark, nora);
    await asks(nora);
    nora.draw(48);
    assert.equal(nora.chip(), 'As the day began', `yesterday: ${what}`);
    nora.letGo();
    nora.settle();
    goesTo(barkpark, DAY + HOUR); // after she asked
    await tool(barkpark, ...mutations);
    const revs = () => mutations.every(({ patch: { type, id } }) => [...nora.store.said.values()].some(({ rev }) => rev === barkpark.store.read(type, id)._rev));
    await until(nora, revs, 'she has heard of it');
    nora.settle();
    nora.comes();
    assert.ok(nora.store.began, 'and what is saved after she asked is no reason to ask again');
    assert.ok(isOnlyAClock(nora), `today: ${what}`);
  }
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

test('a file and its page have one name, and Barkpark tells only of one: then the clock is a clock', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  nora.store.commit({ label: 'Share', edits: [{ type: 'file', id: 'launch', rev: nora.desk.content.one('file', 'launch').rev, set: { people: ['nora', 'aiko', 'mateo'] } }] });
  await rest(barkpark, nora);
  await asks(nora);
  assert.ok(isOnlyAClock(nora));
  assert.equal(nora.one('.clock').getAttribute('tabindex'), null);
  dayGoes(nora);
  assert.equal(nora.one('.clock').getAttribute('tabindex'), '0', 'and the next day the keys can come to it again');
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

test('what is deleted with another tool after the hand came leaves only a clock, and Barkpark isn’t asked again', async () => {
  const barkpark = await lent((barkpark) => tool(barkpark, { create: { _type: 'osTask', _id: 'one', title: 'A bare one', who: 'nora' } }));
  const nora = await sit(barkpark, 'nora');
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  await asks(nora);
  const asked = questions(barkpark);
  goesTo(barkpark, DAY + HOUR);
  await tool(barkpark, { delete: { type: 'osTask', id: 'one' } });
  await until(nora, () => !nora.store.said.has('task one'), 'she has heard of it');
  nora.settle();
  nora.comes();
  assert.ok(nora.store.began);
  assert.ok(isOnlyAClock(nora));
  assert.equal(questions(barkpark), asked);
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
