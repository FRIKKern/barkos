import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { here } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Place } from '../src/store/place.js';
import { asks, lent, rest, sit as sitsAt } from './help/days.js';
import { takesTheClock } from './help/hand.js';
import { again, comeIn, lend, until } from './help/lent.js';
import { add, FIELD, hasKeys, LINE, list, owner, row, saved, TASKS, write } from './help/new-task.js';
import { breath, two } from './help/pages.js';
import { begin, open } from './stand-in/browser.js';
import { No } from './store/fake-documents.js';

/** A task of your own: one line, Enter, and it is in the list. No letter goes away in silence, whichever way you leave the line. */

test('one line under what is open: press it, write, Enter, and the task stands there with your name on it', async () => {
  const b = await open('#write');
  const before = list(b);
  assert.deepEqual(before.slice(0, 1).concat(before.slice(5)), ['= Open5', 'Write to the press list', 'New Task', '= Done2', 'Confirm the February batch with the factory', 'Translate the box insert to Polish']);
  assert.ok(!b.has(FIELD), 'there is nothing to write in until somebody asks for it');
  b.click(LINE);
  assert.ok(hasKeys(b));
  assert.equal(b.one(FIELD).getAttribute('placeholder'), 'New Task', 'the words stay where they stood');
  b.document.writes('  Call the  printer\nabout the box ');
  b.press('Enter');
  assert.deepEqual(list(b).slice(5, 9), ['Write to the press list', 'Call the printer about the box', '| ', '= Done2'], 'in the same picture');
  assert.equal(b.light(row(b, 'Call the printer about the box')), 1, 'and it never fades: it was being read');
  assert.equal(list(b)[0], '= Open6');
  assert.equal(owner(b, 'Call the printer about the box'), 'You');
  assert.ok(hasKeys(b), 'the line is ready for the next one');
  add(b, 'Order the tape');
  assert.deepEqual(await saved(b.place), ['Call the printer about the box', 'Order the tape']);
  b.document.writes('   ');
  b.key('Enter');
  assert.ok(!b.has(FIELD), 'with nothing written, Enter is done with it');
  assert.equal(b.document.activeElement, b.one(LINE), 'and the keys are still there');
  assert.deepEqual((await saved(b.place)).length, 2);
  b.click(row(b, 'Order the tape'));
  assert.deepEqual(list(b).slice(-3).includes('Order the tape'), true);
  assert.match(b.text(`${TASKS} .todo`), /^Open6.*Done3/);
});

test('Enter that ends a letter put together with several keys adds nothing', async () => {
  const b = await open('#write');
  write(b, 'かな');
  b.press('Enter', { isComposing: true });
  assert.deepEqual(await saved(b.place), []);
  assert.equal(b.one(FIELD).value, 'かな');
});

test('Enter on a keyboard on the screen, which says only that a line should break, adds the task', async () => {
  const b = await open('#write', { touch: true });
  write(b, 'Call the printer');
  assert.ok(b.fire(b.one(FIELD), 'beforeinput', { inputType: 'insertLineBreak' }).prevented);
  assert.deepEqual(await saved(b.place), ['Call the printer']);
  assert.ok(hasKeys(b), 'and the keyboard stays');
});

test('the field is as high as its words in every browser, so no line of them is hidden', async () => {
  const b = await open('#write');
  const behind = () => b.one(FIELD).parentElement.dataset.words;
  write(b, 'Call the printer\nabout the box');
  assert.equal(behind(), b.one(FIELD).value);
  b.key('Escape');
  b.click(LINE);
  assert.equal(behind(), 'Call the printer\nabout the box', 'also when they were left there');
  b.key('Enter');
  assert.equal(behind(), '');
  const css = readFileSync(join(import.meta.dirname, '../styles/apps.css'), 'utf8');
  assert.match(css, /\.tkn span\[data-words\]::after \{ content: attr\(data-words\) " "; visibility: hidden; \}/);
  assert.match(css, /\(pointer: coarse\)[^@]*font-size: 16px; \} \.tkn span\[data-words\] \{ line-height: 20px;/, 'and on a phone, where the letters are bigger');
  assert.match(css, /\.tkn textarea, \.tkn span\[data-words\]::after \{ grid-area: 1 \/ 1;[^}]*white-space: pre-wrap;/, 'on the very same place, with the same lines');
});

test('two people see each other’s, and what one is in the middle of writing stays in the hand', async () => {
  const { place, nora, mateo, run } = await two();
  write(mateo, 'Half a ta');
  add(nora, 'Call the printer');
  await run(800);
  assert.deepEqual(list(mateo).slice(5, 9), ['Write to the press list', 'Call the printer', '| Half a ta', '= Done2']);
  assert.ok(hasKeys(mateo));
  mateo.document.writes('sk');
  mateo.key('Enter');
  await run(800);
  for (const b of [nora, mateo]) assert.deepEqual(list(b).slice(6, 8), ['Call the printer', 'Half a task']);
  assert.deepEqual([owner(nora, 'Call the printer'), owner(mateo, 'Call the printer')], ['You', 'Nora']);
  assert.deepEqual([owner(nora, 'Half a task'), owner(mateo, 'Half a task')], ['Mateo', 'You']);
  mateo.click(row(mateo, 'Call the printer'));
  await run(800);
  assert.ok(row(nora, 'Call the printer').classList.contains('done'));
  assert.equal(owner(nora, 'Call the printer'), 'Mateo', 'whoever ticked it');
  assert.equal(place.docs.get(`task ${row(nora, 'Half a task').dataset.task}`).who, 'mateo');
});

test('a task that comes from somebody else makes room for itself, and leaves the others and the keys where they were', async () => {
  const { nora, mateo, run } = await two();
  nora.click(row(nora, 'Write to the press list'));
  await run(800);
  assert.ok(list(mateo).indexOf('Write to the press list') < list(mateo).indexOf('New Task'), 'ticked where it stands');
  row(mateo, 'Swiss customs form, second page').focus();
  add(nora, 'Call the printer');
  for (let i = 0; i < 40; i++) {
    nora.frame();
    mateo.frame();
    await breath();
    assert.deepEqual(mateo.overlaps(), []);
  }
  assert.ok(list(mateo).indexOf('Write to the press list') < list(mateo).indexOf('New Task'), 'and it still does');
  assert.equal(mateo.document.activeElement, row(mateo, 'Swiss customs form, second page'));
});

test('⌘Z right after Enter takes the task away for everybody, ⇧⌘Z brings it back, and letters are taken back first', async () => {
  const { place, nora, mateo, run } = await two();
  add(nora, 'Call the printer');
  write(nora, 'Ord');
  nora.command('z');
  assert.equal(nora.one(FIELD).value, '', 'first the letters on the line');
  nora.key('Escape');
  nora.click(LINE);
  assert.ok(row(nora, 'Call the printer'));
  nora.command('z');
  await run(800);
  for (const b of [nora, mateo]) assert.equal(row(b, 'Call the printer'), undefined);
  assert.ok(hasKeys(nora), 'the line is still there to write on');
  assert.equal(nora.desk.content.all('task').length, 7);
  assert.equal(nora.desk.apps.flatMap((app) => app.lines?.(nora.desk.services) ?? []).some(({ title }) => title === 'Call the printer' || !title), false);
  nora.press('z', { metaKey: true, shiftKey: true });
  await run(800);
  for (const b of [nora, mateo]) assert.deepEqual(list(b).filter((one) => !/^\|/.test(one)).slice(5, 7), ['Write to the press list', 'Call the printer']);
  nora.click(nora.button(/^Edit$/, '.mi'));
  nora.click(nora.button(/^Undo/, '.menu button'));
  await run(800);
  assert.equal(row(mateo, 'Call the printer'), undefined, 'and so does Undo in Edit');
  assert.deepEqual(await saved(place), []);
});

for (const [choice, stands] of [[/^Keep it$/, true], [/^Take it away$/, false]])
  test(`undo of a task somebody else has ticked is asked about (${stands ? 'it stays' : 'it goes'})`, async () => {
    const { nora, mateo, run } = await two();
    add(nora, 'Call the printer');
    nora.key('Escape');
    await run(800);
    mateo.click(row(mateo, 'Call the printer'));
    await run(800);
    nora.command('z');
    await run(800);
    assert.equal(nora.text('.note.asks span'), 'Mateo ticked “Call the printer” after you wrote it. Undo would take it away for everybody.');
    nora.click(nora.button(choice, '.note.asks button'));
    await run(800);
    for (const b of [nora, mateo]) assert.equal(Boolean(row(b, 'Call the printer')), stands);
    if (stands) return;
    nora.command('z');
    await run(800);
    assert.ok(row(mateo, 'Call the printer').classList.contains('done'), 'and it can be had back as it was');
  });

test('Esc saves nothing and loses nothing: the words wait on the line', async () => {
  const b = await open('#write');
  write(b, 'Call the pri');
  b.key('Escape');
  assert.ok(!b.has(FIELD));
  assert.equal(b.text(LINE), 'Call the pri');
  assert.equal(b.document.activeElement, b.one(LINE));
  b.desk.windows.close('tasks');
  b.settle();
  assert.deepEqual(await saved(b.place), []);
  b.desk.open('tasks');
  b.settle();
  assert.equal(b.text(LINE), 'Call the pri', 'also when the window has been closed');
  b.click(LINE);
  b.document.writes('nter');
  b.key('Enter');
  assert.deepEqual(await saved(b.place), ['Call the printer']);
});

const LEAVE = {
  'a press on another window': (b) => b.tap(b.win('launch').querySelector('.col p')),
  'a press on the empty part of the list': (b) => b.click(`${TASKS} .list`),
  'a press on the wall': (b) => b.tap(b.element),
  'closing the window': (b) => b.desk.windows.close('tasks'),
  'the Dock': (b) => b.desk.windows.minimise('tasks'),
  'another window that comes to the front': (b) => b.desk.open('markets'),
  'Done on the keyboard of a phone': (b) => b.document.activeElement.blur(),
  'loading the page again': (b) => b.desk.saveAll(),
  '⌘S': (b) => b.command('s'),
  Tab: (b) => (b.press('Tab'), row(b, 'Translate the box insert to Polish').focus(), b.settle()),
};
for (const [way, leave] of Object.entries(LEAVE))
  test(`${way} saves what is written on the line, once`, async () => {
    const b = await open('#write');
    b.desk.open('tasks');
    write(b, 'Call the printer');
    leave(b);
    await breath();
    b.settle();
    assert.deepEqual(await saved(b.place), ['Call the printer']);
    if (!/closing|Dock/.test(way)) return;
    assert.match(b.text('.note'), /“Call the printer” was added to Tasks/, 'nobody sees the list now, so it is said');
    b.click(b.button(/^Undo/, '.note button'));
    await breath();
    assert.deepEqual(await saved(b.place), []);
  });

test('more letters than a task has room for stay on the line, and it says why', async () => {
  const b = await open('#write');
  const long = 'Tape '.repeat(60).trim();
  write(b, long);
  b.key('Enter');
  assert.match(b.text('.note'), /room for 255 letters, and this is 299/);
  assert.equal(b.one(FIELD).value, long);
  b.desk.windows.close('tasks');
  b.settle();
  assert.deepEqual(await saved(b.place), []);
  b.desk.open('tasks');
  assert.equal(b.text(LINE), long, 'every one of them');
  const fits = 'x'.repeat(255);
  b.click(LINE);
  b.one(FIELD).select();
  b.document.writes(fits);
  b.key('Enter');
  assert.deepEqual(await saved(b.place), [fits]);
});

test('⌘K finds a task by its words and shows it, and puts you on the line for a new one', async () => {
  const b = await open('#desk');
  b.ask('new task');
  b.key('Enter');
  assert.ok(hasKeys(b));
  add(b, 'Call the printer');
  b.desk.windows.close('tasks');
  b.settle();
  b.ask('printer');
  assert.match(b.text('.res'), /^Tasks ?Call the printer ?Open · You/);
  b.key('Enter');
  assert.equal(b.desk.windows.front().id, 'tasks');
  assert.ok(row(b, 'Call the printer').classList.contains('on'));
  b.ask('customs form');
  assert.match(b.text('.ans'), /Swiss customs form, second page.*For ?Mateo/);
});

test('looking back, the task isn’t there before it was written, and the half written one is there when you are back', async () => {
  const place = new Place({ docs: kelvin() });
  const { browser, opened } = begin({ address: '#write' }, async () => ({ store: Object.assign(new MemoryStore({ line: here(place), me: { id: 'you', name: 'You' } }), { began: kelvin() }) }));
  await opened;
  const b = takesTheClock(browser);
  b.settle();
  add(b, 'Call the printer');
  await breath();
  b.command('z');
  await breath();
  b.press('z', { metaKey: true, shiftKey: true });
  await breath();
  write(b, 'Half');
  b.settle();
  const then = () => b.was('tasks').querySelectorAll('[data-task]').map((one) => one.textContent);
  const has = () => then().some((one) => /^Call the printer/.test(one));
  for (const [back, isThere] of [[2, false], [3, true], [4, false], [2, false]]) {
    b.draw(back * 24 - 9);
    assert.ok(b.isPast());
    assert.equal(has(), isThere, `${back} back`);
    assert.ok(then().includes('New Task'), 'the line has its room, so nothing else moves');
    b.letGo();
    b.settle();
  }
  assert.equal(b.one(FIELD).value, 'Half');
});

test('on a Barkpark it is saved with your name, goes for everybody with ⌘Z, stays gone after a reload, and can be had back', async () => {
  const park = await lend();
  const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
  for (const b of [nora, mateo]) b.desk.open('tasks');
  add(nora, 'Call the printer');
  await until(mateo, () => row(mateo, 'Call the printer'), 'Mateo sees it');
  assert.equal(owner(mateo, 'Call the printer'), 'Nora');
  const { _id: id } = park.store.list('osTask').find(({ title }) => title === 'Call the printer');
  assert.equal(park.store.read('osTask', id).who, 'nora');
  await until(nora, () => nora.store.state === 'live', 'it is saved');
  nora.command('z');
  await until(mateo, () => !row(mateo, 'Call the printer'), 'it goes on his desk too');
  await until(nora, () => nora.store.state === 'live', 'that is saved');
  assert.equal(park.store.read('osTask', id).title, 'Call the printer', 'Barkpark never lets go of the title');
  const later = await again(park, nora);
  later.desk.open('tasks');
  assert.equal(row(later, 'Call the printer'), undefined);
  assert.deepEqual((await later.store.find('printer')).filter(({ type }) => type === 'task'), []);
  later.desk.redo();
  await until(mateo, () => row(mateo, 'Call the printer'), 'it is back');
  await until(later, () => later.store.state === 'live', 'and saved');
  assert.deepEqual([park.store.read('osTask', id).who, park.store.read('osTask', id).state], ['nora', 'open']);
});

test('a task that another tool made with only a title is nobody’s and isn’t shown, and it comes when it is somebody’s', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  b.desk.open('tasks');
  const does = (mutation) => park.announce(park.store.apply([mutation]).events);
  await does({ create: { _type: 'osTask', _id: 'bare', title: 'Water the plants' } });
  await until(b, () => b.store.line.docs.has('task bare'), 'she has heard of it');
  b.settle();
  assert.equal(row(b, 'Water the plants'), undefined);
  await does({ patch: { type: 'osTask', id: 'bare', set: { who: 'mateo' } } });
  await until(b, () => row(b, 'Water the plants'), 'it is there');
  assert.equal(owner(b, 'Water the plants'), 'Mateo');
});

test('on a Barkpark the past still holds after a task is written, taken back and brought back', async () => {
  const park = await lent();
  const b = await sitsAt(park, 'nora');
  b.desk.open('tasks');
  add(b, 'Call the printer');
  await rest(park, b);
  b.desk.undo();
  await rest(park, b);
  b.desk.redo();
  await rest(park, b);
  await asks(b);
  const has = () => b.was('tasks').querySelectorAll('.tk1').some((one) => /^Call the printer/.test(one.textContent));
  for (const [back, isThere] of [[1, true], [2, false], [3, true], [4, false]]) {
    b.draw(back * 24);
    assert.ok(b.isPast(), 'it can be proved');
    assert.equal(has(), isThere, `${back} back`);
    b.letGo();
    b.settle();
  }
});

test('a task that is refused is asked about in its own words, also after a reload, until it is saved', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  b.desk.open('tasks');
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  add(b, 'Call the printer');
  await until(b, () => b.has('.note.asks'), 'it is refused');
  b.settle(); // the list follows in the next picture
  assert.equal(row(b, 'Call the printer'), undefined, 'it is no task');
  assert.match(b.text('.note.asks'), /^“Call the printer” was not saved. You can see this, but not change it/);
  b.click(b.button(/^Not Now$/, '.note.asks button'));
  const later = await again(park, b);
  assert.match(later.text('.note.asks'), /^“Call the printer” was not saved/);
  later.click(later.button(/^Try Again$/, '.note.asks button'));
  await until(later, () => park.store.list('osTask').some(({ title }) => title === 'Call the printer'), 'it is saved');
  assert.ok(!(await again(park, later)).has('.note.asks'));
});

test('a new task you have ticked already is asked about too when only the task is refused, after a reload', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  b.desk.open('tasks');
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'offline');
  add(b, 'Call the printer');
  b.click(row(b, 'Call the printer'));
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  b.net.cut = false;
  const later = await again(park, b);
  await until(later, () => later.has('.note.asks'), 'it is refused');
  assert.match(later.text('.note.asks'), /^“Call the printer” was not saved/);
  await until(later, () => park.store.list('osTask').some(({ title, state }) => !title && state === 'done'), 'your tick is saved, on a task without words');
  later.click(later.button(/^Try Again$/, '.note.asks button'));
  const saved = () => park.store.list('osTask').find(({ title }) => title === 'Call the printer');
  await until(later, () => saved(), 'it is saved');
  await until(later, () => later.store.state === 'live' && saved().state === 'done', 'and so is your tick');
  assert.equal(later.desk.content.all('task').find(({ title }) => title === 'Call the printer').state, 'done');
});

test('after a crash the half written words are on the line, and a task that was waiting for the net is saved', async () => {
  const park = await lend();
  const b = await comeIn(park, 'nora');
  b.desk.open('tasks');
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'offline');
  add(b, 'Order the tape');
  write(b, 'Call the pri');
  b.net.cut = false;
  const later = await again(park, b);
  later.desk.open('tasks');
  await until(later, () => later.has(LINE) && later.text(LINE) === 'Call the pri', 'every letter');
  await until(later, () => park.store.list('osTask').some(({ title }) => title === 'Order the tape'), 'the other one is saved');
  add(later, 'nter');
  await until(later, () => park.store.list('osTask').some(({ title }) => title === 'Call the printer'), 'and so is this');
  const last = await again(park, later);
  last.desk.open('tasks');
  last.settle();
  assert.equal(last.text(LINE), 'New Task', 'once');
});

test('somebody the content doesn’t know is You on their own desk, and never You on another', async () => {
  const place = new Place({ docs: kelvin() });
  const guest = await open('#write', { place, person: { id: 'account-7', name: 'Guest' } });
  const nora = await open('#write', { place, person: { id: 'nora', name: 'Nora Lind' } });
  add(guest, 'Call the printer');
  for (let i = 0; i < 4; i++) await breath(), nora.settle(), guest.settle();
  assert.deepEqual([owner(guest, 'Call the printer'), owner(nora, 'Call the printer')], ['You', 'Somebody']);
});
