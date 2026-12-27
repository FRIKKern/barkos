import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, until } from './help/lent.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

/** Where the others are on the page, where others can be. What tells the desk so is a stand-in, `help/company.js`. A cursor never moves a word, and goes when its person does. */

const page = (b) => b.all('.col [data-para]').map((one) => b.pen.text(one));
const says = (b) => b.text('.win.document .sub');
const cursors = (b) => b.all('.others .car');
const box = (one) => one.getBoundingClientRect();
const places = (b) => b.all('.col [data-para], .live, .decide').map((one) => box(one).top);

/** Whether the one cursor on the page stands after so many letters of the paragraph with these words. */
function standsAt(b, words, offset) {
  const [cursor] = cursors(b);
  if (!cursor) return false;
  const [node, letters] = b.pen.spot(b.pen.para(words), offset);
  const range = b.document.createRange();
  range.setStart(node, letters);
  const [line] = range.getClientRects();
  return Math.abs(box(cursor).left - line.left) < 1 && Math.abs(box(cursor).top - line.top) < 1;
}

async function both() {
  const barkpark = await lend();
  const people = [];
  for (const id of ['nora', 'mateo']) {
    const b = await comeIn(barkpark, id, { address: '#write' });
    people.push(Object.assign(b, { pen: new Pen(b) }));
  }
  const [nora, mateo] = people;
  const wait = (so, what) => until(nora, () => (mateo.frame(), so()), what);
  await wait(() => nora.desk.here.people().length === 1 && mateo.desk.here.people().length === 1, 'they see each other');
  return { barkpark, nora, mateo, wait };
}

test('a cursor with a name comes where the other one is, and no word, line or caret moves for it', async () => {
  const { nora, mateo, wait } = await both();
  nora.pen.at('Nora recommends', 12);
  nora.settle();
  const [before, words, { placed }] = [places(nora), page(nora), nora.pen.selection];
  const markup = nora.all('.col [data-para]').map((one) => one.innerHTML);
  mateo.pen.at('Nora recommends', 20);
  await wait(() => standsAt(nora, 'Nora recommends', 20), 'she sees where he is');
  nora.settle();
  assert.equal(nora.text('.others .car'), 'Mateo');
  assert.deepEqual(places(nora), before);
  assert.deepEqual(page(nora), words);
  assert.deepEqual(nora.all('.col [data-para]').map((one) => one.innerHTML), markup, 'nothing of it is in the words');
  assert.equal(nora.pen.selection.placed, placed);
  mateo.pen.at('Kelvin Two launch', 3);
  await wait(() => standsAt(nora, 'Kelvin Two launch', 3), 'and when he goes somewhere else');
  assert.equal(cursors(nora).length, 1);
});

test('it goes with what he writes, and stays by its letters when I write before it', async () => {
  const { nora, mateo, wait } = await both();
  mateo.pen.at('Nora recommends', 15);
  await wait(() => standsAt(nora, 'Nora recommends', 15), 'she sees where he is');
  mateo.pen.type(' warmly');
  await wait(() => page(nora).some((text) => text.startsWith('Nora recommends warmly')), 'his words come');
  nora.settle();
  assert.ok(standsAt(nora, 'Nora recommends warmly', 22), 'and the cursor with them, in the same moment');
  nora.pen.at('Nora recommends', 0).type('Yes: ');
  nora.settle();
  assert.ok(standsAt(nora, 'Yes: Nora recommends', 27), 'at once, before anything is saved');
  nora.pen.at('Nora recommends', 27).type('!');
  nora.settle();
  assert.ok(standsAt(nora, 'Yes: Nora recommends', 27), 'what I write right at it comes after it');
  await wait(() => says(nora) === 'Saved' && page(mateo).some((text) => text.startsWith('Yes: Nora recommends warmly!')), 'it is saved');
  nora.pen.at('Kelvin Two ships').enter().type('A line more.');
  nora.settle();
  assert.ok(standsAt(nora, 'Yes: Nora recommends', 27), 'and a new line above takes it along');
});

test('letters of his that I haven’t got are not counted in mine: the cursor waits for them', async () => {
  const { barkpark, nora, mateo, wait } = await both();
  mateo.pen.at('Nora recommends', 4);
  await wait(() => standsAt(nora, 'Nora recommends', 4), 'she sees where he is');
  let tell;
  const told = new Promise((go) => (tell = go));
  barkpark.between = () => told; // the words are slow, and the place is not
  mateo.pen.type(' really');
  for (let i = 0; i < 260; i++) {
    for (const b of [nora, mateo]) b.frame();
    await new Promise((go) => setTimeout(go, 3));
  }
  assert.equal(page(nora).some((text) => text.includes('really')), false);
  assert.ok(standsAt(nora, 'Nora recommends', 4), 'and not seven letters into words he isn’t at');
  tell();
  await wait(() => page(nora).some((text) => text.startsWith('Nora really')), 'the words come');
  await wait(() => standsAt(nora, 'Nora really', 11), 'and the cursor is where he is');
});

test('it goes when he leaves the text, turns to another window, or leaves the desk', async () => {
  const { barkpark, nora, mateo, wait } = await both();
  const comes = async () => {
    mateo.pen.at('Nora recommends');
    await wait(() => cursors(nora).length === 1, 'he is on the page');
  };
  const goes = async (what) => {
    await wait(() => cursors(nora).length === 0, what);
    assert.equal(nora.has('.others .car'), false);
  };
  await comes();
  mateo.document.activeElement.blur();
  await goes('he has left the text');
  await comes();
  mateo.desk.open('tasks');
  await goes('he is in another window');
  mateo.desk.open('launch');
  await comes();
  mateo.window.listeners.get('pagehide').forEach((tell) => tell({}));
  await goes('he has left');
  const back = await again(barkpark, mateo);
  back.pen = new Pen(back);
  back.pen.at('Nora recommends');
  await until(nora, () => (back.frame(), cursors(nora).length === 1), 'he is back');
  barkpark.company.knows(false);
  await until(nora, () => cursors(nora).length === 0, 'nobody knows any more');
});

test('a line that is taken away takes the cursor with it', async () => {
  const { nora, mateo, wait } = await both();
  mateo.pen.at('Nora recommends', 4);
  await wait(() => cursors(nora).length === 1, 'she sees him');
  nora.pen.choose(['Nora recommends', 0], ['Nora recommends', 109]).erase().erase();
  nora.settle();
  assert.equal(cursors(nora).length, 0);
});

test('the name is there when he comes to a new place, and then it is out of the way', async () => {
  const { nora, mateo, wait } = await both();
  const name = () => nora.light(nora.one('.others .tag'));
  mateo.pen.at('Nora recommends', 4);
  await wait(() => cursors(nora).length === 1, 'she sees him');
  nora.run(300);
  assert.equal(name(), 1);
  nora.run(3000);
  assert.equal(name(), 0);
  assert.equal(nora.light(cursors(nora)[0]), 1, 'the cursor itself stays');
  mateo.pen.at('Kelvin Two ships', 4);
  await wait(() => standsAt(nora, 'Kelvin Two ships', 4), 'he goes on');
  nora.run(200);
  assert.equal(name(), 1);
});

test('however fast he goes, his place is told seldom, and the last one is always told', async () => {
  const { nora, mateo, wait } = await both();
  let told = 0;
  const { at } = mateo.store;
  mateo.store.at = (where) => ((told += 1), at.call(mateo.store, where));
  mateo.pen.at('Nora recommends', 0);
  await wait(() => standsAt(nora, 'Nora recommends', 0), 'she sees where he is');
  assert.ok(told > 0);
  told = 0;
  for (let i = 1; i <= 60; i++) {
    mateo.pen.at('Nora recommends', i);
    mateo.run(50); // three seconds in all
    await new Promise((go) => setTimeout(go, 3));
  }
  assert.ok(told > 0 && told <= 4, `told ${told} times in three seconds`);
  await wait(() => standsAt(nora, 'Nora recommends', 60), 'where he stopped');
});

test('⌘K brings me to where he is on a long page', async () => {
  const { nora, mateo, wait } = await both();
  mateo.pen.at('Nora recommends').enter();
  for (let i = 0; i < 30; i++) mateo.pen.type(`Line ${i}`).enter();
  await wait(() => page(nora).some((text) => text === 'Line 29'), 'his lines');
  mateo.pen.at('Line 27');
  await wait(() => standsAt(nora, 'Line 27', 7), 'where he is');
  const { height } = box(nora.one('.page'));
  assert.ok(box(cursors(nora)[0]).top > box(nora.one('.page')).top + height, 'it is far below');
  nora.ask('mateo');
  nora.key('Enter');
  const seen = box(cursors(nora)[0]).top - box(nora.one('.page')).top;
  assert.ok(seen > 0 && seen < height, `${seen} px into ${height}`);
});

test('where nobody else can be, there is no layer at all', async () => {
  const b = await open('#write');
  assert.equal(b.has('.others'), false);
});
