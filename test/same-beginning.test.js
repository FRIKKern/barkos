import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page, passage, two } from './help/pages.js';

/**
 * Both begin a sentence with the same words, and those are saved. Then each ends it in their own way, and both versions are kept.
 * Her desk remembers the beginning as hers, and nothing on it says that he wrote it too. When she takes hers back, his stands whole.
 */

const PLACES = {
  'the lead': { start: 'Kelvin Two ships', half: ' It is a plan for the ', hers: 'spring.', his: 'board.' },
  'an ordinary line': { start: 'The factory', half: ' We should ask ', hers: 'Ingrid.', his: 'Aiko.' },
};
const says = (b) => b.text('.win.document .sub');

/** @param {{ start: string, half: string, hers: string, his: string }} words @param {{ pause?: number, before?: string }} [how] `pause`: ms they rest in the middle. `before`: a sentence she wrote there earlier */
async function clashed({ start, half, hers, his }, { pause = 300, before = '' } = {}) {
  const { nora, mateo, run } = await two([passage('n0', 8001000, 'The factory is closed.')]);
  const lines = (b) => page(b).filter((text) => text.startsWith(start)).sort();
  const [was] = lines(nora);
  /** What stands there for both of them, in any order. @param {string[]} wanted @param {string} why */
  const stands = (wanted, why) => {
    for (const b of [nora, mateo]) assert.deepEqual(lines(b), wanted.map((text) => was + text).sort(), why);
  };
  if (before) {
    nora.pen.at(start).type(before);
    await run(1500);
  }
  nora.pen.at(start).type(half);
  await run(300);
  mateo.pen.at(start).type(half); // hers is saved before his
  await run(pause);
  stands([before + half], 'what they both wrote stands once');
  mateo.pen.at(start).type(his);
  await run(pause < 1000 ? 150 : 0); // after a rest his is saved at once
  nora.pen.at(start).type(hers); // and now his is, so she is the one who is asked
  await run(2500);
  assert.ok(nora.has('.choice'), 'she is asked');
  nora.click(nora.button(/^Keep both/, '.choice button'));
  await run(1000);
  stands([before + half + hers, before + half + his], 'both are kept');
  return { nora, run, stands };
}

for (const [name, words] of Object.entries(PLACES))
  test(`they begin with the same words in ${name}, and both versions are kept: her ⌘Z takes her own, and his stands whole`, async () => {
    const { nora, run, stands } = await clashed(words);
    const { half, hers, his } = words;
    for (const time of ['once', 'twice']) {
      nora.pen.undo();
      await run(1500);
      stands([half + his], `⌘Z ${time}`);
    }
    nora.pen.redo();
    await run(1500);
    stands([half + hers, half + his], 'and done again, hers is there again, whole');
  });

test('she rests in the middle, so the beginning is a step of its own: it stays with his ending, she is told why, and what she wrote before it goes', async () => {
  const words = PLACES['the lead'];
  const before = ' Look here.';
  const { nora, run, stands } = await clashed(words, { pause: 1500, before });
  const his = words.half + words.his;
  nora.pen.undo();
  await run(1500);
  stands([before + his], 'first her own version');
  nora.pen.undo();
  await run(1500);
  stands([before + his], 'then nothing is taken');
  assert.equal(says(nora), 'Mateo has changed this too, so it stays');
  nora.pen.undo();
  await run(1500);
  stands([his], 'and a whole sentence of hers goes, in the line where his stands');
});

test('the words they both went on from were in a line of their own before she joined it to this one: taken back, they stand there, and only there', async () => {
  const { nora, mateo, run } = await two([passage('n0', 8001000, 'The factory is closed'), passage('n1', 8002000, ' until March')]);
  nora.pen.at(' until March', 0).erase();
  await run(1500);
  mateo.pen.at('The factory').type(' or April.');
  await run(150);
  nora.pen.at('The factory').type(' or May.');
  await run(2500);
  assert.ok(nora.has('.choice'), 'she is asked');
  for (const left of [['The factory is closed until March or April.'], ['The factory is closed or April.', ' until March']]) {
    nora.pen.undo();
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), left);
  }
});
