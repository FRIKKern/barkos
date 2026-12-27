import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { dice, sameNames } from './help/dice.js';
import { World } from './help/writers.js';

/**
 * Two people who use the same words, as people do. Each sentence comes from the same few, with one letter in it that says which
 * it is. Afterwards it stands whole, or it is wholly gone, for both. What somebody takes back is only ever their own, and what
 * nobody has taken away is there.
 */

mock.timers.enable({ apis: ['setTimeout'] });
const { timers } = mock;

const KINDS = [(x) => ` We should ${x} wait for the plan.`, (x) => ` We should ${x} wait for the stock.`, (x) => ` We can ${x} wait.`, (x) => ` I think we should ${x} go.`, (x) => ` The factory is ${x} closed.`];
const isFixed = ({ id }) => /^(title|headline)$/.test(id);
const count = (text, part) => text.split(part).length - 1;

/** @param {number} seed @param {{ undo: boolean, trouble: boolean }} how */
async function season(seed, { undo, trouble }) {
  const roll = dice(seed);
  sameNames(seed);
  const world = new World();
  /** @type {{ says: string, letter: string, by: string }[]} */
  const sentences = [];
  let used = 0;
  /** How many times each has taken it away and not brought it back. It must stand when nobody has. @type {Map<string, Record<string, number>>} */
  const takers = new Map();
  /** What each has taken away with their own hands, and may take away again with ⇧⌘Z. */
  const removed = { nora: new Set(), mateo: new Set() };
  /** The most of each that has gone from their screen at once. No more than that can be brought back at once. */
  const went = { nora: new Map(), mateo: new Map() };
  /** How many times each stands on somebody's screen. After a clash what they began from stands in both versions. */
  const seen = (writer) => {
    const all = writer.texts().join('\n');
    return new Map(sentences.map(({ letter }) => [letter, count(all, letter)]));
  };
  /**
   * These may well stand twice in one line: two versions of it have been joined, or both have written it, and other sentences have
   * come between while the net was gone, or it stands behind half a sentence.
   */
  const mayBeTwice = new Set();
  /** Written in two halves. When they clash between the two, the first half stands in both versions, as all does that they went on from. */
  const halves = new Set();
  /** Moved from one line into another. If they both do it, it may stand in two places. */
  const moved = new Set();
  /** With half a sentence in it, nobody can say where the one behind it begins. */
  const hasHalf = (text) => sentences.some(({ says, letter }) => halves.has(letter) && text.includes(letter) && !text.includes(says));
  const inALine = (writer, letter) => Math.max(0, ...writer.texts().map((text) => (hasHalf(text) ? 0 : count(text, letter))));

  /** Somebody does something, and it is noted what it did to each of the sentences. @param {any} writer @param {string} what @param {(paper: any, one: any, shown: any[]) => void} run */
  function acts(writer, what, run) {
    const shown = writer.paper.shown().filter((one) => !isFixed(one));
    const before = seen(writer);
    const lines = new Map(sentences.map(({ letter }) => [letter, inALine(writer, letter)]));
    run(writer.paper, shown[roll(3) ? Math.min(1, shown.length - 1) : roll(shown.length)], shown);
    const after = seen(writer);
    const lineBack = writer.paper.shown().filter((one) => !shown.includes(one)).map(({ text }) => text).join('\n'); // a line that comes back does so with what stands in it
    const ownVersion = shown.filter((one) => one.gone && writer.history.copies.has(one.id)).map(({ text }) => text).join();
    for (const { letter, by } of sentences) {
      if (by.includes(' and ') && writer.texts().some((text) => text.includes(letter) && hasHalf(text))) mayBeTwice.add(letter);
      const more = after.get(letter) - (before.get(letter) ?? 0);
      const isTurned = /undo|redo/.test(what);
      if (what === 'splits or joins' && inALine(writer, letter) !== lines.get(letter)) mayBeTwice.add(letter);
      const isInOneLine = !mayBeTwice.has(letter) && inALine(writer, letter) > Math.max(1, isTurned || moved.has(letter) ? lines.get(letter) : 1);
      const isTwice = !halves.has(letter) && (isInOneLine || (isTurned && !moved.has(letter) && !by.includes(' and ') && more > (went[writer.name].get(letter) ?? 0) + count(lineBack, letter)));
      assert.equal(isTwice, false, `${seed}: what ${by} wrote (${letter}) came back twice for ${writer.name}`);
      went[writer.name].set(letter, Math.max(-more, went[writer.name].get(letter) ?? 0));
      const gone = takers.get(letter);
      if (more > 0) gone[writer.name] = Math.max(0, gone[writer.name] - more);
      if (more >= 0) continue;
      if (!isTurned) removed[writer.name].add(letter);
      // nobody's ⌘Z takes away what only the other wrote, so however it looks right now, it must stand in the end
      // their own version of a line, from when they clashed, goes with what they take back
      const isTheirs = isTurned && !by.includes(writer.name) && !(what === 'redo' && removed[writer.name].has(letter)) && !ownVersion.includes(letter);
      if (!isTheirs) gone[writer.name] -= more;
    }
  }
  const newSentence = (by) => {
    const letter = String.fromCodePoint(0x4e00 + (used += 1));
    const says = KINDS[roll(KINDS.length)](letter);
    sentences.push({ says, letter, by });
    takers.set(letter, { nora: 0, mateo: 0 });
    return says;
  };
  const writes = (writer, one, at, says) => writer.does(true, () => writer.paper.write(one, one.text.slice(0, at) + says + one.text.slice(at)), { para: one, offset: at + says.length });
  const removes = (writer, one, says) => writer.does(false, () => writer.paper.write(one, one.text.replace(says, '')), { para: one, offset: one.text.indexOf(says) });
  const endsOf = ({ text }) => [...text.matchAll(/\./g)].map(({ index }) => index + 1);

  for (let i = 0; i < 60; i++) {
    const here = world.writers.filter(({ paper }) => paper);
    if (!here.length) world.nora.mend();
    const writer = here.length ? here[roll(here.length)] : world.nora;
    const what = roll(undo ? 18 : 10);
    if (what < 7) {
      const says = newSentence(writer.name);
      const { letter } = sentences.at(-1);
      const half = roll(4) ? '' : says.slice(0, says.indexOf(letter) + 1); // and the rest when this may have been saved
      if (half) halves.add(letter);
      acts(writer, 'writes', (paper, one) => {
        // at the end, at the beginning, or after any of the sentences
        const ends = [0, ...endsOf(one), one.text.length];
        const at = roll(3) ? one.text.length : ends[roll(ends.length)];
        if (half || roll(6)) writes(writer, one, at, half || says);
        else writer.does(false, () => (paper.insert(one, [says], 'p'), paper.changed()));
      });
      if (half) await world.run(50 * (1 + roll(18)), timers);
      const one = half && writer.paper.shown().find(({ text }) => text.includes(half));
      if (one) acts(writer, 'writes', () => writes(writer, one, one.text.indexOf(half) + half.length, says.slice(half.length)));
      else if (half) sentences.pop(); // the line has been taken away with half a sentence in it
    } else if (what === 7 && here.length === 2) {
      // both write the very same in the same place, neither having seen the other's
      const [id] = here[0].paper.shown().filter((one) => !isFixed(one) && here[1].paper.paras.get(one.id)?.gone === false).map((one) => one.id).slice(roll(2));
      const says = id && newSentence('nora and mateo');
      if (id && (trouble || halves.size)) mayBeTwice.add(sentences.at(-1).letter);
      if (id) for (const one of here) acts(one, 'writes', () => writes(one, one.paper.paras.get(id), one.paper.paras.get(id).text.length, says));
    } else if (what === 8)
      acts(writer, 'splits or joins', (paper, one, shown) => {
        const ends = endsOf(one).filter((at) => at < one.text.length);
        const above = shown[shown.indexOf(one) - 1];
        if (roll(2) && ends.length) {
          const at = { para: one, offset: ends[roll(ends.length)] };
          for (const { letter } of sentences) if (one.text.slice(at.offset).includes(letter)) moved.add(letter);
          writer.does(false, () => paper.replace(at, at, ['', '']));
        } else if (above) {
          for (const { letter } of sentences) if (one.text.includes(letter)) (count(writer.texts().join(), letter) > 1 ? mayBeTwice : moved).add(letter);
          writer.does(false, () => paper.replace({ para: above, offset: above.text.length }, { para: one, offset: 0 }, ['']));
        }
      });
    else if (what === 9) acts(writer, 'chooses', () => writer.chooses(['both', 'mine', 'theirs'][roll(3)]));
    else if (what < 12)
      // a whole sentence is taken away, whoever wrote it, by one of them or by both
      acts(writer, 'removes', (paper, one) => {
        const all = sentences.filter(({ says }) => one.text.includes(says));
        const says = all.length && all[roll(all.length)].says;
        if (!says) return;
        removes(writer, one, says);
        const other = what === 11 && here.find((any) => any !== writer && any.paper.shown().find(({ id }) => id === one.id)?.text.includes(says));
        if (other) acts(other, 'removes', () => removes(other, other.paper.paras.get(one.id), says));
      });
    else if (what < 16) acts(writer, 'undo', () => writer.history.undo());
    else acts(writer, 'redo', () => writer.history.redo());
    if (!roll(2)) await world.run(50 * (1 + roll(12)), timers);
    if (!trouble) continue;
    const other = world.writers[roll(2)];
    const what2 = roll(50);
    if (what2 === 0) other.cut();
    if (what2 === 1 || what2 === 2) other.mend();
    if (what2 === 3) other.reload();
    if (what2 === 4) other.line.refusing = 1;
    if (what2 === 5) other.line.losing = 1;
    if (what2 === 6) world.decide();
    if (what2 > 45) other.line.slow = 300 * roll(4);
  }
  for (const writer of world.writers) (Object.assign(writer.line, { refusing: 0, losing: 0, slow: 0 }), writer.mend());
  for (let i = 0; i < 12; i++) await world.run(1000, timers);
  const [hers, his] = world.writers.map((writer) => writer.texts());
  assert.deepEqual(hers, his, `${seed}: the two screens differ`);
  const all = hers.join('\n');
  for (const { says, letter, by } of sentences) {
    if (!halves.has(letter)) assert.equal(count(all, letter), count(all, says), `${seed}: what ${by} wrote is cut up (${letter})\n${all}`);
    if (!Object.values(takers.get(letter)).some(Boolean)) assert.ok(all.includes(halves.has(letter) ? letter : says), `${seed}: what ${by} wrote is gone (${says})\n${all}`);
  }
  return { sentences: sentences.length, met: world.nora.collisions + world.mateo.collisions };
}

for (const [name, how, times] of [
  ['nothing taken back: every sentence stands whole', { undo: false, trouble: false }, 40],
  ['the same with the net gone, saves refused, answers lost, windows loaded again and the decision in the middle', { undo: false, trouble: true }, 60],
  ['taken back and done again: a sentence stands whole or is wholly gone, and nobody’s ⌘Z touches the other’s', { undo: true, trouble: false }, 100],
  ['the same with all that trouble', { undo: true, trouble: true }, 100],
])
  test(`${name}: ${times} seasons`, async () => {
    let sentences = 0;
    let met = 0;
    for (let seed = 1; seed <= times; seed++) {
      const all = await season(seed, how);
      sentences += all.sentences;
      met += all.met;
    }
    assert.ok(sentences > times * 15, `only ${sentences} sentences were written`);
    assert.ok(met > times / 2, `they only met ${met} times, so this says too little`);
  });
