import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { FIXED } from '../src/apps/document/writing/places.js';
import { dice, sameNames } from './help/dice.js';
import { World } from './help/writers.js';

/** Two people write on one page. What each of them has written is there afterwards, for both, also when everything goes wrong on the way. */

mock.timers.enable({ apis: ['setTimeout'] });
const { timers } = mock;

/** Until the net is there, everything is saved, and both see the same. */
async function rest(world) {
  for (const writer of world.writers) {
    Object.assign(writer.line, { refusing: 0, losing: 0 });
    writer.mend();
  }
  for (let i = 0; i < 40; i++) {
    await world.run(1000, timers);
    if (world.writers.every(({ paper, store }) => paper.isSaved && store.state === 'live') && i > 2) return;
  }
  const left = world.writers.map(({ name, paper, store }) => `${name}: ${paper.status}, ${store.state}, ${paper.trouble}`);
  assert.fail(`it never comes to rest: ${left.join('; ')}`);
}
const para = (writer, words) => writer.paper.shown().find(({ text }) => text.includes(words));
const type = (writer, words, letters, offset) => writer.does(true, () => {
  const one = para(writer, words);
  const at = offset ?? one.text.length;
  writer.paper.write(one, one.text.slice(0, at) + letters + one.text.slice(at));
});

test('what one writes, the other has within a second, and both after a reload', async () => {
  const world = new World();
  const { nora, mateo } = world;
  type(nora, 'content says what', ' Nora was here.');
  await world.run(1000, timers);
  assert.ok(para(mateo, 'Nora was here.'));
  mateo.reload();
  nora.reload();
  await world.run(100, timers);
  for (const writer of world.writers) assert.ok(para(writer, 'The content says what here. Nora was here.'), writer.name);
});

test('both write in one paragraph at the same time, in each their end, and nobody has to choose', async () => {
  const world = new World();
  const { nora, mateo } = world;
  for (let i = 0; i < 20; i++) {
    type(nora, 'content says stand', 'n', 0);
    type(mateo, 'content says stand', 'm');
    await world.run(100, timers);
  }
  await rest(world);
  assert.deepEqual(nora.texts(), mateo.texts());
  assert.match(nora.texts().join('\n'), /^n{20}The content says stand here\.m{20}$/m);
  assert.equal(nora.parted + mateo.parted, 0);
});

test('both change the same words: both versions stand, mine where I write, and are saved at once', async () => {
  const world = new World();
  const { nora, mateo } = world;
  for (const [writer, words] of [[nora, ' and hers'], [mateo, ' and his']]) type(writer, 'content says why', words);
  await rest(world);
  assert.equal(nora.parted + mateo.parted, 1);
  for (const writer of world.writers) for (const words of ['and hers', 'and his']) assert.equal(writer.texts().filter((text) => text.includes(words)).length, 1, `${writer.name}, ${words}`);
  assert.deepEqual(nora.texts(), mateo.texts());
});

test('a new line, a line joined to the one before, and one that is taken away', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const at = (writer, words, offset) => ({ para: para(writer, words), offset });
  const before = nora.texts().length;
  nora.does(false, () => nora.paper.replace(at(nora, 'content says what', 11), at(nora, 'content says what', 11), ['', '']));
  await rest(world);
  assert.equal(mateo.texts().length, before + 1);
  assert.ok(para(mateo, 'The content') && mateo.texts().includes(' says what here.'));
  mateo.does(false, () => mateo.paper.replace(at(mateo, 'content says why', 0), at(mateo, 'content says why', mateo.texts().at(-1).length), ['']));
  mateo.does(false, () => mateo.paper.replace({ para: mateo.paper.shown().at(-2), offset: 0 }, { para: mateo.paper.shown().at(-1), offset: 0 }, ['']));
  await rest(world);
  assert.equal(nora.texts().includes('The content says why here.'), false);
  assert.deepEqual(nora.texts(), mateo.texts());
  world.decide();
  assert.equal(nora.texts().some((text) => /says why/.test(text)), false, 'what somebody has taken away doesn’t come back with the content');
});

test('⌘Z takes back what I wrote and never what the other wrote, and a sentence that is mine no more follows the content again', async () => {
  const world = new World();
  const { nora, mateo } = world;
  type(nora, 'content says what', ' N');
  await rest(world);
  type(mateo, 'content says what', 'M ', 0);
  await rest(world);
  nora.history.undo();
  await rest(world);
  assert.ok(para(mateo, 'M The content says what here.') && !mateo.texts().join().includes(' N'));
  nora.history.redo();
  assert.ok(para(nora, 'M The content says what here. N'));
  mateo.history.undo();
  nora.history.undo();
  await rest(world);
  world.decide();
  await rest(world);
  for (const writer of world.writers) assert.ok(para(writer, 'says what, for the 1. time'), writer.name);
});

test('⌘Z always does something you can see: what you wrote in a line somebody has taken away is still there if it comes back', async () => {
  const world = new World();
  const { nora, mateo } = world;
  type(nora, 'content says stand', ' First.');
  await world.run(1500, timers);
  type(nora, 'content says why', ' Then this.');
  await rest(world);
  const line = para(mateo, 'Then this.');
  mateo.does(false, () => (mateo.paper.remove(line), mateo.paper.changed()));
  await rest(world);
  nora.history.undo();
  assert.equal(nora.texts().some((text) => text.includes('First.')), false, 'it takes back the last thing she can see');
  mateo.history.undo();
  await rest(world);
  for (const writer of world.writers) assert.ok(para(writer, 'content says why here. Then this.'), writer.name);
});

test('two lines joined, taken back and joined again: the words stand once', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const [what, why] = [para(nora, 'content says what'), para(nora, 'content says why')];
  nora.does(false, () => nora.paper.replace({ para: what, offset: what.text.length }, { para: why, offset: 0 }, ['']));
  for (const [act, there] of [['undo', 2], ['redo', 1], ['undo', 2]]) {
    nora.history[act]();
    await rest(world);
    assert.equal(mateo.texts().filter((text) => /content says wh/.test(text)).length, there, act);
    assert.equal(mateo.texts().join('').split('says why').length, 2, `${act}: once`);
  }
});

test('a sentence only the content has changed here gives way to what the other has written in it, and nobody is asked', async () => {
  const world = new World();
  const { nora, mateo } = world;
  type(mateo, 'content says why', ' M');
  await rest(world);
  mateo.history.undo();
  await rest(world);
  nora.cut();
  type(mateo, 'content says why', ' And Mateo wrote this.');
  await world.run(1500, timers);
  world.decide();
  nora.mend();
  await rest(world);
  assert.equal(nora.collisions + mateo.collisions, 0);
  assert.deepEqual(nora.texts(), mateo.texts());
  assert.ok(nora.texts().includes('The content says why here. And Mateo wrote this.'), 'it is his now, and left alone');
});

test('what somebody has written by hand is theirs, also when it says what the content once said', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const once = para(nora, 'content says what').text;
  type(nora, 'content says what', ' Hers.');
  await rest(world);
  world.decide();
  nora.reload(); // from here on her page knows only what the content says now
  await rest(world);
  nora.does(true, () => nora.paper.write(para(nora, 'Hers.'), once));
  await rest(world);
  world.decide();
  await rest(world);
  for (const writer of world.writers) assert.ok(writer.texts().includes(once), writer.name);
});

test('without a net it says so and keeps every letter, also through a reload', async () => {
  const world = new World();
  const { nora, mateo } = world;
  assert.equal(nora.paper.status, 'saved');
  nora.cut();
  type(nora, 'content says what', ' Without a net.');
  await world.run(2000, timers);
  assert.equal(nora.paper.status, 'kept');
  nora.reload();
  nora.mend();
  type(nora, 'content says stand', 'And more. ', 0);
  await rest(world);
  assert.equal(nora.paper.status, 'saved');
  assert.ok(para(mateo, 'Without a net.') && para(mateo, 'And more.'));
  assert.deepEqual(Object.keys(nora.storage).filter((name) => name.includes('draft')), [], 'and nothing is left lying in the browser');
});

test('what is taken back while it is on its way to be saved is still taken back after a reload', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const before = nora.texts();
  const one = para(nora, 'content says what');
  const at = { para: one, offset: 11 };
  nora.does(false, () => nora.paper.replace(at, at, ['', '']));
  nora.time.run(450);
  assert.ok(nora.paper.sent.length, 'the new line is on its way');
  nora.history.undo();
  nora.reload();
  await rest(world);
  for (const writer of world.writers) assert.deepEqual(writer.texts(), before, writer.name);
});

test('when somebody else’s words have taken over what I hadn’t saved, nothing is left lying in the browser', async () => {
  const world = new World();
  const { nora, mateo } = world;
  type(nora, 'content says what', ' N');
  await rest(world);
  nora.cut();
  nora.does(false, () => nora.paper.write(para(nora, 'content says what'), ''));
  type(mateo, 'content says what', ' and Mateo.');
  await world.run(1500, timers);
  assert.ok(Object.keys(nora.storage).some((name) => name.includes('draft')));
  await rest(world);
  assert.ok(para(nora, 'N and Mateo.'));
  assert.deepEqual(Object.keys(nora.storage).filter((name) => name.includes('draft')), []);
});

test('it says “saved” when everybody has what stands here, and not before', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const before = para(nora, 'content says what').text;
  type(nora, 'content says what', ' No, wait.');
  nora.time.run(450);
  assert.ok(nora.paper.sent.length, 'it is on its way');
  nora.does(false, () => nora.paper.write(para(nora, 'No, wait.'), before));
  assert.equal(nora.paper.status, 'saving', 'what stands here is as it was, and the others are about to see something else');
  await rest(world);
  assert.equal(nora.paper.status, 'saved');
  assert.ok(mateo.texts().includes(before));
});

test('a save that is refused loses nothing: it says why, and is tried again', async () => {
  const world = new World();
  const { nora, mateo } = world;
  nora.line.refusing = 1;
  type(nora, 'content says what', ' Refused once.');
  await world.run(800, timers);
  assert.equal(nora.paper.status, 'refused');
  assert.match(nora.paper.trouble, /not change it/);
  assert.ok(para(nora, 'Refused once.'));
  await rest(world);
  assert.ok(para(mateo, 'Refused once.'));
});

test('one takes a paragraph away while the other writes in it: what is written stands', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const one = para(nora, 'content says why');
  nora.does(false, () => (nora.paper.remove(one), nora.paper.changed()));
  type(mateo, 'content says why', ' But Mateo wrote here.');
  await rest(world);
  for (const writer of world.writers) assert.ok(para(writer, 'But Mateo wrote here.'), writer.name);
});

test('three hundred new lines at one spot stand in their order', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const { para: above } = { para: para(nora, 'content says why') };
  for (let i = 0; i < 300; i++) {
    const [line] = nora.does(false, () => nora.paper.insert(above, [`line ${i}`], 'p'));
    assert.ok(line.place > above.place);
    nora.paper.changed();
  }
  await rest(world);
  const lines = mateo.texts().filter((text) => text.startsWith('line'));
  assert.deepEqual(lines, Array.from({ length: 300 }, (_, i) => `line ${299 - i}`));
});

test('I take back what I wrote in a sentence of the content while it is on its way, and load the page again: it says what the content says now', async () => {
  const world = new World();
  const { nora, mateo } = world;
  const says = (writer) => writer.paper.paras.get('launch-why').text;
  nora.line.slow = 3000;
  const one = nora.paper.paras.get('launch-why');
  nora.does(true, () => nora.paper.write(one, `${one.text} Hers.`), { para: one, offset: one.text.length + 6 });
  await world.run(600, timers);
  assert.ok(nora.paper.sent.length, 'it is on its way');
  nora.history.undo();
  nora.goes();
  world.decide(); // the content has something new to say
  nora.load();
  await rest(world);
  for (const writer of [nora, mateo]) assert.equal(says(writer), world.says('why'), writer.name);
});

// ---------- by chance, until something breaks ----------

/** Letters that nobody else writes, and that are written once: each can be followed to the end. */
const ALPHABET = { nora: 0x4e00, mateo: 0xac00 };
const isFollowed = (letter) => letter >= '\u4e00';
const followed = (texts) => new Set([...[texts].flat().join('')].filter(isFollowed));
const copies = (text, letter) => text.split(letter).length - 1;

/** One of them does something, somewhere. */
function doSomething(writer, roll, letters, apart) {
  const { paper } = writer;
  // each in their own half of the page, or both everywhere
  const isHers = ({ place }) => place < FIXED.live;
  const shown = paper.shown().filter((one) => !apart || isHers(one) === (writer.name === 'nora'));
  // people stay where they are for a while, and now and then where the other one is
  writer.spot = roll(4) ? Math.min(writer.spot ?? 4, shown.length - 1) : roll(shown.length);
  const one = shown[writer.spot];
  const offset = roll(3) ? one.text.length : roll(one.text.length + 1);
  const at = { para: one, offset };
  const what = roll(20);
  if (what < 12) return writer.does(true, () => paper.write(one, one.text.slice(0, offset) + letters(1 + roll(3)) + (roll(4) ? '' : ' ') + one.text.slice(offset)));
  if (what < 14) return writer.does(false, () => paper.write(one, one.text.slice(0, offset) + one.text.slice(offset + roll(6))));
  if (what < 16) return writer.does(false, () => paper.replace(at, at, ['', '']));
  if (what < 17) return writer.does(false, () => paper.replace(at, at, [letters(2), letters(1), letters(2)]));
  if (what < 18 && writer.spot > 0) return writer.does(false, () => paper.replace({ para: shown[writer.spot - 1], offset: shown[writer.spot - 1].text.length }, { para: one, offset: 0 }, ['']));
  if (what < 19) return writer.history.undo();
  return writer.history.redo();
}

/** @returns {Promise<{ letters: number, collisions: number }>} */
async function season(seed, { trouble, apart }) {
  const roll = dice(seed);
  sameNames(seed);
  const world = new World();
  /** Everything written, less what somebody has taken away with their own hands. */
  const mustStand = new Set();
  /** Who has taken a letter away. It must stand again when nobody has: they can each bring back only what they took. @type {Map<string, Set<string>>} */
  const taken = new Map();
  const takers = (letter) => taken.get(letter) ?? taken.set(letter, new Set()).get(letter);
  const used = { nora: 0, mateo: 0 };
  for (let i = 0; i < 160; i++) {
    const here = world.writers.filter(({ paper }) => paper); // whoever loads the page without a net has no page to write on yet
    if (!here.length) world.nora.mend();
    const writer = here.length ? here[roll(here.length)] : world.nora;
    const was = writer.texts().join('');
    const before = followed(was);
    doSomething(writer, roll, (n) => Array.from({ length: n }, () => String.fromCodePoint(ALPHABET[writer.name] + (used[writer.name] += 1))).join(''), apart);
    const now = writer.texts().join('');
    const after = followed(now);
    for (const letter of after) if (!before.has(letter)) {
      takers(letter).delete(writer.name);
      if (!takers(letter).size) mustStand.add(letter);
    }
    // after a clash a letter may stand in two versions. If they each take one of them away, both are gone, and that is what they did
    for (const letter of before) if (copies(now, letter) < copies(was, letter)) (mustStand.delete(letter), takers(letter).add(writer.name));
    if (!roll(3)) await world.run(50 * (1 + roll(12)), timers);
    if (!trouble) continue;
    const other = world.writers[roll(2)];
    const what = roll(60);
    if (what === 0) other.cut();
    if (what === 1 || what === 2) other.mend();
    if (what === 3) other.reload();
    if (what === 4) other.line.refusing = 1 + roll(2);
    if (what === 5) other.line.losing = 1;
    if (what === 6) world.decide();
  }
  const collisions = () => world.nora.collisions + world.mateo.collisions;
  await rest(world);
  const [hers, his, saved] = [world.nora.texts(), world.mateo.texts(), followed(world.saved())];
  assert.deepEqual(hers, his, `${seed}: the two screens differ`);
  assert.deepEqual([...mustStand].filter((letter) => !saved.has(letter)), [], `${seed}: letters are lost`);
  assert.deepEqual([...mustStand].filter((letter) => !followed(hers).has(letter)), [], `${seed}: letters are saved, but can’t be seen`);
  if (!collisions()) for (const letter of mustStand) assert.equal(hers.join('').split(letter).length, 2, `${seed}: a letter is there twice`);
  assert.ok([...hers, ...his].every((text) => text.isWellFormed()));
  for (const writer of world.writers) assert.deepEqual(Object.keys(writer.storage).filter((name) => name.includes('draft')), [], `${seed}: a draft is left`);
  return { letters: mustStand.size, collisions: collisions() };
}

const TROUBLE = 'with the net gone, saves refused, answers lost, windows loaded again and the decision made in the middle';
for (const [name, how, times] of [
  ['each in their own half of the page, every letter is there exactly once', { trouble: false, apart: true }, 40],
  [`the same ${TROUBLE}`, { trouble: true, apart: true }, 120],
  ['both everywhere on the page, every letter is there in the end', { trouble: false, apart: false }, 60],
  [`the same ${TROUBLE}, both everywhere`, { trouble: true, apart: false }, 240],
])
  test(`${name}: ${times} seasons`, async () => {
    let letters = 0;
    let met = 0;
    for (let seed = 1; seed <= times; seed++) {
      const all = await season(seed, how);
      letters += all.letters;
      met += all.collisions;
    }
    assert.ok(letters > times * 50, `only ${letters} letters were followed`);
    if (how.apart) assert.equal(met, 0, 'they never met, and yet somebody was asked to choose');
    else assert.ok(met > times, `they only met ${met} times, so this says too little`);
  });
