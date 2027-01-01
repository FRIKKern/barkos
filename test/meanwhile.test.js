import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, move, set, stock, until } from './help/lent.js';

/** What you do yourself never hides what somebody else has done, and what you have undone never comes back. */

async function both(barkpark) {
  return [await comeIn(barkpark, 'nora'), await comeIn(barkpark, 'mateo')];
}
const isLive = (b) => b.store.state === 'live';
const question = (b) => (b.has('.note.asks') ? b.text('.note.asks span') : '');
/** Long enough for anything that was still on its way. */
async function quiet(...all) {
  for (let i = 0; i < 60; i++) {
    for (const b of all) b.frame();
    await new Promise((go) => setTimeout(go, 3));
  }
}
async function offline(b) {
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'the net is gone');
}
async function online(b) {
  b.net.cut = false;
  await until(b, () => isLive(b), 'the net is back');
}
const undo = (b) => (b.command('z'), b.settle());

test('a number written and undone without a net: what the other wrote meanwhile stands, and nobody is asked anything', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await both(barkpark);
  await offline(nora);
  set(nora, 'GB', 6300);
  undo(nora);
  assert.equal(stock(nora), '6,200');
  set(mateo, 'GB', 7500);
  await until(mateo, () => barkpark.units() === 7500, 'Mateo has saved');
  await online(nora);
  await quiet(nora, mateo);
  assert.equal(barkpark.units(), 7500);
  assert.equal(question(nora), '');
  for (const b of [nora, mateo]) assert.equal(stock(b), '7,500');
});

test('units moved and undone without a net stay where they are, and the other’s decision stands', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await both(barkpark);
  await offline(nora);
  move(nora);
  nora.settle();
  undo(nora);
  const decision = () => barkpark.store.read('osDecision', 'february').state;
  mateo.desk.open('launch');
  mateo.settle();
  mateo.tap(mateo.button(/^Tell customers/, '.decide button'));
  await until(mateo, () => decision() === 'told', 'Mateo has decided');
  await online(nora);
  await quiet(nora, mateo);
  assert.equal(barkpark.units(), 6200);
  assert.equal(decision(), 'told');
  assert.equal(question(nora), '');
});

test('your own move on top doesn’t hide that somebody changed the number you were writing', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await both(barkpark);
  nora.double('.tr[data-market="GB"] [data-stock]');
  nora.write('.rows input', '6300');
  set(mateo, 'GB', 7500);
  await until(mateo, () => barkpark.units() === 7500, 'Mateo has saved');
  nora.key('Enter');
  move(nora);
  await until(nora, () => question(nora), 'she is asked');
  await until(nora, () => isLive(nora) && barkpark.units() === 9200, 'her move stands on top of his number');
  await quiet(nora, mateo);
  assert.equal(barkpark.units(), 9200, 'nothing is lost while she thinks');
  assert.equal(question(nora), 'Mateo changed the United Kingdom while you wrote 6,300. It is 9,200 now.');
  nora.click(nora.button(/^Keep 9,200$/, '.note.asks button'));
  await quiet(nora, mateo);
  assert.equal(barkpark.units(), 9200);
});

test('nor does what you did in another window', async () => {
  const barkpark = await lend();
  const [one, mateo] = await both(barkpark);
  const two = await comeIn(barkpark, 'nora');
  two.double('.tr[data-market="GB"] [data-stock]');
  two.write('.rows input', '6300');
  set(mateo, 'GB', 7500);
  await until(one, () => stock(one) === '7,500', 'she sees his number in the first window');
  one.settle();
  move(one);
  await until(one, () => barkpark.units() === 9200, 'and moves the units there');
  await until(two, () => two.desk.content.one('market', 'GB').stock === 9200, 'the second window knows');
  two.key('Enter');
  await until(two, () => question(two), 'she is asked in the second');
  await quiet(one, two, mateo);
  assert.equal(barkpark.units(), 9200);
  assert.equal(question(two), 'Mateo changed the United Kingdom while you wrote 6,300. It is 9,200 now.');
});

test('if only you have been there, in another window, that is what it says, and nobody else is blamed', async () => {
  const barkpark = await lend();
  const [one, mateo] = await both(barkpark);
  const two = await comeIn(barkpark, 'nora');
  set(mateo, 'GB', 7000); // before she began, so it has nothing to do with this
  for (const b of [one, two]) await until(b, () => b.desk.content.one('market', 'GB').stock === 7000, 'she sees that');
  for (const b of [one, two]) b.settle();
  two.double('.tr[data-market="GB"] [data-stock]');
  two.write('.rows input', '6300');
  set(one, 'GB', 7500);
  await until(two, () => two.desk.content.one('market', 'GB').stock === 7500, 'the second window knows');
  two.key('Enter');
  await until(two, () => question(two), 'she is asked');
  assert.equal(question(two), 'You, in another window, changed the United Kingdom to 7,500 while you wrote 6,300.');
  assert.equal(barkpark.units(), 7500);
});

test('a window you gave to somebody can be taken back after another has given it to somebody else', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await both(barkpark);
  const people = () => barkpark.store.read('osFile', 'markets').people;
  const share = (b, name) => {
    b.click(b.button(/^Share$/, '[data-file="markets"] button'));
    b.ask(name);
    b.key('Enter');
  };
  share(nora, 'aiko');
  await until(nora, () => people().includes('aiko'), 'Aiko has it');
  await until(mateo, () => mateo.desk.content.one('file', 'markets').people.includes('aiko'), 'Mateo sees that');
  share(mateo, 'priya');
  await until(mateo, () => people().includes('priya'), 'Priya has it too');
  await until(nora, () => nora.desk.content.one('file', 'markets').people.includes('priya'), 'Nora sees that');
  undo(nora);
  await until(nora, () => !people().includes('aiko'), 'Aiko is out again');
  await quiet(nora, mateo);
  assert.deepEqual(people(), ['mateo', 'scout', 'priya']);
  assert.equal(question(nora), '');
});

test('a question you haven’t answered is still there after a reload, with your number in it, and once answered it is gone', async () => {
  const barkpark = await lend();
  const [first, mateo] = await both(barkpark);
  const kept = (b) => Object.keys(b.kept.local).filter((name) => /waiting/.test(name));
  first.double('.tr[data-market="GB"] [data-stock]');
  first.write('.rows input', '6300');
  set(mateo, 'GB', 7500);
  await until(mateo, () => barkpark.units() === 7500, 'Mateo has saved');
  first.key('Enter');
  await until(first, () => question(first), 'she is asked');
  const asked = question(first);
  const nora = await again(barkpark, first);
  await until(nora, () => question(nora), 'she is asked again');
  assert.equal(question(nora), asked);
  assert.equal(barkpark.units(), 7500);
  nora.click(nora.button(/^Use 6,300$/, '.note.asks button'));
  await until(nora, () => barkpark.units() === 6300 && isLive(nora), 'hers is saved');
  assert.deepEqual(kept(nora), []);
  const last = await again(barkpark, nora);
  await quiet(last, mateo);
  assert.equal(question(last), '');
});

test('what settles itself leaves nothing behind to be asked about after a reload', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await both(barkpark);
  const share = (b, name) => {
    b.click(b.button(/^Share$/, '[data-file="markets"] button'));
    b.ask(name);
    b.key('Enter');
  };
  share(nora, 'aiko');
  share(mateo, 'priya');
  await until(nora, () => ['aiko', 'priya'].every((id) => barkpark.store.read('osFile', 'markets').people.includes(id)), 'both have it');
  await quiet(nora, mateo);
  for (const b of [nora, mateo]) assert.deepEqual(Object.keys(b.kept.local).filter((name) => /waiting/.test(name)), []);
});

test('a question goes away by itself when what stands there is what you wanted', async () => {
  const barkpark = await lend();
  const [nora, mateo] = await both(barkpark);
  nora.double('.tr[data-market="GB"] [data-stock]');
  nora.write('.rows input', '6300');
  set(mateo, 'GB', 7500);
  await until(mateo, () => barkpark.units() === 7500, 'Mateo has saved');
  nora.key('Enter');
  await until(nora, () => question(nora), 'she is asked');
  set(mateo, 'GB', 6300);
  await until(nora, () => !question(nora), 'he writes the same as she did, and there is nothing to ask');
});

test('a question behind another goes away by itself too, and isn’t asked after a reload', async () => {
  const barkpark = await lend();
  const [first, mateo] = await both(barkpark);
  for (const [id, his, hers] of [['GB', 7500, '6300'], ['IT', 2600, '2500']]) {
    first.double(`.tr[data-market="${id}"] [data-stock]`);
    first.write('.rows input', hers);
    set(mateo, id, his);
    await until(mateo, () => barkpark.units(id) === his, 'Mateo has saved');
    first.key('Enter');
    await until(first, () => question(first), 'she is asked');
  }
  const note = (b) => b.text('.note.asks');
  await until(first, () => /1 more/.test(note(first)), 'the other waits behind the first');
  set(mateo, 'IT', 2500);
  await until(first, () => !/more/.test(note(first)), 'he writes the same as she did, and nothing waits behind');
  const nora = await again(barkpark, first);
  await until(nora, () => question(nora), 'the first is asked again');
  assert.doesNotMatch(note(nora), /more/);
  nora.click(nora.button(/^Keep 7,500$/, '.note.asks button'));
  await quiet(nora, mateo);
  assert.equal(nora.has('.note.asks'), false);
});
