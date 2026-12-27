import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, until } from './help/lent.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

/** A paragraph is on this page, or it is not, whatever tool took it away. The words that are being written in it stay, are saved where they can be read, and hold nothing else back. */

const sit = (b) => Object.assign(b, { pen: new Pen(b) });
const come = async (barkpark, id, how) => sit(await comeIn(barkpark, id, { address: '#write', ...how }));
const later = async (barkpark, b) => sit(await again(barkpark, b));
const page = (b) => b.all('.col [data-para]').map((one) => b.pen.text(one));
const times = (b, words) => page(b).join('\n').split(words).length - 1;
const says = (b) => b.text('.win.document .sub');
const saved = (b) => until(b, () => says(b) === 'Saved', `it is saved, and not “${says(b)}”`);
const tool = (barkpark, ...mutations) => barkpark.announce(barkpark.store.apply(mutations).events);
const lineOf = (barkpark, words) => barkpark.store.list('osPassage').find(({ text }) => text.includes(words));
const puts = (barkpark, words, set) => tool(barkpark, { patch: { type: 'osPassage', id: lineOf(barkpark, words)._id, set } });
const pass = async (people, ms, step = 40) => {
  for (let t = 0; t < ms; t += step) {
    for (const b of people) b.run(step);
    await new Promise((go) => setTimeout(go, 3));
  }
};
/** Until all of them have these words, and nobody has anything left to save. */
const have = async (people, words) => {
  for (const b of people) await until(b, () => (people.forEach((one) => one.frame()), times(b, words) && people.every((one) => says(one) !== 'Saving')), `“${words}” for everybody`);
};
/** Nora has a line of her own, saved, and Mateo has it on his screen. */
async function both() {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  nora.pen.at('Nora recommends').enter().type('A line of hers.');
  await saved(nora);
  await until(mateo, () => times(mateo, 'A line of hers.'), 'Mateo has it');
  return { barkpark, nora, mateo };
}
const TAKEN = { 'is taken off every page': { page: '' }, 'is moved to another page': { page: 'another' } };

for (const [what, set] of Object.entries(TAKEN)) {
  test(`a line ${what} while nobody writes in it: it leaves every screen`, async () => {
    const { barkpark, nora, mateo } = await both();
    await puts(barkpark, 'A line of hers.', set);
    for (const b of [nora, mateo]) await until(b, () => !times(b, 'A line of hers.'), 'it is gone');
    assert.equal(times(await later(barkpark, nora), 'A line of hers.'), 0);
  });

  test(`a line ${what} while both write in it: all of it stands once, in one line, for both and for whoever comes later`, async () => {
    const { barkpark, nora, mateo } = await both();
    nora.pen.at('A line of hers.').type(' And more.');
    mateo.pen.at('A line of hers.', 0).type('Mateo first. ');
    await puts(barkpark, 'A line of hers.', set);
    await pass([nora, mateo], 1500);
    await have([nora, mateo], 'Mateo first. A line of hers. And more.');
    for (const b of [nora, mateo, await come(barkpark, 'nora')]) assert.equal(times(b, 'Mateo first. A line of hers. And more.'), 1, page(b).join('\n'));
    assert.deepEqual([nora, mateo].map((b) => [says(b), b.has('.choice')]), [['Saved', false], ['Saved', false]]);
    nora.pen.undo();
    await until(mateo, () => (nora.frame(), !times(mateo, ' And more.')), '⌘Z still knows what is hers');
    assert.equal(times(mateo, 'Mateo first. A line of hers.'), 1);
  });

  test(`a sentence of the content that she has written over ${what}: it says what the content says, and can be written over again`, async () => {
    const barkpark = await lend();
    const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
    nora.pen.at('Nora recommends').type(' Hers.');
    await saved(nora);
    await puts(barkpark, ' Hers.', set);
    await until(nora, () => !times(nora, ' Hers.'), 'it says what the content says');
    nora.pen.at('Nora recommends').type(' Once more.');
    await until(mateo, () => (nora.frame(), times(mateo, ' Once more.')), 'Mateo has it');
    for (const b of [nora, mateo, await later(barkpark, nora)]) assert.deepEqual([times(b, 'Nora recommends'), times(b, ' Once more.')], [1, 1]);
  });
}

test('it is moved to another page, goes on here as a new one, and is then taken off the other page too: what stands here still stands', async () => {
  const { barkpark, nora, mateo } = await both();
  const { _id: id } = lineOf(barkpark, 'A line of hers.');
  nora.pen.type(' And more.');
  await tool(barkpark, { patch: { type: 'osPassage', id, set: { page: 'another' } } });
  await until(mateo, () => (nora.frame(), times(mateo, ' And more.')), 'it goes on here');
  await tool(barkpark, { patch: { type: 'osPassage', id, set: { page: '' } } });
  await pass([nora, mateo], 1000);
  nora.pen.type(' Still.');
  await have([nora, mateo], ' Still.');
  for (const b of [nora, mateo, await later(barkpark, nora)]) assert.equal(times(b, 'A line of hers. And more. Still.'), 1);
});

test('what is on another page is not touched, whatever she goes on writing here', async () => {
  const { barkpark, nora } = await both();
  await puts(barkpark, 'A line of hers.', { page: 'another' });
  nora.pen.type(' And more.');
  await saved(nora);
  await have([nora], ' And more.');
  const there = barkpark.store.list('osPassage').filter(({ page: on }) => on === 'another');
  assert.deepEqual(there.map(({ text }) => text), ['A line of hers.']);
});

test('she is saving just as it is taken off the page, and hasn’t heard of it: she isn’t told that it is saved where nobody reads it', async () => {
  for (const set of Object.values(TAKEN)) {
    const { barkpark, nora, mateo } = await both();
    let tell;
    barkpark.between = () => new Promise((go) => (tell = go));
    puts(barkpark, 'A line of hers.', set);
    const { saves } = barkpark;
    nora.pen.type(' And more.');
    await until(nora, () => barkpark.saves > saves, 'she has sent hers');
    barkpark.between = null;
    tell();
    await pass([nora, mateo], 1500);
    await have([nora, mateo], 'A line of hers. And more.');
    assert.deepEqual([says(nora), times(nora, 'A line of hers. And more.'), times(mateo, 'A line of hers. And more.')], ['Saved', 1, 1]);
  }
});

test('she has written in it without a net, and loads the page again after it was moved: her words are there, and saved', async () => {
  const { barkpark, nora, mateo } = await both();
  nora.net.pull();
  nora.pen.type(' Offline.');
  await until(nora, () => /^Kept/.test(says(nora)), 'it is kept');
  await puts(barkpark, 'A line of hers.', { page: 'another' });
  nora.net.cut = false;
  const back = await later(barkpark, nora);
  await until(back, () => says(back) === 'Saved', 'it is saved');
  await until(mateo, () => times(mateo, 'A line of hers. Offline.') === 1, 'Mateo has it');
});

for (const type of ['osPage', 'osFile'])
  test(`the page is taken away while they have it open${type === 'osFile' ? ', or only what leads to it' : ''}: the title bar says so, and never “Saved”`, async () => {
    const { barkpark, nora, mateo } = await both();
    const { _id, _type, ...was } = barkpark.store.read(type, 'launch');
    await tool(barkpark, { delete: { type, id: 'launch' } });
    for (const b of [mateo, nora]) await until(b, () => /^The page is gone/.test(says(b)), 'they are told, though they haven’t written anything since');
    const heard = new Set();
    for (const words of [' More.', ' And more.', ' And still more.']) {
      nora.pen.at('A line of hers.').into(nora.all('.col [data-para]').find((one) => nora.pen.text(one).startsWith('A line of hers.'))).type(words);
      for (let i = 0; i < 30; i++) (await pass([nora], 40), heard.add(says(nora)));
    }
    nora.pen.at('Kelvin Two launch').type(', soon');
    await pass([nora], 1000);
    assert.deepEqual([...heard], ['The page is gone. What you write is kept']);
    await until(nora, () => lineOf(barkpark, 'A line of hers.').text === 'A line of hers. More. And more. And still more.', 'it is kept where it outlives this browser');
    await tool(barkpark, { create: { _type: type, _id: 'launch', ...Object.fromEntries(Object.entries(was).filter(([field]) => !field.startsWith('_'))) } });
    await until(nora, () => says(nora) === 'Saved', 'the page is back');
    await until(mateo, () => times(mateo, 'Kelvin Two launch, soon') && times(mateo, 'And still more.'), 'and has all she wrote meanwhile');
  });

test('the page is gone when she loads it again: it says so, and that her title is kept in this browser', async () => {
  const { barkpark, nora } = await both();
  await tool(barkpark, { delete: { type: 'osPage', id: 'launch' } });
  await until(nora, () => /^The page is gone/.test(says(nora)), 'she is told');
  nora.pen.at('Kelvin Two launch').type(', soon');
  await pass([nora], 1000);
  const back = await again(barkpark, nora);
  assert.equal(back.text('.win.document .app'), 'The page is gone. What you wrote there last is kept in this browser');
});

test('one paragraph can’t be saved, ever: everything else gets out, before and after a reload, and it is asked about seldom', async () => {
  for (const no of [() => new No(413, 'too_large', 'too much'), () => new No(422, 'field_conflict', 'somebody was first', { fields: ['text'], index: 1, actual: 'none' })]) {
    const { barkpark, nora, mateo } = await both();
    const { judge } = barkpark;
    let asked = 0;
    barkpark.judge = (body, person) => {
      if (!JSON.stringify(body).includes('NEVER')) return judge.call(barkpark, body, person);
      asked += 1;
      const { status, code, message, details } = no();
      return { status, body: { error: { code, message, details } } };
    };
    nora.pen.type(' NEVER.').enter().type('Beside it.');
    nora.pen.at('Kelvin Two ships').type(' Elsewhere.');
    for (const words of ['Beside it.', ' Elsewhere.']) await until(mateo, () => (nora.frame(), times(mateo, words) === 1), words);
    await pass([nora], 4000);
    await until(nora, () => /^Not saved\. .{10,}/.test(says(nora)), 'she is told that something isn’t');
    const before = asked;
    nora.pen.at('Beside it.');
    for (let i = 0; i < 30; i++) (nora.pen.type(` ${i}`), await pass([nora], 2000, 200));
    assert.ok(asked - before <= 8, `${asked - before} times in a minute`);
    await until(mateo, () => times(mateo, ' 28 29'), 'what she wrote all that time');
    const back = await later(barkpark, nora);
    back.pen.at('Kelvin Two launch').type(', soon');
    await until(mateo, () => (back.frame(), times(mateo, 'Kelvin Two launch, soon') === 1), 'and what she wrote after the reload');
    assert.equal(times(back, ' NEVER.'), 1, 'and it still stands on her screen');
  }
});
