import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { World } from './help/writers.js';

/**
 * She takes back that she has split a line, just as he joins the two halves. So both have taken the lower one away, each without
 * having heard of the other. It stays away, and what it says is what he saved: his ⌘Z brings the words back from there, whether he
 * has heard of hers or not. The words are looked for after every single save.
 */

mock.timers.enable({ apis: ['setTimeout'] });
const { timers } = mock;

const [FIRST, REST] = ['The first line.', ' Call Ingrid.'];
const WHOLE = FIRST + REST;

const para = (writer, words) => writer.paper.shown().find(({ text }) => text.includes(words));
const join = (writer) => {
  const [above, line] = [para(writer, FIRST), para(writer, REST)];
  writer.does(false, () => writer.paper.replace({ para: above, offset: above.text.length }, { para: line, offset: 0 }, ['']));
};

/** Her line, split in two and saved like that, and on both screens. */
async function start() {
  const world = new World();
  const { nora, mateo, place } = world;
  const run = (ms) => world.run(ms, timers);
  await run(100);
  const from = nora.texts().length;
  nora.does(false, () => (nora.paper.insert(nora.paper.shown().at(-1), [WHOLE], 'p'), nora.paper.changed()));
  await run(1500);
  const at = { para: para(nora, WHOLE), offset: FIRST.length };
  nora.does(false, () => nora.paper.replace(at, at, ['', '']));
  await run(1500);
  const lines = (writer) => writer.texts().slice(from);
  for (const writer of [nora, mateo]) assert.deepEqual(lines(writer), [FIRST, REST]);
  const all = { nora, mateo, run, lines, nowhere: 0 };
  const save = place.save.bind(place);
  place.save = (sent) => {
    save(sent);
    all.nowhere += Number(!world.saved().join('\n').includes('Ingrid'));
  };
  return all;
}

/** It has come to rest: every word is there once, for both, and no empty line with them. @returns {string[]} what stands there */
async function ends(all) {
  const { nora, mateo, run, lines } = all;
  await run(12_000);
  for (const writer of [nora, mateo]) {
    assert.equal(writer.paper.status, 'saved', writer.name);
    assert.ok([WHOLE, `${FIRST}|${REST}`].includes(lines(writer).join('|')), `${writer.name} has ${JSON.stringify(lines(writer))}`);
  }
  assert.deepEqual(lines(nora), lines(mateo));
  assert.equal(all.nowhere, 0, 'they were always somewhere');
  return lines(nora);
}

const GAPS = [0, 50, 100, 200, 400, 600, 800, 1200];

for (const gap of GAPS)
  test(`she hears that he has joined them, and he takes it back ${gap} ms later: it is as he left it`, async () => {
    const all = await start();
    const { nora, mateo, run } = all;
    nora.line.held = [];
    join(mateo);
    await run(600);
    nora.history.undo();
    await run(300);
    nora.line.hears();
    await run(gap);
    mateo.history.undo();
    assert.deepEqual(await ends(all), [FIRST, REST]);
  });

for (const gap of GAPS)
  test(`he joins them and takes it back, and she takes hers back ${gap} ms after him, before she has heard of either`, async () => {
    const all = await start();
    const { nora, mateo, run } = all;
    nora.line.held = [];
    join(mateo);
    await run(600);
    mateo.history.undo();
    await run(gap);
    nora.history.undo();
    await run(300);
    nora.line.hears();
    await ends(all);
  });

for (const who of ['nora', 'mateo'])
  for (const gap of [0, 200, 600])
    for (const isBackFirst of [true, false])
      test(`${who} has no net while both take back, ${gap} ms apart, and ${isBackFirst ? 'he' : 'she'} is first`, async () => {
        const all = await start();
        const { nora, mateo, run } = all;
        nora.line.held = [];
        join(mateo);
        await run(600);
        all[who].cut();
        const [first, second] = isBackFirst ? [mateo, nora] : [nora, mateo];
        first.history.undo();
        await run(gap);
        second.history.undo();
        await run(800);
        nora.line.hears();
        all[who].mend();
        await ends(all);
      });

test('he only joins them, and she is second: they are one line and no empty one, and her ⇧⌘Z splits it again', async () => {
  const all = await start();
  const { nora, mateo, run } = all;
  nora.line.held = [];
  join(mateo);
  await run(600);
  nora.history.undo();
  await run(1500); // hers has been refused by now
  nora.line.hears();
  assert.deepEqual(await ends(all), [WHOLE]);
  nora.history.redo();
  assert.deepEqual(await ends(all), [FIRST, REST]);
});

test('without a net she writes in a line and then takes it away, and so does he: it is away, and her ⌘Z gives back every letter', async () => {
  const all = await start();
  const { nora, mateo, run, lines } = all;
  const takes = (writer) => writer.does(false, () => (writer.paper.remove(para(writer, 'Ingrid')), writer.paper.changed()));
  nora.cut();
  const one = para(nora, REST);
  nora.does(true, () => nora.paper.write(one, `${REST} Today.`), { para: one, offset: REST.length + 7 });
  takes(nora);
  takes(mateo);
  await run(1500);
  nora.mend();
  await run(1500);
  for (const writer of [nora, mateo]) assert.deepEqual(lines(writer), [FIRST], writer.name);
  nora.history.undo();
  await run(1500);
  for (const writer of [nora, mateo]) assert.deepEqual(lines(writer), [FIRST, `${REST} Today.`], writer.name);
});
