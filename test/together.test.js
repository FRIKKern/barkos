import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { open } from './stand-in/browser.js';

/** Two people who do something to the same thing at once: nobody's work is written over in silence. */

async function two(scene = '#desk') {
  const place = new Place({ docs: kelvin() });
  const nora = await open(scene, { place, person: { id: 'nora', name: 'Nora Lind' } });
  const mateo = await open(scene, { place, person: { id: 'mateo', name: 'Mateo Cruz' } });
  /** Until what was done has reached both, and nothing moves. */
  const rest = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((go) => setTimeout(go, 3));
      for (const b of [nora, mateo]) b.settle();
    }
  };
  return { place, nora, mateo, rest, units: () => place.docs.get('market GB').stock };
}
const stock = (b, id = 'GB') => b.text(`.tr[data-market="${id}"] [data-stock-now]`);
const openCell = (b, id = 'GB') => b.double(`.tr[data-market="${id}"] [data-stock]`);
const save = (b, number) => (b.write('.rows input', String(number)), b.key('Enter'));
const question = (b) => b.text('.note.asks span');
const choose = (b, words) => b.click(b.button(words, '.note.asks button'));

for (const [choice, stands] of [[/^Keep 7,500$/, 7500], [/^Use 6,300$/, 6300]])
  test(`a number somebody else changed while you wrote: you see both, and choose (${stands})`, async () => {
    const { nora, mateo, rest, units } = await two();
    openCell(nora);
    openCell(mateo);
    save(mateo, 7500);
    await rest();
    assert.ok(nora.has('.rows input'), 'Nora is still writing');
    save(nora, 6300);
    await rest();
    assert.equal(units(), 7500, 'what was there first stands until somebody chooses');
    assert.equal(stock(nora), '7,500');
    assert.equal(question(nora), 'Mateo changed the United Kingdom to 7,500 while you wrote 6,300.');
    assert.equal(nora.all('.note').length, 1, 'and nothing says that hers was saved');
    assert.equal(mateo.has('.note.asks'), false, 'Mateo has nothing to answer');
    openCell(nora, 'IT');
    save(nora, 2500);
    await rest();
    assert.ok(nora.has('.note.asks'), 'it waits for an answer, whatever else is done');
    assert.match(nora.text('.note:not(.asks)'), /Italy changed from 2,400 to 2,500/);
    choose(nora, choice);
    await rest();
    assert.equal(units(), stands);
    for (const b of [nora, mateo]) assert.equal(b.desk.content.one('market', 'GB').stock, stands);
    assert.equal(nora.has('.note.asks'), false);
  });

test('what is done carries the name of whoever did it, and not of whoever was asked to', async () => {
  const { place, nora, mateo, rest } = await two('#write');
  const row = (b) => b.all('.tk1').find((one) => /Approve the still/.test(one.textContent));
  const name = (b) => row(b).querySelector('.ow').textContent;
  assert.deepEqual([name(nora), name(mateo)], ['Aiko', 'Aiko']);
  nora.tap(row(nora));
  await rest();
  assert.equal(nora.text('.under'), 'Approved by you');
  assert.equal(mateo.text('.under'), 'Approved by Nora');
  assert.deepEqual([name(nora), name(mateo)], ['You', 'Nora']);
  mateo.tap(row(mateo));
  await rest();
  assert.match(nora.text('.under'), /^Waiting for Aiko/);
  mateo.command('z');
  await rest();
  assert.equal(mateo.text('.under'), 'Approved by Nora', 'what Mateo took back was only his own');
  place.changes.clear();
  const later = await open('#write', { place, person: { id: 'mateo', name: 'Mateo Cruz' } });
  assert.equal(later.text('.under'), 'Approved', 'and when nobody knows any more, nobody is named');
  assert.equal(name(later), 'Aiko');
});

test('while you think, the other number changes again: you see that, and choose on top of what you see', async () => {
  const { nora, mateo, rest, units } = await two();
  openCell(nora);
  openCell(mateo);
  save(mateo, 7500);
  await rest();
  save(nora, 6300);
  await rest();
  openCell(mateo);
  save(mateo, 7600);
  await rest();
  assert.equal(question(nora), 'Mateo changed the United Kingdom to 7,600 while you wrote 6,300.');
  choose(nora, /^Use 6,300$/);
  await rest();
  assert.equal(units(), 6300);
  assert.equal(nora.has('.note.asks') || mateo.has('.note.asks'), false);
});

test('two questions come one after the other, and the first says that there is one more', async () => {
  const { nora, mateo, rest, place } = await two();
  for (const [id, his, hers] of [['GB', 7500, 6300], ['IT', 2600, 2500]]) {
    openCell(nora, id);
    openCell(mateo, id);
    save(mateo, his);
    await rest();
    save(nora, hers);
    await rest();
  }
  assert.equal(nora.all('.note.asks').length, 1);
  assert.match(nora.text('.note.asks'), /United Kingdom to 7,500 while you wrote 6,300\. ?1 more/);
  choose(nora, /^Keep 7,500$/);
  assert.equal(nora.text('.note.asks span'), 'Mateo changed Italy to 2,600 while you wrote 2,500.');
  assert.doesNotMatch(nora.text('.note.asks'), /more/);
  choose(nora, /^Use 2,500$/);
  await rest();
  assert.equal(place.docs.get('market IT').stock, 2500);
  assert.equal(nora.has('.note.asks'), false);
});

test('a number that is refused while another question waits is never said to have been saved', async () => {
  const { nora, mateo, rest } = await two();
  const write = async (id, his, hers) => {
    openCell(nora, id);
    openCell(mateo, id);
    save(mateo, his);
    await rest();
    save(nora, hers);
  };
  await write('GB', 7500, 6300);
  await rest();
  assert.match(question(nora), /the United Kingdom/);
  await write('IT', 2600, 2500);
  assert.match(nora.text('.note:not(.asks)'), /Italy changed from 2,400 to 2,500/, 'until the answer comes');
  await rest();
  assert.equal(stock(nora, 'IT'), '2,600', 'his stands');
  assert.equal(nora.all('.note:not(.asks)').length, 0, 'so nothing says that hers was saved');
  choose(nora, /^Keep 7,500$/);
  await rest();
  assert.match(question(nora), /Mateo changed Italy to 2,600 while you wrote 2,500/, 'and she is asked about it');
});

test('a number written over somebody’s units is a clash too', async () => {
  const { nora, mateo, rest, units } = await two();
  openCell(nora);
  mateo.ask('uk');
  mateo.settle();
  mateo.press('Enter', { metaKey: true });
  await rest();
  save(nora, 6300);
  await rest();
  assert.equal(units(), 7900);
  assert.match(question(nora), /Mateo changed the United Kingdom to 7,900 while you wrote 6,300/);
});

test('two people who share the same window with two others have both shared it', async () => {
  const { place, nora, mateo, rest } = await two();
  for (const b of [nora, mateo]) b.click(b.button(/^Share$/, '[data-file="markets"] button'));
  mateo.ask('priya');
  mateo.key('Enter');
  await rest();
  nora.ask('aiko');
  nora.key('Enter');
  await rest();
  assert.deepEqual(place.docs.get('file markets').people, ['mateo', 'scout', 'priya', 'aiko']);
  assert.equal(nora.has('.note.asks'), false, 'there is nothing to choose between');
});

test('two people who move the units at once have moved them once, and take them back once', async () => {
  const { nora, mateo, rest, units } = await two('#write');
  for (const b of [nora, mateo]) b.tap(b.button(/^Move 1,700/, '.decide button'));
  await rest();
  assert.equal(units(), 7900);
  assert.equal(question(mateo), 'Nora moved the units before you.');
  assert.match(mateo.text('.decide'), /Decided by Nora, 14:20/);
  choose(mateo, /Fine/);
  for (const b of [nora, mateo]) b.tap(b.button(/^Undo/, '.decide button'));
  await rest();
  assert.equal(units(), 6200);
  for (const b of [nora, mateo]) assert.match(b.text('.decide'), /^Move 1,700 units/);
});

test('two different decisions at once: the first stands, and the other can open it again', async () => {
  const { nora, mateo, rest, units } = await two('#write');
  nora.tap(nora.button(/^Move 1,700/, '.decide button'));
  mateo.tap(mateo.button(/^Tell customers/, '.decide button'));
  await rest();
  assert.equal(units(), 7900);
  assert.equal(question(mateo), 'Nora moved the units before you chose to tell customers.');
  assert.match(mateo.text('.page'), /We moved 1,700 units/);
  choose(mateo, /^Open it again$/);
  await rest();
  assert.equal(units(), 6200);
  mateo.tap(mateo.button(/^Tell customers/, '.decide button'));
  await rest();
  assert.match(nora.text('.decide'), /Decided by Mateo/);
});

test('what somebody has done again after you is theirs, though it looks like yours: undo asks', async () => {
  const { nora, mateo, rest } = await two('#write');
  const row = (b) => b.all('.tk1').find((one) => /press list/.test(one.textContent));
  const tick = async (b) => (b.tap(row(b)), await rest());
  const isDone = (b) => row(b).classList.contains('done');
  await tick(mateo);
  await tick(nora);
  nora.command('z');
  await rest();
  mateo.command('z');
  await rest();
  assert.equal(isDone(nora), false, 'Nora has taken hers back, so it is his again, and goes without a question');

  await tick(mateo);
  await tick(nora);
  await tick(nora);
  mateo.command('z');
  await rest();
  assert.ok(isDone(nora) && isDone(mateo), 'Nora’s tick stands');
  assert.equal(question(mateo), 'Nora ticked “Write to the press list” after you. Undo would open it again.');
  assert.equal(nora.has('.note.asks'), false);
  choose(mateo, /^Open it$/);
  await rest();
  assert.equal(isDone(nora), false);
});

test('what somebody has changed after you isn’t taken back in silence either', async () => {
  const { nora, mateo, rest, units } = await two();
  openCell(nora);
  save(nora, 6300);
  await rest();
  openCell(mateo);
  save(mateo, 7500);
  await rest();
  nora.command('z');
  await rest();
  assert.equal(units(), 7500);
  assert.equal(question(nora), 'Mateo changed the United Kingdom to 7,500 after you. Undo would bring back 6,200.');
  choose(nora, /^Use 6,200$/);
  await rest();
  assert.equal(units(), 6200);
});

test('your own changes in quick succession are no clash', async () => {
  const { nora, rest, units } = await two();
  openCell(nora);
  save(nora, 6300);
  openCell(nora);
  await rest();
  save(nora, 6400);
  await rest();
  assert.equal(units(), 6400);
  assert.equal(nora.has('.note.asks'), false);
  nora.command('z');
  await rest();
  nora.command('z');
  await rest();
  assert.equal(units(), 6200, 'and both can be taken back, one after the other');
});

test('a value that doesn’t say what it is written on top of is never sent', async () => {
  const { nora } = await two();
  assert.throws(() => nora.desk.commit({ label: 'Forgotten', edits: [{ type: 'market', id: 'GB', set: { stock: 1 } }] }), /doesn’t say what it is written on top of/);
});
