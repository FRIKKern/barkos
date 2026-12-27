import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { Refusal } from '../src/store/contract.js';
import { dice, sameNames } from './help/dice.js';
import { World } from './help/writers.js';

/**
 * What a person does in one stroke is saved in one go, or not at all. A line joined to the one above is two paragraphs: one gets
 * the words, and the other goes. Whatever is refused on the way, nobody's words are saved as gone before they are saved where
 * they went. So it is looked for after every single save, and not only in the end.
 */

mock.timers.enable({ apis: ['setTimeout'] });
const { timers } = mock;

const FIRST = 'The first line.';
const HIS = 'Call Ingrid, 22 33 44.';
const JOINED = `${FIRST}${HIS}`;
/** His line, standing by itself, as it is said in a save. */
const APART = `"${HIS}","gone":false`;

const para = (writer, words) => writer.paper.shown().find(({ text }) => text.includes(words));
const times = (writer, words) => writer.texts().join('\n').split(words).length - 1;
const add = (writer, words) => writer.does(false, () => (writer.paper.insert(writer.paper.shown().at(-1), [words], 'p'), writer.paper.changed()));
const type = (writer, words, letters, offset) => {
  const one = para(writer, words);
  const at = offset ?? one.text.length;
  writer.does(true, () => writer.paper.write(one, one.text.slice(0, at) + letters + one.text.slice(at)), { para: one, offset: at + letters.length });
};
/** Backspace at the beginning of a line. */
const join = (writer, line = para(writer, 'Ingrid')) => {
  const shown = writer.paper.shown();
  const above = shown[shown.indexOf(line) - 1];
  writer.does(false, () => writer.paper.replace({ para: above, offset: above.text.length }, { para: line, offset: 0 }, ['']));
};
/** Enter. */
const split = (writer, one, offset) => writer.does(false, () => writer.paper.replace({ para: one, offset }, { para: one, offset }, ['', '']));
/** Says no to every save that has these words in it, or only to the first of them. */
const refuses = (words, most = Infinity) => (edits) => edits.includes(words) && most-- > 0;

/** A line of hers and one of his under it, saved, and on every screen. `words` are looked for from then on. */
async function start({ hasTabs = false, words = 'Ingrid' } = {}) {
  const world = new World();
  if (hasTabs) world.twoTabs();
  const { nora, noras, mateo, place } = world;
  const run = (ms) => world.run(ms, timers);
  await run(100);
  for (const [writer, line] of [[nora, FIRST], [mateo, HIS]]) (add(writer, line), await run(1500));
  for (const writer of world.writers) assert.deepEqual(writer.texts().slice(-2), [FIRST, HIS]);
  const all = { world, nora, noras, mateo, run, no: (_) => false, hers: 0, refused: 0, nowhere: 0 };
  const save = place.save.bind(place);
  place.save = (sent) => {
    all.hers += Number(sent.by === 'nora');
    if (all.no(JSON.stringify(sent.edits))) {
      all.refused += 1;
      throw new Refusal('invalid', 'It is too much.');
    }
    save(sent);
    all.nowhere += Number(!world.saved().join('\n').includes(words));
  };
  return all;
}

/** It has come to rest: everybody has the same, and these words are in it once. */
async function ends(all, ms, words = 'Ingrid') {
  await all.run(ms);
  const { writers } = all.world;
  for (const writer of writers) {
    assert.equal(writer.paper.status, 'saved', writer.name);
    assert.deepEqual(writer.texts(), writers[0].texts());
    assert.equal(times(writer, words), 1, writer.texts().join('\n'));
  }
  assert.equal(all.nowhere, 0, 'they were always somewhere');
}

for (const [where, his, at] of [['at the beginning', 'Look: ', 0], ['at the very same place', ' And more.', undefined]])
  test(`she joins his line to one he is writing in just then, ${where}, and her net goes before she has heard of it: it stands for him until hers is saved`, async () => {
    const all = await start();
    const { nora, mateo, run } = all;
    nora.line.held = [];
    type(mateo, FIRST, his, at);
    await run(1000);
    join(nora);
    await run(1500);
    assert.ok(all.hers > 2, 'hers has been refused, and more than once: he was first');
    nora.cut();
    await run(1000);
    assert.equal(times(mateo, HIS), 1, 'she is gone, and he has all he wrote');
    all.no = refuses(JOINED, 2); // and as if that weren't enough
    nora.mend();
    await ends(all, 16_000);
    for (const writer of [nora, mateo]) for (const words of [JOINED, his.trim()]) assert.equal(times(writer, words), 1, words);
  });

test('news comes of what stood in the way of a line that was joined: all of it goes at once, however often it has been refused', async () => {
  const all = await start();
  const { nora, mateo, run } = all;
  nora.line.held = [];
  type(mateo, FIRST, 'Look: ', 0);
  await run(1000);
  join(nora);
  await run(4500);
  const { hers } = all;
  await run(1000);
  assert.equal(all.hers, hers, 'by now it is asked about more seldom');
  nora.line.hears();
  await run(200);
  assert.ok(para(mateo, `Look: ${JOINED}`), 'he has it');
  await ends(all, 1000);
});

for (const [name, when] of Object.entries({ '': null, ', and she loads the page again in the same moment': 0, ', and she loads the page again': 8000 }))
  test(`she joins his line to one that can never be saved${name}: it stands for him, she is told, and nothing else is held back`, async () => {
    const all = await start();
    const { nora, mateo, run } = all;
    all.no = refuses('NEVER');
    type(nora, FIRST, ' NEVER.');
    await run(3000);
    join(nora);
    if (when !== null) (await run(when), nora.reload());
    await run(8000);
    for (const writer of [nora, mateo]) assert.equal(times(writer, HIS), 1, writer.name);
    assert.deepEqual([nora.paper.status, nora.paper.trouble], ['refused', 'It is too much.']);
    type(nora, 'content says what', ' Elsewhere.');
    await run(1000);
    assert.equal(times(mateo, ' Elsewhere.'), 1, 'what she writes elsewhere gets out');
    const { refused } = all;
    await run(60_000);
    assert.ok(all.refused > refused && all.refused - refused <= 8, `asked about ${all.refused - refused} times in a minute`);
    const one = para(nora, 'NEVER');
    nora.does(true, () => nora.paper.write(one, one.text.replace(' NEVER.', '')));
    await ends(all, 6000);
    assert.equal(times(mateo, JOINED), 1);
  });

test('she joins his line to one that has just been refused: it isn’t asked about again in the same moment', async () => {
  const all = await start();
  const { nora, run } = all;
  all.no = refuses('NEVER');
  type(nora, FIRST, ' NEVER.');
  for (let i = 0; i < 400 && all.refused < 3; i++) await run(50);
  join(nora);
  await run(2000);
  assert.equal(all.refused, 3);
});

test('she joins his line to one that is just being saved, and is then refused: it stands for him all the same', async () => {
  const all = await start();
  const { nora, run } = all;
  nora.line.slow = 500;
  type(nora, FIRST, ' Hers.');
  await run(600);
  assert.ok(nora.paper.sent.length, 'it is on its way');
  join(nora);
  all.no = refuses(' Hers.Call', 2);
  await ends(all, 18_000);
});

test('she joins his line, takes it back while it is being saved, and is then refused: his words don’t leave the one before they stand in the other', async () => {
  const all = await start();
  const { nora, mateo, run } = all;
  nora.line.slow = 500;
  join(nora);
  await run(600);
  assert.ok(nora.paper.sent.length, 'it is on its way');
  nora.history.undo();
  all.no = refuses(APART, 2);
  await run(1500);
  assert.equal(times(mateo, JOINED), 1, 'what she took back is what he has');
  await ends(all, 18_000);
  assert.deepEqual(mateo.texts().slice(-2), [FIRST, HIS]);
});

test('she joins his line to hers and presses Enter right after, without a net: his words have gone through a line that says the same as before', async () => {
  const all = await start();
  const { nora, mateo } = all;
  nora.cut();
  join(nora);
  split(nora, para(nora, JOINED), FIRST.length);
  all.no = refuses(APART, 2);
  nora.mend();
  await ends(all, 18_000);
  assert.deepEqual(mateo.texts().slice(-2), [FIRST, HIS]);
});

test('without a net she cuts from the middle of her line to the end of his, and pastes it back: his words are not gone before they are back', async () => {
  const all = await start();
  const { nora, mateo } = all;
  nora.cut();
  const [above, line] = [para(nora, FIRST), para(nora, HIS)];
  const at = { para: above, offset: 'The first'.length };
  nora.does(false, () => nora.paper.replace(at, { para: line, offset: HIS.length }, ['']));
  nora.does(false, () => nora.paper.replace(at, at, [' line.', HIS]));
  all.no = refuses(APART, 2);
  nora.mend();
  await ends(all, 18_000);
  assert.deepEqual(mateo.texts().slice(-2), [FIRST, HIS]);
});

test('she pastes more lines than one save can take, and takes nothing away: they get through in parts', async () => {
  const all = await start();
  const { nora, mateo } = all;
  const lines = Array.from({ length: 40 }, (_, i) => `Line ${i} is one of many.`);
  const end = { para: para(nora, FIRST), offset: FIRST.length };
  all.no = (edits) => edits.length > 2000;
  nora.does(false, () => nora.paper.replace(end, end, [' And these:', ...lines]));
  await ends(all, 3000);
  assert.ok(all.refused, 'all at once is too much');
  assert.deepEqual(mateo.texts().slice(-42), [`${FIRST} And these:`, ...lines, HIS]);
});

for (const isJoinedFirst of [true, false])
  test(`without a net she joins his line in one tab, and writes in the one above it in the other. Both go${isJoinedFirst ? '' : ', the other way round'}: it is still one stroke`, async () => {
    const all = await start({ hasTabs: true });
    const { nora, noras, mateo, run } = all;
    for (const tab of [nora, noras]) tab.cut();
    const strokes = [() => join(nora), () => type(noras, FIRST, 'Look: ', 0)];
    for (const stroke of isJoinedFirst ? strokes : strokes.reverse()) stroke(); // the draft that was begun first is taken in first
    await run(300);
    for (const tab of [nora, noras]) tab.goes();
    all.no = refuses(JOINED, 2);
    for (const tab of [nora, noras]) (tab.load(), tab.mend());
    await ends(all, 18_000);
    assert.equal(times(mateo, `Look: ${JOINED}`), 1);
  });

test('another tab is still saving the line she joins his to: his goes with the next one, and not before it', async () => {
  const all = await start({ hasTabs: true });
  const { nora, noras, mateo, run } = all;
  nora.line.slow = 4000;
  type(nora, FIRST, ' First tab.');
  await run(600);
  noras.slow = 1500;
  noras.reload(); // now it knows what the first tab has on its way
  join(noras);
  await ends(all, 12_000);
  assert.equal(times(mateo, `${FIRST} First tab.${HIS}`), 1);
});

test('two fields of the page were changed in one stroke, and one of them is a version behind: they wait for each other, and not for ever', async () => {
  const words = 'Where we stand';
  const all = await start({ words });
  const { nora, mateo, run } = all;
  const before = nora.texts();
  const [lead, headline] = ['lead', 'headline'].map((id) => nora.paper.paras.get(id));
  nora.does(false, () => nora.paper.replace({ para: lead, offset: lead.text.length }, { para: headline, offset: 0 }, ['']));
  await run(1500);
  nora.history.undo();
  nora.paper.composing = 'lead'; // ´, and not yet the e. What he does to the page doesn't reach the lead before it is there
  type(mateo, 'Kelvin Two launch', ', soon');
  await run(1000);
  const { hers } = all;
  nora.paper.save(true); // she looks at another tab
  await run(1000);
  assert.equal(all.hers, hers, 'neither goes alone');
  nora.paper.composing = null;
  nora.paper.see();
  nora.paper.changed();
  await ends(all, 1500, words);
  assert.deepEqual(mateo.texts().slice(1), before.slice(1));
});

test('he keeps his headline over hers just as she presses ⌘Z, and she presses it once more a moment later: what he chose stands whole', async () => {
  const { world, nora, mateo, run } = await start();
  const headline = (writer) => writer.paper.paras.get('headline').text;
  mateo.cut();
  type(nora, 'Where we stand', ' We should wait.');
  await run(1100); // the pause makes it two steps
  type(nora, 'Where we stand', ' Really.');
  type(mateo, 'Where we stand', ' We should wait until March.');
  await run(1000);
  mateo.mend();
  await run(1500);
  assert.equal(mateo.asked.length, 1, 'he is asked');
  mateo.line.slow = 300;
  mateo.chooses('mine');
  await run(100);
  nora.history.undo(); // saved while his is on its way, so his is refused
  for (let i = 0; i < 60 && !headline(nora).includes('March'); i++) await run(50);
  nora.history.undo();
  await run(4000);
  for (const writer of world.writers) assert.ok(headline(writer).includes(' We should wait until March.'), headline(writer));
});

test('she keeps her line over his, and hers can never be saved: his stands for him until it can', async () => {
  const all = await start();
  const { nora, mateo, run } = all;
  all.no = refuses('NEVER');
  const at = 'Call Ingrid'.length;
  type(nora, 'Ingrid', ' NEVER', at);
  type(mateo, 'Ingrid', ' today', at);
  await run(1500);
  assert.equal(nora.asked.length, 1, 'she is asked');
  nora.chooses('mine');
  await run(8000);
  assert.deepEqual([times(nora, 'Ingrid today'), times(mateo, 'Ingrid today')], [0, 1]);
  const one = para(nora, 'NEVER');
  nora.does(true, () => nora.paper.write(one, one.text.replace('NEVER', 'at once')));
  await ends(all, 6000);
  assert.equal(times(mateo, 'Call Ingrid at once, 22 33 44.'), 1);
});

test('what has been saved, or taken back, is on its own again: that one of the two can’t be saved holds nothing back in the other', async () => {
  const all = await start();
  const { nora, mateo, run } = all;
  all.no = refuses('NEVER');
  split(nora, para(nora, FIRST), 'The first'.length);
  await run(1500);
  type(nora, 'The first', ' NEVER');
  type(nora, ' line.', ' Split off, and saved.');
  await run(1500);
  assert.equal(times(mateo, ' Split off, and saved.'), 1);
  join(nora, para(nora, 'Split off'));
  nora.history.undo(); // it was a mistake
  type(nora, 'Split off', ' Joined by mistake.');
  await run(6000);
  assert.equal(times(mateo, ' Joined by mistake.'), 1);
});

test('he joins the line she has split, and there is nothing of it left to take back: her ⌘Z takes what she wrote before it, and only that', async () => {
  const all = await start();
  const { nora, mateo, run } = all;
  type(nora, FIRST, ' Hers.');
  await run(1500);
  split(nora, para(nora, HIS), 'Call Ingrid,'.length);
  await run(1500);
  join(mateo, para(mateo, ' 22 33 44.'));
  await run(1500);
  nora.history.undo();
  await ends(all, 1500);
  assert.deepEqual(mateo.texts().slice(-2), [FIRST, HIS]);
});

/**
 * Both write, join lines and split them, and now and then take back what they moved last. So once a letter is saved, it is saved
 * somewhere after every save that follows, whatever happens to the nets, the answers and the windows. But if the other one has
 * undone what they moved, ⌘Z goes on to what they did before it. That can be a letter, and then it is meant to go.
 */
async function season(seed) {
  const roll = dice(seed);
  sameNames(seed);
  const world = new World();
  const run = (ms) => world.run(ms, timers);
  const did = { letters: 0, moves: 0, noes: 0 };
  const [steps, back] = [new Map(), new Set()]; // in which step each letter was written, and those that were taken back
  const { place, writers } = world;
  let [known, lost] = [new Set(), []];
  const save = place.save.bind(place);
  place.save = (sent) => {
    if (sent.by === 'nora' && !place.changes.has(sent.id) && !roll(3)) {
      did.noes += 1;
      throw new Refusal('invalid', 'Not now.');
    }
    save(sent);
    const now = new Set(world.saved().join('').match(/[\u4e00-\u9fff]/g));
    for (const letter of known) if (!now.has(letter) && !back.has(letter)) lost.push(`${letter}, when ${sent.by} saved ${JSON.stringify(sent.edits)}`);
    known = now;
  };
  for (let i = 0; i < 40; i++) {
    const writer = writers[roll(2)];
    if (!writer.paper) writer.mend();
    const { paper, history } = writer;
    const own = paper.shown().filter(({ type: is }) => is === 'passage');
    const [one, what] = [own[roll(own.length)], roll(8)];
    if (what < 4) {
      const at = roll(one.text.length + 1);
      const letter = String.fromCodePoint(0x4e00 + did.letters++);
      writer.does(true, () => paper.write(one, one.text.slice(0, at) + letter + one.text.slice(at)), { para: one, offset: at + 1 });
      steps.set(letter, history.done.at(-1));
    } else if (what < 6 && one !== own[0]) (join(writer, one), (did.moves += 1));
    else if (what === 6) (split(writer, one, roll(one.text.length + 1)), (did.moves += 1));
    else if (history.done.at(-1)?.gones.size) {
      (history.undo(), (did.moves += 1));
      for (const [letter, step] of steps) if (history.undone.includes(step)) back.add(letter);
    }
    if (roll(3)) await run(50 * (1 + roll(12)));
    const [other, luck] = [writers[roll(2)], roll(16)];
    if (luck === 0) other.cut();
    if (luck > 11) other.mend();
    if (luck === 1) other.reload();
    if (luck === 2) other.line.losing = 1;
    if (luck === 3) other.line.slow = 300 * roll(3);
  }
  place.save = save;
  for (const writer of writers) (Object.assign(writer.line, { losing: 0, slow: 0 }), writer.mend());
  const isAtRest = () => writers.every(({ paper, store }) => paper?.isSaved && store.state === 'live');
  for (let i = 0; i < 70 && (i < 3 || !isAtRest()); i++) await run(1000); // a minute is the most it can have been told to wait
  assert.ok(isAtRest(), `${seed}: it never comes to rest`);
  assert.deepEqual(lost, [], `${seed}: saved, and then nowhere`);
  assert.deepEqual(writers[0].texts(), writers[1].texts(), `${seed}: the screens differ`);
  for (const letter of steps.keys()) assert.ok(back.has(letter) || times(writers[0], letter), `${seed}: ${letter} is gone`);
  return did;
}

test('lines are joined and split by both, and every third save of hers is refused: 40 seasons, and no letter that has been saved is nowhere before it is taken back', async () => {
  const sum = { letters: 0, moves: 0, noes: 0 };
  for (let seed = 1; seed <= 40; seed++) for (const [what, count] of Object.entries(await season(seed))) sum[what] += count;
  assert.ok(sum.moves > 400 && sum.noes > 100, `too little has happened: ${JSON.stringify(sum)}`);
});
