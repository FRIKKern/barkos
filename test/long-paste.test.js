import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { Refusal } from '../src/store/contract.js';
import { World } from './help/writers.js';

/**
 * A long text pasted over a chosen word, where the store takes only a little at a time. What must go together is the line the word
 * stood in and the one its other half has come to stand in. The lines between them are only put in: each goes when it can, and goes
 * away again when it can. But words that were cut a moment ago are never saved as gone before they are saved where they went.
 */

mock.timers.enable({ apis: ['setTimeout'] });
const { timers } = mock;

const LINE = 'The first line. Call Ingrid.';
const HIS = 'Call Ingrid, 22 33 44.';
const LINES = Array.from({ length: 60 }, (_, i) => `Line ${i} is one of many that were pasted.`);
const PASTED = [`The ${LINES[0]}`, ...LINES.slice(1, -1), `${LINES.at(-1)} line. Call Ingrid.`];
/** The words of his line, standing in one by themselves, as it is said in a save. */
const APART = `"${HIS}","gone":false`;

const refuses = (words, most) => (edits) => edits.includes(words) && most-- > 0;
const isTooMuch = (edits) => edits.length > 4000;

/** These lines are saved, and on both screens. `Ingrid` is looked for from then on, and hers may be refused. @param {string[]} lines */
async function start(lines) {
  const world = new World();
  const { nora, mateo, place } = world;
  const run = (ms) => world.run(ms, timers);
  await run(100);
  const from = nora.texts().length;
  nora.does(false, () => (nora.paper.insert(nora.paper.shown().at(-1), lines, 'p'), nora.paper.changed()));
  await run(1500);
  const all = { nora, mateo, run, no: (_) => false, refused: 0, nowhere: 0, isWatched: true, has: (writer) => writer.texts().slice(from) };
  assert.deepEqual(all.has(mateo), lines);
  const save = place.save.bind(place);
  place.save = (sent) => {
    if (sent.by === 'nora' && all.no(JSON.stringify(sent.edits))) {
      all.refused += 1;
      throw new Refusal('invalid', 'That is more than one change can hold.');
    }
    save(sent);
    all.nowhere += Number(all.isWatched && !world.saved().join('\n').includes('Ingrid'));
  };
  all.para = (words) => nora.paper.shown().find(({ text }) => text.includes(words));
  all.over = (first, last, put) => nora.does(false, () => nora.paper.replace(first, last, put));
  /** All of it is saved, and both have these lines. */
  all.ends = async (ms, left) => {
    await run(ms);
    assert.equal(nora.paper.status, 'saved');
    for (const writer of [nora, mateo]) assert.deepEqual(all.has(writer), left, writer.name);
    assert.equal(all.nowhere, 0, 'the words were always somewhere');
  };
  return all;
}

/** She pastes them over the word "first". */
function pastes({ para, over }, lines = LINES) {
  const one = para('The first');
  over({ para: one, offset: 4 }, { para: one, offset: 9 }, lines);
}

test('sixty lines over a chosen word get through, and are taken back, and done again, a few at a time', async () => {
  const all = await start([LINE]);
  all.no = isTooMuch;
  pastes(all);
  await all.ends(5000, PASTED);
  assert.ok(all.refused, 'all at once is too much');
  for (const [turn, left] of [['undo', [LINE]], ['redo', PASTED]]) {
    const { refused } = all;
    all.nora.history[turn]();
    await all.ends(5000, left);
    assert.ok(all.refused > refused, `${turn}: all at once is too much`);
  }
});

test('she only puts them in, and takes them back: that gets through too', async () => {
  const all = await start([LINE]);
  all.no = isTooMuch;
  const end = { para: all.para('The first'), offset: LINE.length };
  all.over(end, end, ['', ...LINES]);
  await all.ends(5000, [LINE, ...LINES]);
  all.nora.history.undo();
  await all.ends(5000, [LINE]);
});

for (const turns of [['undo'], ['undo', 'redo']])
  test(`half of them are through when she presses ${turns.length > 1 ? '⌘Z, and ⇧⌘Z right after' : '⌘Z'}: the rest is settled too`, async () => {
    const all = await start([LINE]);
    const { nora, mateo, run } = all;
    all.no = isTooMuch;
    nora.line.slow = 200;
    pastes(all);
    const count = () => all.has(mateo).filter((text) => text.includes('one of many')).length;
    for (let i = 0; i < 200 && !count(); i++) await run(50);
    assert.ok(count() < LINES.length, `${count()} are through`);
    for (const turn of turns) nora.history[turn]();
    await all.ends(20_000, turns.length > 1 ? PASTED : [LINE]);
  });

test('the line the word stood in goes with the other half of it, however often that is refused', async () => {
  const all = await start([LINE]);
  all.no = refuses(' line. Call Ingrid.', 2);
  pastes(all, ['one.', 'Two.', 'Three.']);
  await all.ends(18_000, ['The one.', 'Two.', 'Three. line. Call Ingrid.']);
  assert.equal(all.refused, 2);
});

// ---------- cut, and pasted ----------

const THREE = ['The first line.', HIS, 'Buy bread.'];

/** She cuts from the middle of the first line to the end of the last. @returns {() => void} what pastes it back */
function cuts({ para, over }) {
  const at = { para: para('The first'), offset: 9 };
  over(at, { para: para(THREE[2]), offset: THREE[2].length }, ['']);
  return () => over(at, at, [' line.', ...THREE.slice(1)]);
}

test('without a net she cuts three lines and pastes them back: the one in the middle is not gone before it is back', async () => {
  const all = await start(THREE);
  all.nora.cut();
  cuts(all)();
  all.no = refuses(APART, 2);
  all.nora.mend();
  await all.ends(18_000, THREE);
  assert.equal(all.refused, 2);
});

for (const isRedo of [false, true])
  test(`three lines were cut and pasted back, and all of it saved. Without a net she ${isRedo ? 'does both again' : 'takes both back'}: the one in the middle always stands somewhere`, async () => {
    const all = await start(THREE);
    const { nora, run } = all;
    all.isWatched = false; // between the two, the words are only in what she has copied
    const paste = cuts(all);
    await run(1500);
    paste();
    await run(1500);
    const turns = (what) => [1, 2].forEach(() => nora.history[what]());
    if (isRedo) turns('undo');
    await all.ends(1500, THREE);
    all.isWatched = true;
    nora.cut();
    turns(isRedo ? 'redo' : 'undo');
    all.no = refuses(APART, 2);
    nora.mend();
    await all.ends(18_000, THREE);
    assert.equal(all.refused, 2);
  });
