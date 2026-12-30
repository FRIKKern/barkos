import assert from 'node:assert/strict';
import { test } from 'node:test';
import { long, page, two } from './help/pages.js';
import { Pen } from './stand-in/pen.js';

/**
 * What the page knows and what it shows go together, also when it can't show it yet: in the middle of a letter, or while one
 * window goes and another comes. Otherwise the next key would write old words over new ones.
 */

test('closed and opened again in one breath, the page still follows what others write', async () => {
  const { nora, mateo, run } = await two();
  nora.tap('.win.document [data-window-act="close"]');
  nora.run(60);
  nora.tap(nora.button(/Agility/, '.di'));
  await run(1500);
  nora.pen = new Pen(nora);
  mateo.pen.at('Nora recommends', 0).type('Mateo: ');
  await run(1500);
  assert.ok(page(nora).some((text) => text.startsWith('Mateo: Nora recommends')), 'his words are on her screen');
  nora.pen.at('Nora recommends').type(' And hers.');
  await run(1500);
  for (const b of [nora, mateo]) assert.ok(page(b).some((text) => /^Mateo: Nora recommends.* And hers\.$/.test(text)), page(b).join('\n'));
});

test('somebody decides just as a page is closed and opened again: the new one says what was decided', async () => {
  for (const ms of [0, 20, 40, 60, 80, 100]) {
    const { nora, mateo, run } = await two();
    nora.tap('.win.document [data-window-act="close"]');
    nora.run(ms); // the old one is still fading when the new one comes
    nora.tap(nora.button(/Agility/, '.di'));
    nora.pen = new Pen(nora);
    mateo.tap(mateo.button(/^Tell customers/, '.decide button'));
    await run(700);
    for (const says of ['We tell customers in the United Kingdom', 'The 1,700 units of the February batch stay where they are']) assert.ok(page(nora).some((text) => text.startsWith(says)), `opened after ${ms} ms: ${page(nora).join('\n')}`);
  }
});

test('somebody takes back what they wrote in a sentence while I am in the middle of a letter somewhere else', async () => {
  const { nora, mateo, run } = await two();
  mateo.pen.at('Nora recommends', 0).type('Mateo: ');
  await run(1500);
  nora.pen.at('Kelvin Two ships').begins('´');
  mateo.pen.undo();
  await run(1500);
  nora.pen.begins('é').ends();
  await run(1500);
  for (const b of [nora, mateo]) {
    assert.ok(page(b).some((text) => text.startsWith('Nora recommends')), page(b).join('\n'));
    assert.ok(page(b)[1].endsWith('é'));
  }
});

test('both change the same words while I am in the middle of a letter somewhere else: both versions stand', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 2));
  nora.pen.at('Note 0 is').type(' says Nora');
  mateo.pen.at('Note 0 is').type(' says Mateo');
  nora.pen.at('Kelvin Two ships').begins('´');
  await run(1500);
  nora.pen.begins('é').ends();
  await run(1500);
  for (const b of [nora, mateo]) for (const who of ['Nora', 'Mateo']) assert.equal(page(b).filter((text) => text.endsWith(`says ${who}`)).length, 1, `${who}’s, for ${b.name}: ${page(b).join('\n')}`);
  const asks = [nora, mateo].flatMap((b) => b.all('.choice span').map((one) => one.textContent));
  assert.deepEqual(asks.map((words) => words.replace(/^\w+/, '…')), ['… wrote this at the same time as you'], 'one of them is asked, and about what happened');
});

test('the same when it is the lead we have both changed, which can’t be parted before the letter is finished', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Kelvin Two ships').type(' says Nora');
  mateo.pen.at('Kelvin Two ships').type(' says Mateo');
  mateo.pen.at('Kelvin Two launch').begins('´');
  await run(1500);
  mateo.pen.begins('é').ends();
  await run(2500);
  for (const b of [nora, mateo]) for (const who of ['Nora', 'Mateo']) assert.equal(page(b).filter((text) => text.endsWith(`says ${who}`)).length, 1, `${who}’s: ${page(b).join('\n')}`);
});
