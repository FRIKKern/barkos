import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { comeIn, lend, stock, until } from './help/lent.js';
import { page, sit } from './help/pages.js';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { open } from './stand-in/browser.js';

/** The menus: what each line does, whom it does it to, and that nothing on the desk is only for show. */

const desks = [];
after(() => desks.forEach(({ store }) => store.close()));

const ALL = ['BarkOS', 'App', 'File', 'Edit', 'View', 'Window'];
const title = (b, name) => b.all('.mi').find((one) => one.dataset.menu === name);
/** A finger on something. A browser takes the keys along to what is pressed, unless it is told not to. */
function touch(b, one) {
  b.fire(one, 'pointerdown', b.middle(one));
  if (!b.fire(one, 'mousedown').prevented) one.focus();
  b.fire(one, 'pointerup', b.middle(one));
  if (one.isConnected) b.fire(one, 'click', b.middle(one));
}
const show = (b, name) => {
  if (b.desk.menus.open !== name) touch(b, title(b, name));
};
const lines = (b) => b.all('.menu:not(.leaving) button');
const words = (one) => one.firstChild.nodeType === 3 ? one.firstChild.data : one.childNodes.find((node) => node.nodeType === 3).data;
const line = (b, name, text) => (show(b, name), lines(b).find((one) => words(one) === text));
/** @returns {any} */
const choose = (b, name, text) => {
  const one = line(b, name, text);
  assert.ok(one && !one.disabled, `${name}, ${text} can’t be chosen`);
  touch(b, one);
};
const isGrey = (b, name, text) => {
  const { disabled } = line(b, name, text);
  b.desk.menus.show(null);
  return disabled;
};
const settled = async (b) => (await new Promise((go) => setTimeout(go, 2)), b.settle());
const cell = (b) => b.one('.cell input');
const startsCell = (b) => (choose(b, 'Edit', 'Change Stock in the United Kingdom'), b.settle(), cell(b));

// ---------- nothing is hollow ----------

/** Everything that can be seen, without the menus themselves. */
const picture = (b) => JSON.stringify([b.element.innerHTML, b.window.location.search, b.desk.windows.front()?.id, b.document.activeElement.className]);

test('every line in every menu that can be chosen does something', async () => {
  const hollow = [];
  let tried = 0;
  for (const scene of ['#desk', '#write'])
    for (const name of ALL) {
      const first = await open(scene);
      show(first, name);
      const able = lines(first).filter((one) => !one.disabled && !one.querySelector('.ic svg')).map(words); // what is ticked is so already
      for (const text of able) {
        const b = await open(scene);
        b.desk.menus.show(null);
        const before = picture(b);
        choose(b, name, text);
        b.settle();
        tried += 1;
        if (picture(b) === before) hollow.push(`${scene}: ${name}, ${text}`);
      }
    }
  assert.ok(tried >= 30, `only ${tried} were tried`);
  assert.deepEqual(hollow, []);
});

test('every icon in the Dock opens a window, and every button in the menu bar answers', async () => {
  const names = (await open()).all('.di').map((one) => one.dataset.app);
  assert.deepEqual(names, ['files', 'document', 'sheets', 'pictures', 'tasks', 'barkbot']);
  for (const name of names) {
    const b = await open();
    b.click(b.all('.di').find((one) => one.dataset.app === name));
    assert.equal(b.desk.windows.front().app.id, name);
  }
  for (const name of ['search', 'theme']) {
    const b = await open();
    const before = picture(b);
    b.click(`[data-do="${name}"]`);
    assert.notEqual(picture(b), before, name);
  }
});

test('a file that no app can open is never shown, also where it was put before', async () => {
  const before = [{ type: 'file', id: 'uk-box', order: 9, kind: 'picture', title: 'UK box and manual', people: [], empty: true, words: 'uk' }, { type: 'file', id: 'odd', order: 10, kind: 'song', title: 'UK song', people: [] }];
  const b = await open('#desk', { place: new Place({ docs: [...kelvin(), ...before] }) });
  show(b, 'Window');
  assert.doesNotMatch(b.text('.menu'), /UK/);
  b.ask('uk');
  assert.doesNotMatch(b.text('.res'), /UK box|UK song/);
});

// ---------- the order, and the names ----------

test('the menus stand as on a Mac, and the second carries the name of the app in front', async () => {
  const b = await open();
  assert.deepEqual(b.all('.menubar .mi').map((one) => one.dataset.menu), ALL);
  assert.equal(title(b, 'App').textContent, 'Sheets');
  assert.deepEqual((show(b, 'App'), lines(b).map(words)), ['Hide Sheets', 'Hide Others', 'Show All', 'Quit Sheets']);
  b.key('Escape');
  b.desk.open('tasks');
  b.settle();
  show(b, 'View');
  assert.doesNotMatch(b.text('.menu'), /Markets/, 'what belongs to Sheets isn’t offered in Tasks');
});

test('a key stands beside a line only where it works', async () => {
  const b = await open();
  const keys = ALL.flatMap((name) => (show(b, name), lines(b).filter((one) => one.querySelector('.k')).map((one) => `${words(one)} ${one.querySelector('.k').textContent}`)));
  assert.deepEqual(keys, ['Open… K', 'Undo Z', 'Redo ⇧Z', 'Cut X', 'Copy C', 'Paste V', 'Select All A']);
});

test('the dog says what this is and who you are, and goes with Escape', async () => {
  const b = await open();
  choose(b, 'BarkOS', 'About BarkOS');
  assert.match(b.text('.about'), /BarkOS.*Kelvin\. Nobody is signed in/);
  assert.ok(!line(b, 'BarkOS', 'Sign Out'), 'there is nowhere to sign out from');
  b.key('Escape');
  b.settle();
  choose(b, 'BarkOS', 'About BarkOS');
  b.key('Escape');
  assert.equal(b.has('.about'), false);
});

test('signed in, the dog knows your name and lets you out, and nobody is offered to be somebody else', async () => {
  const b = await comeIn(await lend(), 'nora');
  desks.push(b);
  choose(b, 'BarkOS', 'About BarkOS');
  assert.match(b.text('.about'), /You are signed in as Nora Lind/);
  show(b, 'View');
  assert.doesNotMatch(b.text('.menu'), /View as/);
  b.desk.menus.show(null);
  b.ask('view as');
  b.settle();
  assert.doesNotMatch(b.text('.cmd'), /View as/);
  b.key('Escape');
  choose(b, 'BarkOS', 'Sign Out');
  await until(b, () => b.window.reloaded, 'she is out');
});

// ---------- hide, and quit ----------

const seen = (b) => b.all('.win').filter((one) => one.style.display !== 'none').map((one) => one.dataset.file).sort().join(' ');

test('Hide takes an app away at once, and the Dock or Show All brings it back', async () => {
  const b = await open('#write');
  choose(b, 'App', 'Hide Agility');
  assert.equal(seen(b), 'still tasks', 'at once, without a movement');
  assert.equal(title(b, 'App').textContent, 'Tasks');
  choose(b, 'App', 'Show All');
  assert.equal(title(b, 'App').textContent, 'Tasks', 'what comes back comes behind the one you are in');
  b.desk.open('launch');
  choose(b, 'App', 'Hide Agility');
  b.click(b.button(/^Agility/, '.di'));
  assert.equal(b.desk.windows.front().id, 'launch');
  choose(b, 'App', 'Hide Others');
  assert.equal(seen(b), 'launch');
  assert.ok(isGrey(b, 'App', 'Hide Others'));
  choose(b, 'App', 'Show All');
  b.settle();
  assert.equal(seen(b), 'launch still tasks');
  assert.equal(b.desk.windows.front().id, 'launch', 'you are still where you were');
  assert.ok(isGrey(b, 'App', 'Show All'));
});

test('with nothing in front it says Desk, and only offers what works', async () => {
  const b = await open('#write');
  choose(b, 'App', 'Hide Others');
  choose(b, 'App', 'Hide Agility');
  assert.equal(title(b, 'App').textContent, 'Desk');
  assert.deepEqual((show(b, 'App'), lines(b).map(words)), ['Show All']);
  assert.ok(isGrey(b, 'File', 'Close Window') && isGrey(b, 'Window', 'Minimise') && isGrey(b, 'Window', 'Fill the Desk'));
  choose(b, 'App', 'Show All');
  assert.equal(seen(b), 'launch still tasks');
});

test('Quit closes the app, and what is half written is saved first', async () => {
  const b = await open();
  startsCell(b).value = '6500';
  choose(b, 'App', 'Quit Sheets');
  b.settle();
  assert.equal(b.win('markets'), undefined);
  assert.equal(b.desk.content.one('market', 'GB').stock, 6500);
  const nora = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  nora.pen.at('Nora recommends').type(' The last word.');
  choose(nora, 'App', 'Quit Agility');
  await settled(nora);
  assert.ok(nora.desk.content.all('page').concat(nora.desk.content.all('passage')).some((doc) => /The last word\./.test(JSON.stringify(doc))));
});

test('a number half written is saved when other markets are asked for, in the menu or with the keys', async () => {
  const ways = {
    menu: (b) => choose(b, 'View', 'Markets Not Ready'),
    filter: (b) => b.fire(b.one('[data-only="late"]'), 'click', { detail: 0 }),
    column: (b) => b.fire(b.all('[data-sort]')[0], 'click', { detail: 0 }),
  };
  for (const [name, go] of Object.entries(ways)) {
    const b = await open('#desk');
    startsCell(b).value = '777';
    go(b);
    b.settle();
    assert.equal(b.desk.content.one('market', 'GB').stock, 777, name);
    assert.match(b.text('.notes'), /United Kingdom changed from 6,200 to 777/, name);
    assert.equal(b.has('.rows input'), false, name);
  }
});

test('Hide, too, saves the number that was being written', async () => {
  const b = await open();
  startsCell(b).value = '6500';
  choose(b, 'App', 'Hide Sheets');
  assert.equal(b.desk.content.one('market', 'GB').stock, 6500);
});

// ---------- Edit, where you are ----------

test('on the page the Edit menu takes, gives and turns back the words, and the caret stays', async () => {
  const b = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  const first = () => page(b).find((text) => /Kelvin Two ships/.test(text) || /fourteen countries/.test(text));
  const was = first();
  assert.ok(isGrey(b, 'Edit', 'Paste') && isGrey(b, 'Edit', 'Cut'), 'nobody is writing yet');
  b.pen.choose([was, 0], [was, 11]);
  choose(b, 'Edit', 'Copy');
  assert.equal(b.document.copied, was.slice(0, 11));
  assert.equal(b.document.activeElement, b.pen.box, 'the keys are still in the words');
  choose(b, 'Edit', 'Cut');
  assert.equal(first(), was.slice(11));
  choose(b, 'Edit', 'Undo');
  assert.equal(first(), was);
  choose(b, 'Edit', 'Redo');
  assert.equal(first(), was.slice(11));
  choose(b, 'Edit', 'Paste');
  await settled(b);
  assert.equal(first(), was, 'it is pasted where the caret was');
  b.pen.choose([was, 7], [was, 10]);
  b.document.copied = '2';
  choose(b, 'Edit', 'Paste');
  await settled(b);
  assert.equal(first(), was.replace('Two', '2'), 'what was chosen gives way to it');
  choose(b, 'Edit', 'Select All');
  assert.ok(!line(b, 'Edit', 'Cut').disabled);
});

test('Undo on the page is about the page, and on the desk about the desk', async () => {
  const b = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  b.click(b.button(/Write to the press list/, '.tk1'));
  b.pen.at('Nora recommends').type(' And more.');
  choose(b, 'Edit', 'Undo');
  b.settle();
  assert.ok(!page(b).some((text) => /And more/.test(text)));
  assert.match(b.text('.todo'), /^Open4/, 'the task is still ticked');
  assert.ok(isGrey(b, 'Edit', 'Undo'), 'nothing more was written');
  b.document.activeElement.blur();
  choose(b, 'Edit', 'Undo');
  b.settle();
  assert.match(b.text('.todo'), /^Open5/);
});

test('in a cell the menu keeps the field open, and does there what the keys do', async () => {
  const b = await open();
  const field = startsCell(b);
  b.document.copied = '7100';
  choose(b, 'Edit', 'Select All');
  choose(b, 'Edit', 'Paste');
  await settled(b);
  assert.equal(cell(b), field);
  assert.equal(field.value, '7100');
  choose(b, 'Edit', 'Undo');
  assert.equal(field.value, '6200');
  assert.ok(isGrey(b, 'Edit', 'Undo'), 'nothing more was written here');
  show(b, 'Edit');
  b.key('ArrowDown');
  b.key('Escape');
  assert.equal(b.has('.menu'), false);
  assert.equal(b.document.activeElement, field, 'Escape was for the menu, and the number is still being written');
});

test('if the browser says no to pasting or copying, that is said, with what works', async () => {
  const b = await open();
  startsCell(b).select();
  Object.assign(b.document, { mayPaste: false, mayCopy: false });
  choose(b, 'Edit', 'Paste');
  await settled(b);
  assert.match(b.text('.note'), /doesn’t let the menu paste\. ⌘V does it/);
  choose(b, 'Edit', 'Cut');
  assert.match(b.text('.note'), /⌘X does it/);
  assert.equal(cell(b).value, '6200', 'nothing is taken away that isn’t kept');
  const nora = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  const before = page(nora);
  nora.document.mayCopy = false;
  nora.pen.choose([before[1], 0], [before[1], 6]);
  choose(nora, 'Edit', 'Cut');
  assert.deepEqual(page(nora), before);
});

// ---------- the keys, and the light ----------

test('letters choose a line, Home and End go to the ends, and Enter does it', async () => {
  const b = await open('?theme=dark#desk');
  const lit = () => b.all('.menu .at').map(words).join();
  show(b, 'App');
  b.press('End');
  assert.equal(lit(), 'Quit Sheets');
  b.press('Home');
  assert.equal(lit(), 'Hide Sheets');
  b.press('h');
  assert.equal(lit(), 'Hide Others', 'the next that begins like that');
  show(b, 'View');
  b.press('m');
  b.press('a');
  assert.equal(lit(), 'Markets Not Ready');
  b.press('l');
  assert.equal(lit(), 'Light', 'a new word begins');
  b.press('Enter');
  assert.equal(b.desk.theme, 'light');
});

test('pointer and keys share one light, and never leave two', async () => {
  const b = await open();
  show(b, 'View');
  b.press('ArrowDown');
  b.fire(lines(b)[2], 'pointermove');
  assert.deepEqual(b.all('.menu .at').map(words), ['All Markets']);
  b.press('ArrowDown');
  assert.deepEqual(b.all('.menu .at').map(words), ['Markets Not Ready'], 'the keys go on from where the pointer was');
  b.fire(b.one('.dock'), 'pointermove');
  assert.equal(b.has('.menu .at'), true, 'the pointer hasn’t been here since');
});

test('what is chosen blinks once before the menu goes, and is done before that', async () => {
  const b = await open('?theme=dark#desk');
  show(b, 'View');
  const one = lines(b)[0];
  b.fire(one, 'pointermove');
  touch(b, one);
  assert.equal(b.desk.theme, 'light', 'at once');
  assert.ok(one.isConnected && !one.classList.contains('at'), 'the light goes out');
  b.run(60);
  assert.ok(one.isConnected && one.classList.contains('at'), 'and comes back');
  b.run(140);
  assert.equal(b.has('.menu'), false);
});

// ---------- done again ----------

test('⇧⌘Z does again what ⌘Z took back, one by one, until something new is done', async () => {
  const b = await open('#write');
  const again = () => (b.press('Z', { metaKey: true, shiftKey: true }), b.settle());
  const back = () => (b.command('z'), b.settle());
  const done = (words) => b.button(words, '.tk1').classList.contains('done');
  const now = () => [done(/press list/), done(/Swiss customs/)].map(Number).join('');
  b.click(b.button(/press list/, '.tk1'));
  b.click(b.button(/Swiss customs/, '.tk1'));
  assert.ok(isGrey(b, 'Edit', 'Redo'));
  const states = [back, back, again, again, back, again, back, back].map((run) => (run(), now()));
  assert.deepEqual(states, ['10', '00', '10', '11', '10', '11', '10', '00']);
  choose(b, 'Edit', 'Redo');
  b.settle();
  assert.equal(now(), '10', 'the menu does the same');
  back();
  b.click(b.button(/^Remind Aiko/));
  assert.ok(isGrey(b, 'Edit', 'Redo'), 'something new has been done');
  again();
  assert.equal(now(), '00');
});

test('what is done again is still yours by name', async () => {
  const b = await open('#write');
  b.click(b.button(/^View$/, '.mi'));
  b.click(b.button(/View as Aiko/, '.menu button'));
  b.click(b.button(/^Approve$/));
  b.command('z');
  b.settle();
  b.press('z', { metaKey: true, shiftKey: true });
  b.settle();
  assert.match(b.text('.under'), /Approved by you/);
});

test('done again on a Barkpark, it is so for everybody', async () => {
  const barkpark = await lend();
  const [nora, mateo] = [await comeIn(barkpark, 'nora'), await comeIn(barkpark, 'mateo')];
  desks.push(nora, mateo);
  const is = (units) => until(mateo, () => stock(mateo) === units, `he sees ${units}`);
  startsCell(nora).value = '6500';
  nora.press('Enter');
  await is('6,500');
  nora.command('z');
  await is('6,200');
  nora.press('z', { metaKey: true, shiftKey: true });
  await is('6,500');
});
