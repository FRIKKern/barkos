import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apply, bring, carry, changes } from '../src/apps/document/writing/merge.js';
import { asDone, comeIn, edit, makeRoom, plain, wordsOf } from '../src/apps/document/writing/whose.js';
import { dice } from './help/dice.js';

/** Two people's changes to the same words, put together. Every letter is counted. */

const together = (base, mine, theirs) => {
  const { clash, hunks } = bring(base, theirs, mine);
  return clash ? null : apply(mine, hunks);
};

test('two changes that don’t touch are both done', () => {
  const base = 'Move 1,700 units from the February batch to the United Kingdom.';
  assert.equal(together(base, base.replace('Move', 'We move'), base.replace('United Kingdom', 'UK')), 'We move 1,700 units from the February batch to the UK.');
  assert.equal(together(base, `${base} Today.`, base.replace('February ', '')), 'Move 1,700 units from the batch to the United Kingdom. Today.');
  assert.equal(together('one two', 'one two', 'one three two'), 'one three two');
  assert.equal(together('one two', 'one four two', 'one two'), 'one four two');
});

test('two changes in the same word, or side by side, are for a person to choose between', () => {
  assert.equal(together('the factory', 'the factories', 'the old factoryx'), null);
  assert.equal(together('one two', 'one two three', 'one two four'), null, 'both went on at the end');
  assert.equal(together('one two', 'one 2', 'one two, three'), null);
  assert.equal(together('', 'mine', 'theirs'), null, 'both began the same empty line');
  assert.equal(together('one two', '', 'one two three'), null, 'one took it away and the other wrote in it');
});

test('what both did in the same way is done once', () => {
  assert.equal(together('teh cat sat', 'the cat sat', 'the cat sat'), 'the cat sat');
  assert.equal(together('teh cat sat', 'the cat sat', 'the cat sat down'), 'the cat sat down');
});

test('the caret stays where it was in the words, and what comes in at the caret comes after it', () => {
  const text = 'one two three';
  const hunks = changes(text, 'zero one three four');
  const at = (offset) => apply(text, hunks).slice(0, carry(offset, hunks));
  assert.equal(at(0), '', 'before the new first word');
  assert.equal(at(3), 'zero one');
  assert.equal(at(13), 'zero one three', 'what was written at the end comes after the caret');
});

test('one sign that is written as two is never cut in half', () => {
  const [a, b] = ['👋🏽', '👋🏻'];
  const text = together(`x ${a} y z`, `x ${b} y z`, `x ${a} y w`);
  assert.equal(text, `x ${b} y w`);
  assert.ok(text.isWellFormed());
});

// ---------- by chance, many times ----------

/** The same chance every time, so what fails can be tried again. */
const WORDS = ['one', 'two', 'the', 'a', 'units', '1,700', 'é', '👋', 'factory', '—', 'a'];
const sentence = (roll, words) => Array.from({ length: words }, () => WORDS[roll(WORDS.length)]).join(' ');

/** Somebody writes: a few letters in, a few out, here and there. `mark` is a letter only this person has. */
function write(text, roll, mark) {
  let now = text;
  for (let i = 0, times = 1 + roll(3); i < times; i++) {
    const letters = [...now];
    const at = roll(letters.length + 1);
    const out = roll(3) ? 0 : roll(6);
    letters.splice(at, out, roll(4) ? mark.repeat(1 + roll(3)) : ` ${mark} `);
    now = letters.join('');
  }
  return now;
}
const count = (text) => [...text].reduce((all, letter) => all.set(letter, (all.get(letter) ?? 0) + 1), new Map());

test('no letter is lost or made up, whoever puts them together: 20,000 pairs', () => {
  let joined = 0;
  for (let seed = 1; seed <= 20_000; seed++) {
    const roll = dice(seed);
    const base = sentence(roll, 1 + roll(14));
    const [mine, theirs] = [write(base, roll, 'N'), write(base, roll, 'M')];
    const [here, there] = [together(base, mine, theirs), together(base, theirs, mine)];
    assert.equal(here, there, `${seed}: the two screens differ`);
    assert.equal(apply(base, changes(base, mine)), mine, `${seed}`);
    if (here === null) continue;
    joined += 1;
    const [was, a, b, now] = [base, mine, theirs, here].map(count);
    for (const letter of new Set([...a.keys(), ...b.keys(), ...was.keys()])) {
      const n = (all) => all.get(letter) ?? 0;
      assert.equal(n(now), n(a) + n(b) - n(was), `${seed}: “${letter}” in “${here}”`);
    }
  }
  assert.ok(joined > 5000, `only ${joined} could be joined, so this says little`);
});

// ---------- the same words ----------

test('sentences that are the same are the same, however much the others look like them', () => {
  const [one, two, three] = [' We should wait for the plan.', ' We should wait for the stock.', ' We can wait.'];
  assert.deepEqual(changes(one + two, two + three), [{ at: 0, end: one.length, text: '' }, { at: one.length + two.length, end: one.length + two.length, text: three }]);
  assert.equal(changes('Nora recommends moving the units.', 'Yes: Nora recommends! moving the units.').length, 2, 'one that has become two');
  assert.equal(changes('Yes: Nora recommends! moving the units.', 'Nora recommends moving the units.').length, 2, 'and two that have become one');
  const half = ' We should';
  assert.deepEqual(changes(half + three, half + one.slice(half.length) + three), [{ at: half.length + 1, end: half.length + 1, text: 'wait for the plan. ' }], 'the rest of a sentence, with another right behind it');
  assert.equal(together(two + half, half + one.slice(half.length), `${half}${two}`), null, 'they go on after the same half sentence, and what was before it is gone');
  assert.equal(together('Closed.', `Closed.${one}`, `Closed.${one}${three}`), `Closed.${one}${three}`, 'what we have both written stands once');
  assert.equal(together('Closed.', `Closed.${three}${one}`, `Closed.${one}${two}`), `Closed.${three}${one}${two}`);
  assert.equal(together('Closed. Then.', `Closed.${one} Then.`, `Closed. Then.${one}`), `Closed.${one} Then.`, 'also when we put it on either side of another');
  assert.equal(together('Closed. Then.', 'Closed. Yes. Then.', 'Closed. Then. Yes.'), 'Closed. Yes. Then. Yes.', 'but not a short answer');
  assert.equal(together(`Closed.${two}`, `Closed.${one}`, `Closed.${one}${two}`), `Closed.${one}`, 'also when I took away the one after it');
});

// ---------- taking back your own ----------

/** I do something, somebody else does something to that, and I take mine back. */
function takeBack(before, after, now) {
  const step = /** @type {any} */ ({ turns: [] });
  const runs = plain(before);
  edit(runs, asDone(before, after), step, 1);
  assert.equal(wordsOf(runs), after);
  const isOurs = comeIn(runs, changes(after, now), after).has(step);
  assert.equal(wordsOf(runs), now);
  assert.equal(wordsOf(runs, 1) === after || now !== after, true, 'what was sent can be read out again');
  step.turns.push(2);
  return { text: wordsOf(runs), isOurs };
}

test('undo takes your own letters and never theirs, also when theirs stand in the middle of yours', () => {
  const back = (...all) => takeBack(...all).text;
  assert.equal(back('one two', 'one two three', 'one two three'), 'one two');
  assert.equal(back('one two', 'one two three', 'zero one two three four'), 'zero one two four');
  assert.equal(back('one two three', 'one three', 'one three four'), 'one two three four', 'what you took away comes back');
  assert.equal(back('', 'mine', 'mine theirs'), ' theirs');
  assert.equal(back('Closed.', 'Closed. We should wait.', 'Closed. We should go. We should wait.'), 'Closed. We should go.', 'the same words, put in before mine');
  assert.equal(back('Closed.', 'Closed. We should wait.', 'Closed. We should wait. We should go.'), 'Closed. We should go.', 'and after');
  assert.equal(takeBack('one two three', 'one 2 three', 'one deux three').isOurs, true, 'they have written another word there, so it is no longer only yours');
  assert.equal(takeBack('one', 'one mine', 'one mi-theirs-ne').isOurs, true);
  assert.equal(takeBack('We can', 'We can wait', 'We can go or wait for them').isOurs, true, 'they have written on both sides of it');
  assert.equal(takeBack('We can', 'We can wait.', 'We can Or we should wait.').isOurs, true, 'they have begun a sentence, and mine ends it');
  assert.equal(takeBack('We can', 'We can wait.', 'We can (he says) wait.').isOurs, false);
  assert.equal(takeBack('We can', 'We can wait', 'We can wait for them').isOurs, false);
});

test('a sentence that comes back in pieces comes back with its full stop, whatever is remembered between them', () => {
  const [step, other] = [{ turns: [] }, { turns: [] }].map((one) => /** @type {any} */ (one));
  const took = (text) => ({ text, by: null, came: 0, gone: new Map([[step, 0]]), isWhole: true });
  const runs = [...plain('Closed.'), took(' We can wait'), { text: '', by: other, came: 0, gone: new Map() }, took('.'), ...plain(' Theirs.')];
  step.turns.push(1);
  makeRoom(runs, step);
  assert.equal(wordsOf(runs), 'Closed. We can wait. Theirs.');
});

test('undone with somebody else in the text, all their letters stand, and none of yours: 20,000 times', () => {
  let mineOnly = 0;
  for (let seed = 1; seed <= 20_000; seed++) {
    const roll = dice(seed);
    const before = sentence(roll, 1 + roll(12));
    const after = write(before, roll, 'N');
    const now = write(after, roll, 'M');
    const { text, isOurs } = takeBack(before, after, now);
    const [m, n] = ['M', 'N'].map((letter) => (words) => count(words).get(letter) ?? 0);
    assert.equal(m(text), m(now), `${seed}: “${now}” became “${text}”`);
    if (!isOurs) assert.equal(n(text), 0, `${seed}: “${now}” became “${text}”`);
    mineOnly += Number(!isOurs);
    assert.equal(takeBack(before, after, after).text, before, `${seed}: with nobody else there it is exactly as before`);
    assert.ok(text.isWellFormed());
  }
  assert.ok(mineOnly > 5000, `only ${mineOnly} were still mine alone, so this says little`);
});
