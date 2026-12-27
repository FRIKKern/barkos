import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comeIn, lend, until } from './help/lent.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

/** Who is really here. Where others can be, a face is somebody who has the desk open now, and never somebody the content speaks of. What tells the desk so is a stand-in, `company.js`. */

const title = (one) => one.getAttribute('title');
const inBar = (b) => b.all('.menubar .p:not(.leaving)').map(title);
const inWindow = (b, file) => b.win(file).querySelectorAll('.pp .p').filter((one) => !one.classList.contains('leaving')).map(title);
const inRows = (b) => b.all('.tr').filter((row) => row.querySelector('.who')).map((row) => `${row.dataset.market} ${row.querySelector('.who').textContent}`);

test('on a Barkpark nothing tells who is here yet: no faces, no names, and not a word about it', async () => {
  const barkpark = await lend();
  barkpark.company.join = undefined;
  const nora = await comeIn(barkpark, 'nora');
  await comeIn(barkpark, 'mateo', { address: '#write' });
  nora.run(3000);
  assert.deepEqual(inBar(nora), []);
  assert.equal(nora.has('.car') || nora.has('.who'), false);
  assert.doesNotMatch(nora.document.body.textContent, /nobody|no one|alone/i);
});

test('alone on the desk there are no faces at all, and nothing says that nobody is here', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora', { address: '#write' });
  nora.desk.open('markets');
  nora.settle();
  await until(nora, () => nora.desk.here.list?.length === 1, 'it knows who is here');
  assert.deepEqual(inBar(nora), []);
  for (const file of ['launch', 'markets', 'tasks']) assert.deepEqual(inWindow(nora, file), []);
  assert.equal(nora.has('.car') || nora.has('.who') || nora.has('.mk'), false, 'and no cursor on the page or in the table');
  assert.doesNotMatch(nora.document.body.textContent, /nobody|no one|alone/i);
  nora.ask('');
  assert.equal(nora.all('.o').some((one) => /Mateo Cruz|Aiko Mori/.test(one.textContent)), false, 'and ⌘K doesn’t offer to go to them');
  nora.ask('kelvin two');
  assert.doesNotMatch(nora.text('.ans'), /Here now/);
});

test('somebody comes, opens a window, chooses a row, turns to something else, and goes', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora');
  const mateo = await comeIn(barkpark, 'mateo');
  const both = (so, what) => until(nora, () => (mateo.frame(), so()), what);
  await both(() => inBar(nora).join() === 'Mateo Cruz' && inBar(mateo).join() === 'Nora Lind', 'they see each other');
  await both(() => inWindow(nora, 'markets').join() === 'Mateo Cruz', 'his is the table');
  assert.deepEqual(inWindow(nora, 'launch'), []);
  mateo.tap('.tr[data-market="FR"]');
  await both(() => inRows(nora).join() === 'FR M', 'he is in France');
  nora.ask('mateo');
  assert.match(nora.text('.o.on'), /Mateo Cruz ?In Launch markets/);
  nora.key('Enter');
  assert.equal(nora.one('.tr.on').dataset.market, 'FR', 'and there is a way to him');
  mateo.desk.open('launch');
  await both(() => inWindow(nora, 'launch').join() === 'Mateo Cruz' && !inRows(nora).length, 'he has turned to the page');
  nora.settle();
  assert.deepEqual(inWindow(nora, 'markets'), []);
  mateo.window.listeners.get('pagehide').forEach((tell) => tell({}));
  await until(nora, () => !inBar(nora).length, 'he has gone');
  nora.settle();
  assert.equal(nora.all('.p').length, 0);
});

test('when it is no longer known who is here, the faces go, and nothing is said about them', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora');
  await comeIn(barkpark, 'mateo');
  await until(nora, () => inBar(nora).length === 1, 'she sees him');
  barkpark.company.knows(false);
  await until(nora, () => !inBar(nora).length, 'she no longer knows');
  assert.doesNotMatch(nora.document.body.textContent, /nobody|has left/i);
  barkpark.company.knows(true);
  await until(nora, () => inBar(nora).length === 1, 'she sees him again');
});

test('somebody the content doesn’t know has the name of their account', async () => {
  const barkpark = await lend();
  await barkpark.announce(barkpark.store.apply([{ delete: { type: 'osPerson', id: 'mateo' } }]).events);
  const nora = await comeIn(barkpark, 'nora');
  await comeIn(barkpark, 'mateo');
  await until(nora, () => inBar(nora).join() === 'Mateo Cruz', 'she sees him');
  nora.settle();
  nora.ask('mateo');
  assert.match(nora.text('.ans'), /Mateo Cruz/);
});

test('gone back to, a page the browser had put away is loaded anew', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora');
  const { listeners } = nora.window;
  listeners.get('pagehide').forEach((tell) => tell({}));
  nora.desk.here.turnTo('markets', 'FR'); // a hand that was still moving: nobody is told, and nothing breaks
  listeners.get('pageshow').forEach((tell) => tell({ persisted: false }));
  assert.equal(nora.window.reloaded, false);
  listeners.get('pageshow').forEach((tell) => tell({ persisted: true }));
  assert.equal(nora.window.reloaded, true);
});

test('where nobody else can be, the people in the content stand in for them, as before', async () => {
  const b = await open('#write');
  assert.deepEqual(inBar(b), ['Nora Lind', 'Aiko Mori', 'Mateo Cruz', 'Scout, agent']);
  assert.deepEqual(inWindow(b, 'launch'), ['Nora Lind', 'Aiko Mori']);
  assert.ok(b.has('.car') && b.has('.mk'));
  b.desk.open('markets');
  b.settle();
  assert.deepEqual(inRows(b), ['GB M']);
});

test('signing out says goodbye first: the others see her go at once', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await comeIn(barkpark, 'nora'), await comeIn(barkpark, 'mateo')];
  await until(mateo, () => inBar(mateo).join() === 'Nora Lind', 'he sees her');
  nora.click('.lent');
  nora.click(nora.button(/^Sign Out$/, '.menu button'));
  await until(nora, () => nora.window.reloaded, 'she is out');
  await until(mateo, () => !inBar(mateo).length, 'he sees her go');
});

test('she has two tabs, and is there once', async () => {
  const barkpark = await lend();
  const mateo = await comeIn(barkpark, 'mateo');
  const one = await comeIn(barkpark, 'nora');
  await comeIn(barkpark, 'nora', { address: '#write', kept: { ...one.kept, session: undefined } });
  await until(mateo, () => inBar(mateo).join() === 'Nora Lind', 'he sees her');
  assert.equal(barkpark.company.tabs.size, 3);
  assert.deepEqual(inBar(mateo), ['Nora Lind']);
});

test('she leaves the page for the table: what the page still has to say from behind doesn’t bring her back there', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await comeIn(barkpark, 'nora', { address: '#write' }), await comeIn(barkpark, 'mateo')];
  const both = (so, what) => until(nora, () => (mateo.frame(), so()), what);
  new Pen(nora).at('Nora recommends');
  await both(() => [...barkpark.company.tabs].some(({ at }) => at?.file === 'launch' && at.row), 'she is in a line');
  nora.desk.open('markets');
  await both(() => inWindow(mateo, 'markets').join() === 'Nora Lind', 'she has turned to the table');
  const told = [];
  const { at } = nora.store;
  nora.store.at = (place) => (told.push(place?.file), at.call(nora.store, place));
  nora.run(3000);
  assert.deepEqual(told.filter((file) => file !== 'markets'), [], 'from then on she is in the table');
});

test('somebody the content doesn’t know has a colour, and a name that begins with an emoji shows it whole', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora');
  nora.desk.here.list = [{ id: 'newcomer', name: '👩‍🚀 Ada', at: null }];
  for (const tell of nora.desk.here.listeners) tell();
  const face = nora.one('.menubar .p');
  assert.equal(face.textContent, '👩‍🚀');
  assert.match(face.getAttribute('style'), /--c:var\(--newcomer, var\(--scout\)\)/);
});
