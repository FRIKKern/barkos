import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, until } from './help/lent.js';
import { Pen } from './stand-in/pen.js';

/** A page can hold something the desk didn't write, and lack something it did. Nobody's words go because of it, and no desk stays shut. */

const sit = (b) => Object.assign(b, { pen: new Pen(b) });
const come = async (barkpark, id, how) => sit(await comeIn(barkpark, id, { address: '#write', ...how }));
const page = (b) => b.all('.col [data-para]').map((one) => b.pen.text(one));
const has = (b, words) => page(b).some((text) => text.includes(words));
const says = (b) => b.text('.win.document .sub');
const saved = (b) => until(b, () => says(b) === 'Saved', 'it is saved');
const tool = (barkpark, mutation) => barkpark.announce(barkpark.store.apply([mutation]).events);
const lineOf = (barkpark, words) => barkpark.store.list('osPassage').find(({ text }) => text.includes(words));
const takes = (barkpark, words) => tool(barkpark, { delete: { type: 'osPassage', id: lineOf(barkpark, words)._id } });
const later = async (barkpark, b) => sit(await again(barkpark, b));

test('a line is taken away with another tool while she has the page open: it goes, and what she writes elsewhere is saved', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  nora.pen.at('Nora recommends').enter().type('A line of hers.');
  await saved(nora);
  nora.pen.at('Kelvin Two ships');
  await takes(barkpark, 'A line of hers.');
  await until(nora, () => !has(nora, 'A line of hers.'), 'it is gone from her screen');
  nora.pen.type(' More.');
  await saved(nora);
  assert.ok(has(await later(barkpark, nora), ' More.'));
});

test('she is writing in it: it stays with everything she wrote, for the others too, and when the page is loaded again', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  nora.pen.at('Nora recommends').enter().type('A line of hers.');
  await saved(nora);
  nora.pen.type(' And');
  await takes(barkpark, 'A line of hers.');
  nora.pen.type(' more.');
  await saved(nora);
  await until(mateo, () => has(mateo, 'A line of hers. And more.'), 'Mateo has it');
  assert.ok(has(await later(barkpark, nora), 'A line of hers. And more.'));
});

test('she writes in it without a net, and it is taken away meanwhile: her line is there when the net is back, and after a reload', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  nora.pen.at('Nora recommends').enter().type('A line of hers.');
  await saved(nora);
  nora.net.pull();
  await until(nora, () => nora.store.state === 'offline', 'the net is gone');
  nora.pen.type(' Offline.');
  await takes(barkpark, 'A line of hers.');
  nora.net.cut = false;
  const loaded = await later(barkpark, nora);
  assert.ok(has(loaded, 'A line of hers. Offline.'));
  await saved(loaded);
  assert.ok(has(await later(barkpark, loaded), 'A line of hers. Offline.'));
});

test('it was one of the content’s sentences, and she has written over it: it says what the content says again, or what she is writing', async () => {
  for (const isWriting of [false, true]) {
    const barkpark = await lend();
    const nora = await come(barkpark, 'nora');
    nora.pen.at('Nora recommends').type(' Hers.');
    await saved(nora);
    if (isWriting) nora.pen.type(' Still');
    await takes(barkpark, ' Hers.');
    if (isWriting) nora.pen.type(' writing.');
    await until(nora, () => has(nora, ' Hers.') === isWriting && says(nora) === 'Saved', 'it has settled');
    const loaded = await later(barkpark, nora);
    assert.deepEqual([has(loaded, 'Nora recommends'), has(loaded, ' writing.')], [true, isWriting]);
  }
});

test('she joins the next line to one that has just been taken away: both stand', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  nora.pen.at('Nora recommends').enter().type('A first line.').enter().type('A second.');
  await saved(nora);
  nora.pen.at('A second.', 0).erase();
  await takes(barkpark, 'A first line.');
  await saved(nora);
  assert.ok(has(await later(barkpark, nora), 'A first line.A second.'));
});

const passage = (id, more) => ({ create: { _type: 'osPassage', _id: id, page: 'launch', place: 8.1e6, kind: 'p', from: '', text: `Another tool wrote ${id}.`, gone: false, ...more } });

test('a passage of a kind we don’t know, also one that means something to the program, is a paragraph like the others', async () => {
  const barkpark = await lend();
  for (const kind of ['constructor', 'toString', '__proto__', 'quote']) await tool(barkpark, passage(`one-${kind}`, { kind }));
  const nora = await come(barkpark, 'nora');
  assert.equal(page(nora).filter((text) => text.startsWith('Another tool wrote one-')).length, 4);
});

test('a passage called the same as a field of the page: both are there, and both can be written in', async () => {
  const barkpark = await lend();
  const { title, lead, stand } = barkpark.store.read('osPage', 'launch');
  const ids = ['title', 'lead', 'headline'];
  for (const id of ids) await tool(barkpark, passage(id));
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  for (const words of [title, lead, stand, ...ids.map((id) => `Another tool wrote ${id}.`)]) {
    assert.equal(page(nora).filter((text) => text === words).length, 1, words);
    nora.pen.at(words).type('!');
    await saved(nora);
  }
  await until(mateo, () => ids.every((id) => has(mateo, `Another tool wrote ${id}.!`)), 'Mateo has it all');
  assert.deepEqual(page(mateo), page(nora));
  for (const words of [title, lead, stand]) assert.ok(page(mateo).includes(`${words}!`), words);
  assert.deepEqual(page(await later(barkpark, nora)), page(mateo));
});
