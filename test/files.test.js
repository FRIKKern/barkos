import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { again, comeIn, lend, until } from './help/lent.js';
import { sit, two } from './help/pages.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

/** Files shows what is really there, and a page somebody makes is as much theirs as the one that came with the desk. */

/** Files, from the Dock, and the names in it. */
const look = (b) => (b.click(b.button(/^Files/, '.di')), b.all('.win.files .tr .tx').map((one) => one.textContent));
const row = (b, name) => b.all('.win.files .tr').find((one) => one.querySelector('.tx').textContent === name);
const front = (b) => b.desk.windows.front().id;
const hand = (b, id) => new Pen(b, `.win[data-file="${id}"] .page`);
const part = (b, id, name) => b.win(id).querySelector(name)?.textContent;
const words = (b, id) => b.win(id).querySelectorAll('[data-para]').map((one) => one.textContent);

/** A new page, and a name for it. */
function make(b, name) {
  look(b);
  b.click(b.button(/^New Page$/, '.win.files button'));
  const id = front(b);
  return { id, pen: hand(b, id).type(name) };
}

test('Files shows what can be opened and nothing else: one press chooses, two open, and so do the arrows and Enter', async () => {
  const b = await open('#desk', { place: new Place({ docs: kelvin().filter(({ type }) => type !== 'picture') }) });
  b.click(b.button(/^Window$/, '.mi'));
  assert.match(b.text('.menu'), /Tasks ?Files ?BarkBot$/);
  b.key('Escape');
  assert.deepEqual(look(b), ['Launch markets', 'Kelvin Two launch', 'Tasks'], 'the still has only a name now');
  b.click(row(b, 'Tasks'));
  assert.equal(front(b), 'files', 'one press only chooses');
  b.key('ArrowUp');
  assert.equal(b.text('.win.files .tr.on .tx'), 'Kelvin Two launch');
  b.key('Enter');
  assert.equal(front(b), 'launch');
  assert.ok(b.document.activeElement !== hand(b, 'launch').box, 'the launch opens for reading');
  look(b);
  b.double(row(b, 'Tasks'));
  assert.equal(front(b), 'tasks');
});

test('a page made on one desk is seen on the other, both write in it, and after loading again the words are there', async () => {
  const { place, nora, mateo, run } = await two();
  const [page, old] = [place.docs.get('page launch'), words(nora, 'launch')];
  look(mateo);
  const { id, pen } = make(nora, 'Plan');
  await run(1000);
  assert.ok(row(mateo, 'Plan'), 'by the name she has given it');
  assert.equal(part(nora, id, '.title'), 'Plan');
  pen.enter().type('Hers.');
  await run(1000);
  mateo.double(row(mateo, 'Plan'));
  const his = hand(mateo, id);
  assert.ok(mateo.document.activeElement === his.box);
  his.type(' And his.');
  await run(1000);
  for (const see of [() => {}, () => nora.desk.viewAs('aiko'), () => nora.desk.windows.minimise(id), () => nora.desk.open(id)]) {
    see();
    nora.settle();
    assert.deepEqual(words(nora, id), ['Plan', 'Hers. And his.']);
    assert.ok(!nora.win(id).querySelector('.live') && !nora.win(id).querySelector('.decide'), 'nothing stands on it but what they have written');
  }
  const later = await sit(place, 'nora', 'Nora Lind');
  look(later);
  later.double(row(later, 'Plan'));
  assert.deepEqual(words(later, id), ['Plan', 'Hers. And his.']);
  assert.equal(place.docs.get('page launch'), page, 'the page from before is untouched');
  assert.deepEqual([words(nora, 'launch'), words(later, 'launch')], [old, old]);
  later.desk.open('launch');
  later.pen.at('Kelvin Two launch');
  later.fire(hand(later, id).box, 'input', { isComposing: true });
  assert.equal(later.desk.windows.get(id).work.writing.canUndo, false, 'a late input never reads the other title');
});

test('undo in one page never touches another, and on the desk it takes no page away', async () => {
  const { nora, run } = await two();
  const [alpha, beta] = [make(nora, 'Alpha'), make(nora, 'Beta')];
  for (const { id, pen } of [alpha, beta]) {
    nora.desk.open(id);
    pen.at(id === alpha.id ? 'Alpha' : 'Beta').enter().type('Some words.');
    await run(1000);
  }
  beta.pen.undo().undo();
  await run(1000);
  assert.doesNotMatch(words(nora, beta.id).join(), /Some words/);
  assert.deepEqual(words(nora, alpha.id), ['Alpha', 'Some words.']);
  look(nora);
  assert.ok(!nora.desk.lastDone(), 'somebody else may have written in them by now');
  nora.command('z');
  assert.equal(look(nora).length, 6);
});

test('the browser’s Undo and Redo follow the keys when the last words were written on the page behind', async () => {
  const b = await open();
  const first = make(b, 'Orchard');
  first.pen.enter().type('Apples');
  const last = make(b, 'Grove');
  b.desk.open(first.id);
  first.pen.at('Apples');
  b.document.turns('undo');
  assert.ok(b.document.activeElement === first.pen.box);
  assert.deepEqual(words(b, last.id), ['Grove']);
  assert.deepEqual(words(b, first.id), ['Orchard', '']);
  assert.ok(b.fire(last.pen.box, 'beforeinput', { inputType: 'historyRedo' }).prevented);
  assert.deepEqual(words(b, first.id), ['Orchard', 'Apples']);
  assert.deepEqual(words(b, last.id), ['Grove']);
});

test('on a Barkpark it is saved there, and what the net kept back is on the same page when she loads it again', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await comeIn(barkpark, 'nora'), await comeIn(barkpark, 'mateo')];
  look(mateo);
  const { id, pen } = make(nora, 'Plan');
  pen.enter().type('Hers.');
  await until(nora, () => part(nora, id, '.sub') === 'Saved', 'it is saved');
  await until(mateo, () => row(mateo, 'Plan'), 'Mateo sees it');
  mateo.double(row(mateo, 'Plan'));
  nora.net.pull();
  pen.type(' And more.');
  await until(nora, () => /^Kept/.test(part(nora, id, '.sub')), 'it is kept');
  nora.net.cut = false;
  const later = await again(barkpark, nora);
  look(later);
  later.double(row(later, 'Plan'));
  const isWhole = (b) => words(b, id).join() === 'Plan,Hers. And more.';
  await until(later, () => isWhole(later) && part(later, id, '.sub') === 'Saved', 'every word is there, and saved');
  assert.doesNotMatch(words(later, 'launch').join(), /And more/);
  await until(mateo, () => isWhole(mateo), 'Mateo reads it');
});

test('a refused page keeps its name and words, and Try Again still finds them after a reload', async () => {
  for (const reload of [false, true]) {
    const park = await lend();
    const b = await comeIn(park, 'nora');
    park.instead.push(() => new No(403, 'forbidden', 'not now'));
    const { id, pen } = make(b, 'Garden');
    pen.enter().type('Buds');
    await until(b, () => b.has('.note.asks'), 'the page was refused');
    assert.match(b.text('.note.asks'), /You can see this, but not change it/);
    assert.ok(!b.desk.content.one('file', id));
    assert.deepEqual(words(b, id), ['Garden', 'Buds']);
    const other = !reload && await comeIn(park, 'nora', { kept: { ...b.kept, session: undefined } });
    const back = reload ? await again(park, b) : b;
    back.button(/^Try Again$/, '.note.asks button').focus();
    back.key('Enter');
    assert.equal(front(back), id);
    assert.deepEqual(words(back, id), ['Garden', 'Buds']);
    await until(back, () => park.store.read('osPage', id)?.title === 'Garden' && park.store.list('osPassage').some((line) => line.page === id && line.text === 'Buds'), 'both saved');
    assert.ok(park.store.read('osFile', id));
    assert.ok(!back.has('.note.asks'));
    if (other) {
      await until(other, () => other.desk.content.one('page', id)?.title === 'Garden', 'the other tab sees the page');
      other.click(other.button(/^Try Again$/, '.note.asks button'));
      assert.equal(front(other), id);
      assert.equal(words(other, id)[0], 'Garden', 'trying again there leaves the name alone');
    }
  }
});

test('Files tells nobody where you are, and both first lines stand in the same order after a reload', async () => {
  const park = await lend();
  const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
  const original = park.store.read('osPage', 'launch');
  look(nora);
  look(mateo);
  assert.deepEqual(park.company.everybody().map(({ at }) => at), [null, null]);
  const { id, pen } = make(nora, 'Garden');
  await until(nora, () => part(nora, id, '.sub') === 'Saved', 'the name is saved');
  await until(mateo, () => row(mateo, 'Garden'), 'Mateo sees it');
  mateo.click(row(mateo, 'Garden'));
  mateo.key('Enter');
  const his = hand(mateo, id);
  assert.ok(mateo.document.activeElement === his.box);
  pen.enter().type('North.');
  his.enter().type('South.');
  await until(nora, () => {
    mateo.frame();
    return [nora, mateo].every((b) => part(b, id, '.sub') === 'Saved' && words(b, id).slice(1).sort().join() === 'North.,South.');
  }, 'both see both lines saved');
  assert.deepEqual(words(nora, id), words(mateo, id));
  const later = await again(park, nora);
  look(later);
  later.double(row(later, 'Garden'));
  assert.deepEqual(words(later, id), words(mateo, id));
  assert.deepEqual(park.store.read('osPage', 'launch'), original);
});

test('two drafts come back to their own pages after the net and the browser go', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  const first = make(b, 'One');
  await until(b, () => part(b, first.id, '.sub') === 'Saved', 'the first name is saved');
  const second = make(b, 'Two');
  await until(b, () => part(b, second.id, '.sub') === 'Saved', 'the second name is saved');
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'offline');
  second.pen.enter().type('Moss');
  b.desk.open(first.id);
  first.pen.at('One').enter().type('Buds');
  b.net.cut = false;
  const back = await again(park, b);
  back.desk.open(first.id);
  back.desk.open(second.id);
  assert.deepEqual(words(back, first.id), ['One', 'Buds']);
  assert.deepEqual(words(back, second.id), ['Two', 'Moss']);
  const saved = (id) => park.store.list('osPassage').find((one) => one.page === id)?.text;
  await until(back, () => saved(first.id) === 'Buds' && saved(second.id) === 'Moss', 'both drafts saved');
});

/** Leave a saved page with a change that has only reached this browser. */
async function offline() {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  const { id, pen } = make(b, 'Plan');
  pen.enter().type('Seeds');
  await until(b, () => part(b, id, '.sub') === 'Saved', 'the first line is saved');
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'the net goes');
  pen.choose(['Seeds', 0], ['Seeds', 5]).type('Moss');
  assert.match(part(b, id, '.sub'), /^Kept/);
  const lines = () => park.store.list('osPassage').filter((one) => one.page === id && !one.gone);
  return { park, b, id, lines };
}

test('after a reload the words go without anybody opening the page', async () => {
  const { park, b, id, lines } = await offline();
  b.net.cut = false;
  const back = await again(park, b);
  await until(back, () => lines()[0].text === 'Moss', 'the draft is saved');
  assert.ok(!back.win(id));
});

for (const way of ['⌘K', 'Window', 'Open in a message']) test(`a page opened from ${way} takes the very next letter`, async () => {
  const park = await lend();
  const nora = await comeIn(park, 'nora');
  const { id } = make(nora, 'Garden');
  await until(nora, () => part(nora, id, '.sub') === 'Saved', 'the name is saved');
  const b = await comeIn(park, 'mateo');
  if (way === '⌘K') {
    b.ask('garden');
    b.key('Enter');
  } else if (way === 'Window') {
    b.click(b.button(/^Window$/, '.mi'));
    b.click(b.button(/^Garden$/, '.menu button'));
  } else {
    const { rev } = nora.desk.content.one('file', id);
    await nora.desk.commit({ label: 'Share', edits: [{ type: 'file', id, rev, set: { people: ['mateo'] } }] }).done;
    await until(b, () => b.has('.note.asks'), 'the page is shared');
    b.click(b.button(/^Open$/, '.note.asks button'));
  }
  assert.equal(front(b), id);
  const pen = hand(b, id);
  assert.ok(b.document.activeElement === pen.box);
  pen.type('s');
  assert.deepEqual(words(b, id), ['Gardens']);
});

test('two tabs wake together and only one sends the draft', async () => {
  const { park, b, id, lines } = await offline();
  const before = park.saves;
  b.net.cut = false;
  const [one, two] = await Promise.all([again(park, b), comeIn(park, 'nora', { kept: { ...b.kept, session: undefined } })]);
  await until(one, () => {
    two.frame();
    return [one, two].every((tab) => tab.store.state === 'live' && tab.desk.content.one('passage', lines()[0]._id)?.text === 'Moss');
  }, 'both see the words');
  assert.ok(!one.win(id) && !two.win(id));
  assert.deepEqual(lines().map(({ text }) => text), ['Moss']);
  assert.equal(park.saves - before, 1);
});

test('someone else changed the same word before the reload, both lines are saved and the choice waits on the page', async () => {
  const { park, b, id, lines } = await offline();
  const other = await comeIn(park, 'mateo');
  other.desk.open(id);
  hand(other, id).choose(['Seeds', 0], ['Seeds', 5]).type('Buds');
  await until(other, () => part(other, id, '.sub') === 'Saved', 'the other version is saved');
  b.net.cut = false;
  const back = await again(park, b);
  await until(back, () => lines().length === 2, 'both versions are saved');
  assert.deepEqual(lines().map(({ text }) => text).sort(), ['Buds', 'Moss']);
  back.desk.open(id);
  assert.match(part(back, id, '.choice'), /Keep both/);
});

test('a missing page leaves the draft where it was', async () => {
  const { park, b, id, lines } = await offline();
  park.store.apply([{ delete: { type: 'osPage', id } }]);
  b.net.cut = false;
  const back = await again(park, b);
  back.run(1500);
  assert.equal(lines()[0].text, 'Seeds');
  assert.ok(Object.keys(back.kept.local).some((key) => key.includes(id) && back.kept.local.getItem(key).includes('Moss')));
});

test('opening the page while the draft is on its way lets the next letters follow it', async () => {
  const { park, b, id, lines } = await offline();
  const before = park.saves;
  let letGo;
  const wait = new Promise((go) => (letGo = go));
  park.slow = () => wait;
  b.net.cut = false;
  const back = await again(park, b);
  try {
    await until(back, () => park.saves > before, 'the draft is on its way');
    back.desk.open(id);
    assert.deepEqual(words(back, id), ['Plan', 'Moss']);
    assert.equal(part(back, id, '.sub'), 'Saving');
    hand(back, id).type('es');
  } finally {
    letGo();
  }
  await until(back, () => part(back, id, '.sub') === 'Saved', 'the last letters are saved too');
  assert.deepEqual(lines().map(({ text }) => text), ['Mosses']);
  assert.deepEqual(words(back, id), ['Plan', 'Mosses']);
});

for (const refused of [false, true]) test(`a page made offline is ${refused ? 'refused and stays in the browser' : 'saved with its name and words'} after a reload`, async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'offline');
  const { id, pen } = make(b, 'Garden');
  pen.enter().type('Buds');
  if (refused) park.instead.push(() => new No(403, 'forbidden', 'not now'));
  b.net.cut = false;
  const back = await again(park, b);
  const saved = () => park.store.list('osPassage').some((one) => one.page === id && one.text === 'Buds');
  if (refused) {
    await until(back, () => back.has('.note.asks'), 'the page is refused');
    back.run(2000);
    await until(back, () => back.store.state === 'live', 'nothing left on its way');
    assert.ok(!saved(), 'no paragraph without its page');
    assert.ok(Object.keys(back.kept.local).some((key) => key.includes(id) && back.kept.local.getItem(key).includes('Buds')));
  } else {
    await until(back, () => park.store.read('osPage', id)?.title === 'Garden' && saved(), 'the page, its title and words are saved');
    assert.ok(look(back).includes('Garden'));
  }
  assert.ok(!back.win(id));
});

test('the last letters follow a save that was on its way when the tab went', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  const { id, pen } = make(b, 'Plan');
  await until(b, () => part(b, id, '.sub') === 'Saved', 'the name is saved');
  const before = park.saves;
  let letGo;
  const wait = new Promise((go) => (letGo = go));
  park.slow = () => wait;
  try {
    pen.enter().type('Moss');
    await until(b, () => park.saves > before, 'the first words are on their way');
    pen.type('es');
  } finally {
    letGo();
  }
  const back = await again(park, b);
  const saved = () => park.store.list('osPassage').filter((one) => one.page === id).map((one) => one.text);
  await until(back, () => saved().includes('Mosses'), 'the last letters arrive');
  assert.deepEqual(saved(), ['Mosses']);
  assert.ok(!back.win(id));
});

test('on the local desk a page somebody made stays closed and the launch opens for reading', async () => {
  const { place, nora, run } = await two();
  const { id } = make(nora, 'Garden');
  await run(1000);
  const b = await sit(place, 'nora', 'Nora Lind');
  assert.equal(front(b), 'launch');
  assert.ok(!b.win(id) && b.document.activeElement !== b.pen.box);
  assert.ok(look(b).includes('Garden'));
});

test('when saving a draft is refused, the page shows why and a later reload still has the words', async () => {
  const { park, b, id, lines } = await offline();
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  b.net.cut = false;
  const back = await again(park, b);
  await until(back, () => park.asked.some(([, , status]) => status === 403) && back.store.state === 'live', 'the draft is refused');
  back.desk.open(id);
  assert.match(part(back, id, '.sub'), /^Not saved/);
  assert.deepEqual(words(back, id), ['Plan', 'Moss']);
  const later = await again(park, back);
  await until(later, () => lines()[0].text === 'Moss', 'the draft is saved another time');
});
