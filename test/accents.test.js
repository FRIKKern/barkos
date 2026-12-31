import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Refusal } from '../src/store/contract.js';
import { page, passage, two } from './help/pages.js';

/** Letters of several keys, ´ and then e, or a word in Japanese. The browser writes them, and what it does on the way can't be stopped. */

const notes = () => [passage('a', 8001000, 'Note a is first.'), passage('b', 8002000, 'Note b is second.')];
const isWhole = (b) => ['.live', '.decide'].every((block) => b.all(`.col ${block}`).length === 1);
const LETTERS = [['´', 'é'], ['に', 'にほ', 'にほん', '日本']];

test('over a choice within a line, between two lines, and across the block of markets: only what was chosen goes, and one ⌘Z brings it back', async () => {
  for (const letters of LETTERS)
    for (const [from, to, left] of [
      [['Note a', 5], ['Note a', 6], ['Note @ is first.', 'Note b is second.']],
      [['Note a', 5], ['Note b', 6], ['Note @ is second.']],
      [['Kelvin Two ships', 7], ['Note b', 7], ['Kelvin @', 'is second.']],
    ]) {
      const { nora, mateo, run } = await two(notes());
      const before = page(nora);
      nora.pen.choose(from, to).compose(letters);
      await run(1500);
      for (const b of [nora, mateo]) {
        assert.ok(isWhole(b), 'the markets and the decision stand');
        assert.deepEqual(page(b).slice(-left.length), left.map((text) => text.replace('@', letters.at(-1))));
      }
      nora.pen.undo();
      await run(1500);
      for (const b of [nora, mateo]) assert.deepEqual(page(b), before, 'taken back');
    }
});

for (const [first, word] of [['に', '日本'], ['´', 'é']])
  for (const wait of [0, 3000])
    test(`one Undo restores both sides of a sentence boundary after ${word}, with ${wait} ms between keys`, async () => {
      const { nora, mateo, run } = await two();
      const before = page(nora);
      nora.pen.choose(['Kelvin Two ships', 51], ['Where we stand', 9]).begins(first);
      await run(wait);
      nora.pen.begins(word).ends();
      await run(1500);
      const after = page(nora);
      assert.equal(after[1], before[1].slice(0, 51) + word + 'stand');
      assert.equal(after.length, before.length - 1);
      assert.deepEqual(page(mateo), after);
      nora.pen.undo();
      await run(1500);
      for (const b of [nora, mateo]) assert.deepEqual(page(b), before);
      nora.pen.redo();
      await run(1500);
      for (const b of [nora, mateo]) assert.deepEqual(page(b), after);
    });

test('Undo brings back a whole second paragraph even if making room left the first one unchanged', async () => {
  const { nora, mateo, run } = await two(notes());
  const before = page(nora);
  nora.pen.choose(['Note a', 16], ['Note b', 17]).compose(['に', '日本']);
  await run(1500);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'Note a is first.日本');
  nora.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.deepEqual(page(b), before);
});

test('a browser that takes away the block of markets, whatever we do: it comes back, the page goes on, and the others lose nothing', async () => {
  const { nora, mateo, run } = await two(notes());
  mateo.pen.at('Note a').type(' Mateo');
  await run(1500);
  mateo.pen.type(' wrote more.');
  nora.pen.choose(['Kelvin Two ships', 7], ['Note b', 7]);
  nora.pen.takes();
  nora.pen.told('deleteContent');
  await run(1500);
  assert.ok(isWhole(nora));
  assert.ok(page(nora).includes('Note a is first. Mateo wrote more.'), 'she hadn’t seen that he was writing, so his line stands');
  mateo.pen.at(page(mateo)[0]).type(' and his');
  nora.pen.at('Note a').type(' Hers.');
  await run(1500);
  assert.deepEqual(page(nora), page(mateo));
  assert.match(page(nora)[0], / and his$/);
  assert.ok(page(mateo).includes('Note a is first. Mateo wrote more. Hers.'));
});

test('a browser joins two lines by itself, and the first saves are refused: his words are always saved somewhere', async () => {
  const { place, nora, mateo, run } = await two(notes());
  mateo.pen.at('Note b').type(' Call Ingrid.');
  await run(1500);
  const save = place.save.bind(place);
  const after = [];
  place.save = (sent) => {
    after.push([...place.docs.values()].some(({ type, text, gone }) => type === 'passage' && !gone && text.includes('Ingrid')));
    if (after.length < 3) throw new Refusal('invalid', 'Not now.');
    save(sent);
    after.push([...place.docs.values()].some(({ type, text, gone }) => type === 'passage' && !gone && text.includes('Ingrid')));
  };
  nora.pen.choose(['Note a', 15], ['Note b', 0]);
  nora.pen.takes();
  nora.pen.told('deleteContent');
  await run(17_000);
  assert.ok(after.length > 3 && after.every(Boolean));
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'Note a is firstNote b is second. Call Ingrid.');
});

test('a line goes from the page while she has an unfinished ´ elsewhere, and he is writing in it: his words stand, and she is asked', async () => {
  const { nora, mateo, run } = await two(notes());
  nora.pen.at('Note b').begins('´');
  nora.pen.para('Note a').remove(); // a helper, or the browser itself
  mateo.pen.at('Note a').type(' Just now.');
  await run(1500);
  nora.pen.begins('é').ends();
  await run(1500);
  assert.equal(nora.text('.choice span'), 'Mateo wrote in this while you took it away');
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['Note a is first. Just now.', 'Note b is second.é']);
});

test('he empties the line she has an unfinished ¨ in: hers stands, she is asked, and his ⌘Z doesn’t write it twice', async () => {
  for (const isKept of [true, false]) {
    const { nora, mateo, run } = await two(notes());
    nora.pen.at('Note a', 4).begins('¨');
    await run(300);
    mateo.pen.choose(['Note a', 0], ['Note a', 16]).erase();
    await run(1500);
    nora.pen.begins('ö').ends();
    await run(1500);
    const hers = 'Noteö a is first.';
    for (const b of [nora, mateo]) assert.equal(page(b).filter((text) => text === hers).length, 1);
    assert.equal(nora.text('.choice span'), 'Mateo took this away while you wrote in it');
    if (!isKept) {
      nora.click(nora.button(/^Take it away/, '.choice button'));
      await run(1500);
      for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['Note b is second.']);
      continue;
    }
    nora.click(nora.button(/^Keep it/, '.choice button'));
    mateo.pen.undo();
    await run(1500);
    assert.equal(mateo.text('.win.document .sub'), 'Nora has changed this too, so it stays');
    for (const b of [nora, mateo]) assert.deepEqual([page(b).slice(7), b.has('.choice')], [[hers, 'Note b is second.'], false]);
  }
});

test('a letter goes with one ⌘Z, however long she waits between its keys, and also when it begins a sentence', async () => {
  const line = (b, name) => page(b).find((text) => text.startsWith(name));
  for (const letters of LETTERS)
    for (const wait of [0, 3000])
      for (const [name, offset, before] of [['Note a', 6, 'Note a@ is first.'], ['Note b', 17, 'Note b is second. @']]) {
        const { nora, mateo, run } = await two(notes());
        const says = (words) => before.replace('@', words).trimEnd();
        nora.pen.at(name, offset);
        if (offset === 17) nora.pen.type(' ');
        nora.pen.compose(['´', 'á']);
        await run(3000); // what comes now is a step of its own
        for (const letter of letters) {
          nora.pen.begins(letter);
          await run(wait);
        }
        nora.pen.ends();
        await run(1500);
        for (const b of [nora, mateo]) assert.equal(line(b, name), says(`á${letters.at(-1)}`));
        nora.pen.undo();
        await run(1500);
        for (const b of [nora, mateo]) assert.equal(line(b, name), says('á'), `after ${wait} ms`);
        nora.pen.redo();
        await run(1500);
        for (const b of [nora, mateo]) assert.equal(line(b, name), says(`á${letters.at(-1)}`));
      }
});
