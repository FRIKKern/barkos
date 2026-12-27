import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, signIn, until } from './help/lent.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

/** What you have written is safe, whatever happens to the net, the page or your sign-in, and the title bar says how safe. */

const sit = (b) => Object.assign(b, { pen: new Pen(b) });
const come = async (barkpark, id, how) => sit(await comeIn(barkpark, id, { address: '#write', ...how }));
const says = (b) => b.text('.win.document .sub');
const page = (b) => b.all('.col [data-para]').map((one) => b.pen.text(one));
const has = (b, words) => page(b).some((text) => text.includes(words));
const saved = (barkpark, words) => barkpark.store.list('osPassage').some(({ text, gone }) => !gone && text.includes(words));
const left = (b) => Object.keys(b.kept.local).filter((name) => /draft|waiting/.test(name));

test('the net goes while Nora writes, and she loads the page again: every word is there, and Mateo gets it', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  nora.pen.at('Nora recommends').type(' With a net.');
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  nora.net.pull();
  nora.pen.type(' And without.');
  await until(nora, () => says(nora) === 'Kept here until the net is back', 'the title bar says so');
  mateo.pen.at('Kelvin Two ships', 0).type('Mateo here. ');
  await until(mateo, () => says(mateo) === 'Saved', 'Mateo saves');
  assert.equal(has(nora, 'Mateo here.'), false);
  nora.net.cut = false;
  const later = sit(await again(barkpark, nora));
  assert.ok(has(later, 'With a net. And without.'), 'at once, before anything has been sent');
  await until(later, () => says(later) === 'Saved', 'it is saved');
  await until(mateo, () => has(mateo, 'With a net. And without.'), 'Mateo reads it');
  assert.ok(has(later, 'Mateo here.'));
  assert.deepEqual(left(later), []);
});

test('Nora joins a line to the one above, and before Mateo has heard of it he has written in it: his words stand for both', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  nora.pen.at('Nora recommends').enter().type('A line of hers.');
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  await until(mateo, () => has(mateo, 'A line of hers.'), 'Mateo reads it');
  let tell;
  const told = new Promise((go) => (tell = go));
  barkpark.between = () => told; // the news is slow
  nora.pen.at('A line of hers.', 0).erase();
  await until(nora, () => barkpark.store.list('osPassage').some(({ text, gone }) => gone && text === 'A line of hers.'), 'the line is gone');
  const { saves } = barkpark;
  mateo.pen.at('A line of hers.').type(' And his.');
  await until(mateo, () => barkpark.saves > saves, 'he has sent his');
  await new Promise((go) => setTimeout(go, 30));
  tell();
  await until(mateo, () => says(mateo) === 'Saved', 'his is saved');
  await until(nora, () => has(nora, 'A line of hers. And his.'), 'Nora reads it');
  assert.ok(has(mateo, 'A line of hers. And his.'));
  assert.ok(saved(barkpark, 'A line of hers. And his.'));
});

test('a page that opens with a draft from before, while Mateo has written in the same line, puts the two together', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  nora.pen.at('Nora recommends').enter().type('One.');
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  await until(mateo, () => has(mateo, 'One.'), 'Mateo reads it');
  nora.net.pull();
  nora.pen.at('One.', 0).type('A good deal more from her, in the same line. ');
  await until(nora, () => /^Kept/.test(says(nora)), 'it is kept');
  mateo.pen.at('One.').type(' And his.');
  await until(mateo, () => says(mateo) === 'Saved', 'his is saved');
  nora.net.cut = false;
  const later = sit(await again(barkpark, nora));
  const both = 'A good deal more from her, in the same line. One. And his.';
  assert.ok(has(later, both), page(later).join('\n'));
  await until(later, () => says(later) === 'Saved', 'it is saved');
  await until(mateo, () => has(mateo, both), 'Mateo reads it');
});

test('the sign-in ends while Nora writes: the words are kept, and saved when she has signed in again', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  nora.pen.at('Nora recommends').type(' Before it ended.');
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  barkpark.sessions.clear();
  nora.pen.type(' And after.');
  await until(nora, () => says(nora) === 'Kept here until you sign in again', 'the title bar says so');
  nora.store.close();
  nora.window.navigator.locks.goes();
  const { kept, net } = nora;
  kept.session.removeItem('barkos sign-in');
  const later = await come(barkpark, 'nora', { kept, net });
  await until(later, () => saved(barkpark, 'Before it ended. And after.'), 'it is saved');
  await until(later, () => !left(later).length, 'nothing is left in the browser');
});

test('signing out right after a letter: it is saved, or waits in this browser for the same person', async () => {
  for (const cut of [false, true]) {
    const barkpark = await lend();
    const nora = await come(barkpark, 'nora');
    nora.pen.at('Nora recommends').type(' The last word.');
    if (cut) nora.net.pull();
    nora.desk.leave();
    await until(nora, () => nora.window.reloaded, 'she has signed out');
    nora.store.close();
    nora.window.navigator.locks.goes();
    nora.net.cut = false;
    const mateo = await come(barkpark, 'mateo', { kept: nora.kept });
    assert.equal(saved(barkpark, 'The last word.'), !cut);
    assert.equal(has(mateo, 'The last word.'), !cut, 'nobody else gets to see what she hasn’t saved');
    mateo.store.close();
    mateo.window.navigator.locks.goes();
    nora.kept.session.removeItem('barkos sign-in');
    const later = await come(barkpark, 'nora', { kept: nora.kept });
    assert.ok(has(later, 'The last word.'));
    await until(later, () => saved(barkpark, 'The last word.'), 'it is saved');
  }
});

/** The tab is closed: the page is told, its time stops, and only what may outlive it gets through. */
function closes(b) {
  b.window.listeners.get('pagehide').forEach((tell) => tell({}));
  b.store.close();
  b.window.navigator.locks.goes();
  b.net.goes();
}

test('a letter, and the tab is closed at once: Mateo reads it, and when Nora opens again it is there once, and nobody is asked', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  const heard = [];
  nora.store.refused((list) => heard.push(list));
  nora.pen.at('Nora recommends').type(' The very last word.');
  closes(nora);
  const told = heard.length;
  await until(mateo, () => has(mateo, 'The very last word.'), 'Mateo reads it');
  assert.equal(heard.length, told, 'and the answer woke nothing in what was closed');
  nora.net.cut = false;
  nora.kept.session.removeItem('barkos sign-in');
  const later = await come(barkpark, 'nora', { kept: nora.kept, net: nora.net });
  await until(later, () => !left(later).length, 'nothing is left in the browser');
  await until(mateo, () => says(mateo) !== 'Saving', 'it is quiet');
  for (const b of [later, mateo]) {
    assert.equal(page(b).join('\n').split('The very last word.').length, 2, 'once');
    assert.equal(b.has('.choice') || b.has('.note.asks'), false);
  }
});

test('the title is emptied, saved, and written anew: it is empty for both until then, and nobody is asked about it', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  nora.pen.choose(['Kelvin Two launch', 0], ['Kelvin Two launch', 17]).erase();
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  await until(mateo, () => page(mateo)[0] === '', 'it is empty for Mateo too');
  nora.pen.type('Thermostats');
  assert.equal(page(nora)[0], 'Thermostats');
  await until(nora, () => says(nora) === 'Saved', 'the new one is saved');
  await until(mateo, () => page(mateo)[0] === 'Thermostats', 'Mateo reads the new one');
  for (const b of [nora, mateo]) assert.equal(b.has('.choice'), false);

  mateo.pen.choose(['Thermostats', 0], ['Thermostats', 11]).erase();
  await until(mateo, () => says(mateo) === 'Saved', 'it is empty again');
  const later = await come(barkpark, 'nora');
  assert.equal(page(later)[0], '');
  assert.equal(later.one('.page').getAttribute('aria-label'), 'Kelvin Two launch', 'and who can’t see it still hears which page it is');
});

test('a save that is refused says why beside the title, and is tried again', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  barkpark.instead.push(() => new No(403, 'forbidden', 'not now'));
  nora.pen.at('Nora recommends').type(' Once more.');
  await until(nora, () => /^Not saved\. .{10,}/.test(says(nora)), 'it says why');
  assert.ok(has(nora, 'Once more.'));
  await until(nora, () => says(nora) === 'Saved', 'it has been tried again');
  assert.ok(saved(barkpark, 'Once more.'));
  assert.equal(nora.has('.note'), false, 'and the desk asks nothing');
});

test('a browser with no room left: what is written is saved all the same, and it says when it can’t be kept', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  const { local } = nora.kept;
  const { setItem } = local;
  const full = (name, text) => {
    if (/draft/.test(name)) throw new Error('There is no room');
    setItem.call(local, name, text);
  };
  Object.defineProperty(local, 'setItem', { value: full, configurable: true });
  nora.pen.at('Nora recommends').type(' No room.');
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  assert.ok(saved(barkpark, 'No room.'));
  nora.net.pull();
  nora.pen.type(' And no net.');
  await until(nora, () => /^Only on this screen/.test(says(nora)), 'it says so');
  nora.net.cut = false;
  await until(nora, () => saved(barkpark, 'No room. And no net.'), 'it is saved when the net is back');
});

/** Nothing more goes into this browser. @param {any} b @param {RegExp} what */
function isFull(b, what) {
  const { local } = b.kept;
  const { setItem } = local;
  const put = (name, text) => {
    if (what.test(name)) throw new Error('There is no room');
    setItem.call(local, name, text);
  };
  Object.defineProperty(local, 'setItem', { value: put, configurable: true });
  return () => Object.defineProperty(local, 'setItem', { value: setItem, configurable: true });
}

test('and no room for anything at all: she still saves, and still hears the others', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await come(barkpark, 'nora'), await come(barkpark, 'mateo')];
  isFull(nora, /./);
  nora.pen.at('Nora recommends').type(' No room.');
  await until(nora, () => says(nora) === 'Saved', 'it is saved');
  await until(mateo, () => has(mateo, 'No room.'), 'he has it');
  mateo.pen.at('Kelvin Two ships').type(' Heard?');
  await until(mateo, () => says(mateo) === 'Saved', 'he saves');
  await until(nora, () => has(nora, 'Heard?') && says(nora) === 'Saved', 'she hears him');
});

test('words from a tab that is gone, and no room to keep them anew: they lie where they were until there is', async () => {
  const barkpark = await lend();
  const first = await come(barkpark, 'nora');
  first.net.pull();
  first.pen.at('Nora recommends').type(' Do not lose me.');
  await until(first, () => says(first) === 'Kept here until the net is back', 'it is kept');
  first.net.cut = false;
  const makeRoom = isFull(first, /draft/);
  barkpark.instead.push(...Array.from({ length: 50 }, () => () => new No(503, 'unavailable', 'later'))); // and nothing is saved for now
  const second = sit(await again(barkpark, first));
  assert.ok(has(second, 'Do not lose me.'));
  makeRoom();
  const third = sit(await again(barkpark, second));
  assert.ok(has(third, 'Do not lose me.'), 'the second tab went too, and it still lay there');
  barkpark.instead.length = 0;
  await until(third, () => says(third) === 'Saved', 'it is saved');
  assert.ok(saved(barkpark, 'Do not lose me.'));
  assert.deepEqual(left(third), []);
});

test('words from a tab that is gone wait for room in the one that took them over: a third tab doesn’t take them as well', async () => {
  const barkpark = await lend();
  const first = await come(barkpark, 'nora');
  first.net.pull();
  first.pen.at('Nora recommends').type(' Whose am I?');
  await until(first, () => says(first) === 'Kept here until the net is back', 'it is kept');
  first.net.cut = false;
  isFull(first, /draft/);
  barkpark.instead.push(...Array.from({ length: 50 }, () => () => new No(503, 'unavailable', 'later'))); // nothing is saved for now
  const second = sit(await again(barkpark, first));
  const third = await come(barkpark, 'nora', { kept: { ...second.kept, session: undefined } });
  third.run(1000);
  assert.deepEqual([has(second, 'Whose am I?'), has(third, 'Whose am I?')], [true, false]);
});

test('what lies unsaved in a tab that is open is that tab’s, and no other tab takes it', async () => {
  const barkpark = await lend();
  const one = await come(barkpark, 'nora');
  one.net.pull();
  one.pen.at('Nora recommends').type(' Mine alone.');
  await until(one, () => says(one) === 'Kept here until the net is back', 'it is kept');
  const drafts = () => Object.keys(one.kept.local).filter((name) => /draft/.test(name));
  const [draft] = drafts();
  const two = await come(barkpark, 'nora', { kept: { ...one.kept, session: undefined } });
  two.run(1000);
  assert.deepEqual(drafts(), [draft]);
  one.net.cut = false;
  await until(one, () => says(one) === 'Saved', 'it is saved from there');
  await until(two, () => has(two, 'Mine alone.'), 'and read here');
  assert.equal(page(two).join().split('Mine alone.').length, 2);
});

test('a fault in the store stops nothing: the words are tried again', async () => {
  const barkpark = await lend();
  const nora = await come(barkpark, 'nora');
  const { commit } = nora.store;
  nora.store.commit = () => {
    nora.store.commit = commit;
    throw new Error('Something went wrong.');
  };
  nora.pen.at('Nora recommends').type(' Tried twice.');
  await until(nora, () => says(nora) === 'Not saved. Something went wrong.', 'it says so');
  await until(nora, () => says(nora) === 'Saved', 'it is saved after all');
  assert.ok(saved(barkpark, 'Tried twice.'));
});

test('two windows of the same person, one of them loaded again: nothing is written twice', async () => {
  const barkpark = await lend();
  const one = await come(barkpark, 'nora');
  const two = await come(barkpark, 'nora', { kept: { ...one.kept, session: undefined } });
  one.pen.at('Nora recommends').type(' From one.');
  await until(one, () => says(one) === 'Saved', 'it is saved');
  two.net.pull();
  two.pen.at('Kelvin Two ships').type(' From two.');
  await until(two, () => says(two) === 'Kept here until the net is back', 'it is kept');
  two.net.cut = false;
  const later = sit(await again(barkpark, two));
  await until(later, () => has(later, 'From one.') && has(later, 'From two.') && says(later) === 'Saved', 'both are there');
  await until(one, () => has(one, 'From two.') && says(one) === 'Saved', 'in both windows');
  for (const b of [one, later]) for (const words of ['From one.', 'From two.']) assert.equal(page(b).join('\n').split(words).length, 2, `“${words}” stands once`);
  assert.deepEqual(left(later), []);
});
