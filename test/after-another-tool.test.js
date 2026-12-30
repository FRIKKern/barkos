import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pastOf } from '../src/then/past.js';
import { asks, asksAgain, atWork, dayGoes, goesTo, hears, HOUR, isOnlyAClock, lent, living, MIDNIGHT, ONE, questions, rest, sit, stockOf, tick, tool } from './help/days.js';
import { says } from './help/hand.js';
import { again, set, until } from './help/lent.js';
import { DAY } from './stand-in/browser.js';
import { No } from './store/fake-documents.js';

/** Looking back on a Barkpark where other tools have written without a word in the list. The Barkpark is a stand-in. */

test('what another tool did yesterday is no hindrance, and after what it does today the line begins there', async () => {
  const outside = {
    'a number': ['market IT', stockOf('IT', 1)],
    'words on the page': ['page launch', { patch: { type: 'osPage', id: 'launch', set: { why: 'Somebody else’s words.' } } }],
    'a number, and back again': ['market IT', stockOf('IT', 1), stockOf('IT', 4000)],
    'something new': ['task new', { create: { _type: 'osTask', _id: 'new', title: 'A new one', who: 'nora' } }],
  };
  for (const [what, [key, ...mutations]] of Object.entries(outside)) {
    const barkpark = await lent((barkpark) => tool(barkpark, stockOf('IT', 1), stockOf('IT', 4000)));
    let nora = await sit(barkpark, 'nora');
    set(nora, 'GB', 7000);
    await rest(barkpark, nora);
    await asks(nora);
    nora.draw(48);
    assert.equal(nora.chip(), 'As the day began', what);
    nora.letGo();
    nora.settle();

    goesTo(barkpark, DAY + HOUR);
    await tool(barkpark, ...mutations);
    await hears(barkpark, nora, key);
    const asked = questions(barkpark);
    assert.ok(isOnlyAClock(nora), `${what}: it isn’t known yet how it stood`);
    await until(nora, () => Date.parse(nora.store.since) > DAY + HOUR, 'it is asked as the hand takes hold');
    assert.equal(questions(barkpark), asked, `${what}: nothing is saved since, so there is nothing to ask, and nobody asks how the day began once more`);
    nora.draw(24);
    assert.equal(nora.chip(), 'Nothing has been done since 15:20', what);
    nora.letGo();
    nora.settle();
    nora = atWork(await again(barkpark, nora)); // a page that is open keeps the sentences it was opened with
    const after = living(nora);

    goesTo(barkpark, DAY + 2 * HOUR);
    set(nora, 'GB', 6500);
    await rest(barkpark, nora);
    const now = living(nora);
    for (const come of [() => nora, async () => atWork(await again(barkpark, nora))]) {
      const b = await come();
      living(b);
      await asks(b);
      b.draw(24);
      assert.deepEqual([b.chip(), says(b.was)], [`You · Change stock in United Kingdom · 16:20`, now], what);
      b.pull(48);
      assert.deepEqual([b.chip(), says(b.was)], ['As it was at 15:20', after], what);
      b.pull(200);
      assert.equal(b.chip(), 'As it was at 15:20', `${what}: and no further`);
      b.letGo();
      b.settle();
    }
  }
});

test('other tools write several times, and we between them: the line begins after the last of them, also when it was short already', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  for (const [hour, id] of ['IT', 'DE', 'IT'].entries()) {
    goesTo(barkpark, DAY + 2 * hour * HOUR);
    set(nora, 'GB', 7000 + hour);
    await rest(barkpark, nora);
    goesTo(barkpark, DAY + (2 * hour + 1) * HOUR);
    await tool(barkpark, stockOf(id, 10 + hour));
    await hears(barkpark, nora, `market ${id}`);
  }
  const after = living(nora);
  goesTo(barkpark, DAY + 6 * HOUR);
  set(nora, 'GB', 7500);
  await rest(barkpark, nora);
  await asks(nora);
  nora.draw(48);
  assert.deepEqual([nora.chip(), says(nora.was)], ['As it was at 19:20', after]);
  goesTo(barkpark, DAY + 7 * HOUR);
  await tool(barkpark, stockOf('DE', 99));
  await hears(barkpark, nora, 'market DE');
  await asksAgain(nora);
  nora.pull(47);
  assert.deepEqual([nora.chip(), says(nora.was)], ['As it was at 19:20', after], 'whoever is looking already sees the same line until they let go');
  nora.letGo();
  nora.settle();
  nora.draw(24);
  assert.equal(nora.chip(), 'Nothing has been done since 21:20');
  nora.letGo();
  dayGoes(nora);
  goesTo(barkpark, DAY + ONE);
  await asksAgain(nora);
  nora.draw(24);
  assert.equal(nora.chip(), 'Nothing has been done today', 'and the next day begins as the day did');
});

test('we change what another tool has just changed: nobody knows when it did, so the line begins after us', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  goesTo(barkpark, DAY + HOUR);
  await tool(barkpark, stockOf('GB', 5000));
  await hears(barkpark, nora, 'market GB');
  goesTo(barkpark, DAY + 2 * HOUR);
  set(nora, 'GB', 7000);
  await rest(barkpark, nora);
  const after = living(nora);
  goesTo(barkpark, DAY + 3 * HOUR);
  set(nora, 'GB', 6500);
  await rest(barkpark, nora);
  await asks(nora);
  nora.draw(48);
  assert.deepEqual([nora.chip(), says(nora.was)], ['As it was at 16:20', after]);
});

test('what we changed today and another tool then deleted leaves only a clock: nobody says when it went', async () => {
  const barkpark = await lent((barkpark) => tool(barkpark, { create: { _type: 'osTask', _id: 'one', title: 'A bare one', who: 'nora' } }));
  const nora = await sit(barkpark, 'nora');
  tick(nora, /A bare one/);
  await rest(barkpark, nora);
  goesTo(barkpark, DAY + HOUR);
  await tool(barkpark, { delete: { type: 'osTask', id: 'one' } });
  await until(nora, () => !nora.store.said.has('task one'), 'she has heard of it');
  await asks(nora);
  assert.ok(isOnlyAClock(nora));
  goesTo(barkpark, DAY + 2 * HOUR);
  await tool(barkpark, stockOf('IT', 1));
  await hears(barkpark, nora, 'market IT');
  nora.comes();
  assert.ok(nora.store.began, 'and what is written later with other tools doesn’t make anybody forget it');
  assert.ok(isOnlyAClock(nora));
});

test('what is only half heard, and hasn’t been saved today, is no reason to begin before the day did', async () => {
  const barkpark = await lent((barkpark) => tool(barkpark, stockOf('IT', 1)));
  const nora = await sit(barkpark, 'nora');
  await nora.store.begin(new Date(MIDNIGHT), new Date(DAY), () => ({ at: '', keys: ['market IT'] }));
  assert.deepEqual([nora.store.since, questions(barkpark)], [new Date(MIDNIGHT).toISOString(), 0]);
});

test('a file and its page have one name, and Barkpark tells only of one: then the line begins where it can tell of both', async () => {
  const barkpark = await lent();
  const nora = await sit(barkpark, 'nora');
  const rename = (title) => nora.store.commit({ label: `Call it ${title}`, edits: [{ type: 'file', id: 'launch', rev: nora.desk.content.one('file', 'launch').rev, set: { title } }] });
  const writes = async (why) => {
    nora.store.commit({ label: 'Write', edits: [{ type: 'page', id: 'launch', rev: nora.desk.content.one('page', 'launch').rev, set: { why } }] });
    await rest(barkpark, nora);
    nora.settle();
  };
  const stood = (docs = nora.store.said) => ['file', 'page'].map((type) => docs.get(`${type} launch`)).map(({ title, why }) => [title, why]);
  await writes('First.');
  goesTo(barkpark, DAY + HOUR);
  rename('Two'); // from now on Barkpark tells of the file, and of the page only when it has been saved again
  await rest(barkpark, nora);
  const held = [];
  for (const [i, why] of ['Second.', 'Third.', 'Fourth.'].entries()) {
    goesTo(barkpark, DAY + (2 + i) * HOUR);
    await writes(why);
    held.push(stood());
  }
  await asks(nora);
  const { began, said, since, mend } = nora.store;
  const past = pastOf(began, said, { since, mend });
  assert.deepEqual([past.changes.length, ...[0, 1, 2].map((n) => stood(past.at(n)))], [2, ...held], 'both stand as they did');
  nora.draw(200);
  assert.equal(nora.chip(), 'As it was at 16:20');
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
  assert.equal(nora.one('.clock').getAttribute('tabindex'), null);
  dayGoes(nora);
  assert.equal(nora.one('.clock').getAttribute('tabindex'), '0', 'and the next day the keys can come to it again');
});

test('Barkpark doesn’t answer after another tool, and then something is deleted: what it told before isn’t forgotten', async () => {
  for (const cameBefore of [true, false]) {
    const barkpark = await lent((barkpark) => tool(barkpark, { create: { _type: 'osTask', _id: 'one', title: 'A bare one', who: 'nora' } }));
    const nora = await sit(barkpark, 'nora');
    set(nora, 'GB', 7000);
    await rest(barkpark, nora);
    if (cameBefore) await asks(nora);
    goesTo(barkpark, DAY + HOUR);
    await tool(barkpark, stockOf('IT', 1));
    await hears(barkpark, nora, 'market IT');
    goesTo(barkpark, DAY + 2 * HOUR);
    set(nora, 'GB', 6500); // or there is nothing to ask about
    await rest(barkpark, nora);

    const { past } = barkpark;
    let answers = cameBefore ? 0 : 1; // from midnight, and not from after the tool
    const asked = questions(barkpark) + answers + 1;
    barkpark.past = (...about) => {
      if (answers-- > 0) return past.apply(barkpark, about);
      throw new No(500, 'internal', 'something went wrong');
    };
    nora.comes();
    await until(nora, () => questions(barkpark) === asked, 'it has been asked');
    for (let i = 0; i < 5; i++) await new Promise((go) => setTimeout(go, 3));
    assert.equal(nora.store.began, null);
    delete barkpark.past;

    goesTo(barkpark, DAY + 3 * HOUR);
    await tool(barkpark, { delete: { type: 'osTask', id: 'one' } });
    await until(nora, () => !nora.store.said.has('task one'), 'she has heard of it');
    nora.settle();
    nora.comes();
    for (let i = 0; i < 5; i++) await new Promise((go) => setTimeout(go, 3));
    assert.ok(isOnlyAClock(nora), 'she would see a day where it never stood');
    assert.equal(questions(barkpark), asked, 'and Barkpark isn’t asked: it can’t say when it went');
  }
});
