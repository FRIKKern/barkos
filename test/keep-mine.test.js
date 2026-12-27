import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comeIn, lend, until } from './help/lent.js';
import { page, two } from './help/pages.js';
import { Pen } from './stand-in/pen.js';

/**
 * Both have written in the title, the lead or the headline, and he keeps his own words over hers. They go back into the same
 * place, so to her desk it can look as if he only put a few words into her sentence. What he has chosen is his, whole.
 */

const FIELDS = { title: 'Kelvin Two launch', lead: 'Kelvin Two ships', headline: 'Where we stand' };
const HERS = ' We should wait.';
const HIS = ' We should wait until March.';
const line = (b, start) => page(b).find((text) => text.startsWith(start));
const says = (b) => b.text('.win.document .sub');
const keepsHis = (mateo) => mateo.click(mateo.button(/^Keep mine/, '.choice button'));

/** They have both written at the end of it in the same second, and he has just been asked. @param {string} start */
async function clashed(start, { his = HIS, before = async (_) => {} } = {}) {
  const all = await two();
  const { nora, mateo, run } = all;
  await before(all);
  const was = line(nora, start);
  nora.pen.at(start).type(HERS);
  mateo.pen.at(start).type(his);
  for (let t = 0; t < 3000 && !mateo.has('.choice'); t += 50) await run(50);
  assert.ok(mateo.has('.choice'), 'he is asked');
  return { ...all, was };
}
const both = ({ nora, mateo }, start, words, why) => {
  for (const b of [nora, mateo]) assert.equal(line(b, start), words, why);
};

for (const [name, start] of Object.entries(FIELDS))
  test(`he keeps his words over hers in the ${name}, and all of hers are in them too: her ⌘Z leaves it whole and says why, and then takes back what she did before`, async () => {
    const all = await clashed(start, {
      before: async ({ nora, run }) => {
        nora.pen.at('Nora recommends').type(' Ask Ingrid.');
        await run(1500);
      },
    });
    const { nora, mateo, run, was } = all;
    await run(1000);
    keepsHis(mateo);
    await run(1500);
    both(all, start, was + HIS);
    nora.pen.undo();
    await run(1500);
    both(all, start, was + HIS, 'what he chose stands whole');
    assert.equal(says(nora), 'Mateo has changed this too, so it stays');
    nora.pen.undo();
    await run(1500);
    both(all, start, was + HIS, 'also the second time');
    assert.equal(page(mateo).some((text) => text.includes('Ask Ingrid')), false, 'and what she did elsewhere goes');
    nora.pen.at(start).type(' Agreed.');
    await run(1500);
    nora.pen.undo();
    await run(1500);
    both(all, start, was + HIS, 'what she has written after his is hers to take back');
  });

test('he answers in the same moment as he is asked, before his own version has been saved: her desk is told all the same', async () => {
  const all = await clashed(FIELDS.headline);
  keepsHis(all.mateo);
  await all.run(2500);
  all.nora.pen.undo();
  await all.run(1500);
  both(all, FIELDS.headline, all.was + HIS);
});

test('she writes on while he chooses: both stand, and her ⌘Z doesn’t cut up his', async () => {
  const all = await clashed(FIELDS.headline);
  const { nora, mateo, run, was } = all;
  await run(1500);
  nora.pen.at(was + HERS).type(' Really.');
  keepsHis(mateo);
  await run(2500);
  both(all, FIELDS.headline, `${was}${HIS} Really.`);
  for (let n = 0; n < 3; n++) {
    nora.pen.undo();
    await run(1000);
    for (const b of [nora, mateo]) assert.ok(line(b, FIELDS.headline).startsWith(was + HIS), line(b, FIELDS.headline));
  }
});

test('he regrets it, and then keeps his after all, with ⌘Z and ⇧⌘Z: it is his, whole', async () => {
  const all = await clashed(FIELDS.headline);
  const { nora, mateo, run, was } = all;
  await run(1500);
  keepsHis(mateo);
  mateo.pen.undo(); // before anybody has heard of it
  await run(1500);
  both(all, FIELDS.headline, was + HERS);
  mateo.pen.redo();
  await run(1500);
  nora.pen.undo();
  await run(1500);
  both(all, FIELDS.headline, was + HIS);
});

test('he regrets it, and takes back his own words too: hers are hers alone, and her ⌘Z takes them', async () => {
  const all = await clashed(FIELDS.headline);
  const { nora, mateo, run, was } = all;
  await run(1500);
  keepsHis(mateo);
  mateo.pen.undo();
  mateo.pen.undo();
  await run(1500);
  both(all, FIELDS.headline, was + HERS);
  assert.equal(page(nora).some((text) => text.includes('until March')), false);
  nora.pen.undo();
  await run(1500);
  both(all, FIELDS.headline, was);
});

test('she takes hers back while he is asked, and he keeps his: her ⇧⌘Z puts nothing into it', async () => {
  const his = ' Tell the customers first.';
  const all = await clashed(FIELDS.headline, { his });
  const { nora, mateo, run, was } = all;
  nora.pen.undo();
  await run(1500);
  keepsHis(mateo);
  await run(1500);
  nora.pen.redo();
  await run(1500);
  both(all, FIELDS.headline, was + his);
});

for (const isHersFirst of [true, false])
  test(`she changes the same words again while he chooses, and ${isHersFirst ? 'hers' : 'his'} is saved first: whoever comes second is asked, and her ⌘Z takes nothing of his`, async () => {
    const all = await clashed(FIELDS.headline);
    const { nora, mateo, run, was } = all;
    await run(1500);
    nora.pen.at(was + HERS, (was + HERS).length - 1).type(' for Ingrid');
    if (isHersFirst) await run(250);
    keepsHis(mateo);
    await run(2500);
    assert.ok((isHersFirst ? mateo : nora).has('.choice'), 'somebody is asked again');
    const lines = (b) => page(b).filter((text) => text.startsWith(was));
    const hers = `${was} We should wait for Ingrid.`;
    for (const b of [nora, mateo]) assert.deepEqual(lines(b), isHersFirst ? [hers, was + HIS] : [was + HIS, hers]);
    for (let n = 0; n < 3; n++) {
      nora.pen.undo();
      await run(1000);
      for (const b of [nora, mateo]) assert.ok(lines(b).includes(was + HIS), 'his stand whole');
    }
    if (isHersFirst) both(all, FIELDS.headline, was, 'what he chose never came to stand there, so hers were hers alone');
  });

test('on Barkpark her desk is told too', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await Promise.all(['nora', 'mateo'].map((who) => comeIn(barkpark, who, { address: '#write' })));
  for (const b of [nora, mateo]) b.pen = new Pen(b);
  const start = FIELDS.headline;
  const was = line(nora, start);
  const all = { nora, mateo };
  /** Both clocks go on. */
  const goOn = (so, what) => until(nora, () => (mateo.frame(), so()), what);
  mateo.pen.at(start).type(HIS); // and his clock stands still until hers is saved
  nora.pen.at(start).type(HERS);
  await until(nora, () => says(nora) === 'Saved', 'hers is saved');
  await goOn(() => mateo.has('.choice'), 'he is asked');
  keepsHis(mateo);
  await goOn(() => line(nora, start) === was + HIS && says(mateo) === 'Saved', 'his stands with her');
  await goOn(() => page(nora).filter((text) => text.startsWith(start)).length === 1, 'and only once');
  nora.pen.undo();
  assert.equal(says(nora), 'Mateo has changed this too, so it stays');
  both(all, start, was + HIS);
});

test('nobody is asked, he only writes on or puts words in between: her ⌘Z takes hers, and his stand', async () => {
  for (const [words, at, left] of [[' Until March.', undefined, ' Until March.'], [' (he says)', ' We should'.length, ' (he says)']]) {
    const all = await two();
    const { nora, mateo, run } = all;
    const was = line(nora, FIELDS.headline);
    nora.pen.at(FIELDS.headline).type(HERS);
    await run(1500);
    mateo.pen.at(FIELDS.headline, at && was.length + at).type(words);
    await run(1500);
    nora.pen.undo();
    await run(1500);
    both(all, FIELDS.headline, was + left);
  }
});
