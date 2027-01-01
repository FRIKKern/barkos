import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, until } from './help/lent.js';
import { add, FIELD, hasKeys, row, saved, write } from './help/new-task.js';
import { two } from './help/pages.js';
import { No } from './store/fake-documents.js';

/** ⌘Z on the line a task is written on goes on to the desk when the letters are taken back, and a task that is gone can be had back with your tick on it. */

const ASKS = '.note.asks';
const redo = (b) => b.press('z', { metaKey: true, shiftKey: true });
const inEdit = (b, name) => {
  b.click(b.button(/^Edit$/, '.mi'));
  b.click(b.button(name, '.menu button'));
};

test('⌘Z takes back the letters and then the tasks, and ⇧⌘Z brings back the tasks and then the letters', async () => {
  const { place, nora, mateo, run } = await two();
  add(nora, 'Call the printer');
  add(nora, 'Order the tape');
  write(nora, 'Ord');
  await run(800);
  const has = () => ['Call the printer', 'Order the tape'].map((title) => Boolean(row(mateo, title)));
  const steps = async (does, stands) => {
    for (const [words, ...tasks] of stands) {
      does(nora);
      await run(800);
      assert.deepEqual([nora.one(FIELD).value, ...has()], [words, ...tasks]);
      assert.ok(hasKeys(nora), 'the line is still there to write on');
    }
  };
  const back = [['', true, true], ['', true, false], ['', false, false]];
  const on = [['', true, false], ['', true, true], ['Ord', true, true]];
  await steps((b) => b.command('z'), back);
  await steps(redo, on);
  await steps((b) => inEdit(b, /^Undo/), back);
  await steps((b) => inEdit(b, /^Redo/), on);
  assert.deepEqual(await saved(place), ['Call the printer', 'Order the tape']);
});

test('where ⌘Z finds nothing more to take back, ⇧⌘Z begins with the letters', async () => {
  const { nora, run } = await two();
  add(nora, 'Call the printer');
  nora.command('z');
  await run(800);
  write(nora, 'Ord');
  nora.command('z');
  nora.command('z');
  await run(800);
  redo(nora);
  await run(800);
  assert.equal(nora.one(FIELD).value, 'Ord');
  assert.equal(row(nora, 'Call the printer'), undefined, 'the task was taken back before they were written');
});

test('⇧⌘Z brings back what ⌘Z took after the letters, then the letters, and not first what was gone before them', async () => {
  const { nora, run } = await two();
  add(nora, 'Call the printer');
  add(nora, 'Order the tape');
  nora.command('z');
  await run(800);
  write(nora, 'Ord');
  nora.command('z');
  nora.command('z');
  await run(800);
  assert.equal(row(nora, 'Call the printer'), undefined);
  redo(nora);
  await run(800);
  redo(nora);
  await run(800);
  assert.ok(row(nora, 'Call the printer'));
  assert.equal(nora.one(FIELD).value, 'Ord');
  assert.equal(row(nora, 'Order the tape'), undefined);
});

test('while you are asked whether the task may go, ⇧⌘Z brings back the letters', async () => {
  const { nora, mateo, run } = await two();
  add(nora, 'Call the printer');
  write(nora, 'Ord');
  await run(800);
  mateo.click(row(mateo, 'Call the printer'));
  await run(800);
  nora.command('z');
  nora.command('z');
  await run(800);
  assert.match(nora.text(`${ASKS} span`), /^Mateo ticked/);
  redo(nora);
  assert.equal(nora.one(FIELD).value, 'Ord');
});

test('a letter after ⌘Z begins anew: ⇧⌘Z brings back that letter, and no task', async () => {
  const { nora, mateo, run } = await two();
  add(nora, 'Call the printer');
  write(nora, 'Ord');
  nora.command('z');
  nora.command('z');
  await run(800);
  write(nora, 'x');
  redo(nora);
  await run(800);
  assert.equal(nora.one(FIELD).value, 'x', 'there is nothing to do again after it');
  nora.command('z');
  assert.equal(nora.one(FIELD).value, '');
  redo(nora);
  await run(800);
  assert.equal(nora.one(FIELD).value, 'x');
  assert.equal(row(mateo, 'Call the printer'), undefined);
});

test('a task that couldn’t be taken back is not in the way: ⇧⌘Z brings back the letters', async () => {
  const park = await lend();
  const nora = await comeIn(park, 'nora');
  nora.desk.open('tasks');
  add(nora, 'Call the printer');
  add(nora, 'Order the tape');
  nora.command('z');
  await until(nora, () => nora.store.state === 'live' && !row(nora, 'Order the tape'), 'one is taken away before she writes');
  write(nora, 'Ord');
  nora.command('z');
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  nora.command('z');
  await until(nora, () => /You can see this, but not change it/.test(nora.document.body.textContent) && row(nora, 'Call the printer'), 'it is refused');
  redo(nora);
  assert.equal(nora.one(FIELD).value, 'Ord');
  assert.equal(row(nora, 'Order the tape'), undefined);
});

test('nor is a task that couldn’t be brought back: the next ⇧⌘Z brings back the letters', async () => {
  const park = await lend();
  const nora = await comeIn(park, 'nora');
  nora.desk.open('tasks');
  add(nora, 'Call the printer');
  write(nora, 'Ord');
  nora.command('z');
  nora.command('z');
  await until(nora, () => nora.store.state === 'live' && !row(nora, 'Call the printer'), 'it is taken away');
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  redo(nora);
  await until(nora, () => /You can see this, but not change it/.test(nora.document.body.textContent) && !row(nora, 'Call the printer'), 'it is refused');
  redo(nora);
  assert.equal(nora.one(FIELD).value, 'Ord');
});

for (const [choice, isBack] of [[/^Leave it so$/, false], [/^Put it back$/, true]])
  test(`a task that was taken away while you ticked it is asked about (${isBack ? 'it comes back, ticked' : 'it stays away'})`, async () => {
    const { nora, mateo, run } = await two();
    add(mateo, 'Call the printer');
    mateo.key('Escape');
    await run(800);
    mateo.command('z');
    nora.click(row(nora, 'Call the printer'));
    await run(800);
    assert.equal(nora.text(`${ASKS} span`), 'Mateo took “Call the printer” away while you ticked it.');
    for (const b of [nora, mateo]) assert.equal(row(b, 'Call the printer'), undefined);
    nora.click(nora.button(choice, `${ASKS} button`));
    await run(800);
    assert.ok(!nora.has(ASKS));
    for (const b of [nora, mateo]) assert.equal(row(b, 'Call the printer')?.classList.contains('done') ?? false, isBack);
    if (!isBack) return;
    assert.equal(nora.desk.content.all('task').find(({ title }) => title === 'Call the printer').who, 'mateo', 'it is still his');
    nora.command('z');
    await run(800);
    for (const b of [nora, mateo]) assert.equal(row(b, 'Call the printer'), undefined, 'and ⌘Z takes back what she chose');
  });

test('a task that is put back without a net is no answer to what somebody does with it meanwhile: she is asked', async () => {
  const park = await lend();
  const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
  for (const b of [nora, mateo]) b.desk.open('tasks');
  add(mateo, 'Call the printer');
  mateo.key('Escape');
  const task = () => park.store.list('osTask').find(({ title }) => title === 'Call the printer');
  const isLive = (b) => until(b, () => b.store.state === 'live', 'it is saved');
  await until(nora, () => row(nora, 'Call the printer'), 'Nora sees it');
  await isLive(mateo);
  nora.net.pull();
  mateo.desk.undo();
  await until(mateo, () => !task().who, 'it is taken away');
  nora.click(row(nora, 'Call the printer'));
  nora.net.cut = false;
  await until(nora, () => nora.has(ASKS), 'she is asked');
  await isLive(nora);
  nora.net.pull();
  await until(nora, () => nora.store.state === 'offline', 'the net is gone');
  nora.click(nora.button(/^Put it back$/, `${ASKS} button`));
  redo(mateo);
  await until(mateo, () => row(mateo, 'Call the printer'), 'he has it back');
  for (const state of ['done', 'open']) {
    mateo.click(row(mateo, 'Call the printer'));
    await until(mateo, () => task().state === state, `he leaves it ${state}`);
  }
  nora.net.cut = false;
  await until(nora, () => nora.has(ASKS), 'she is asked again');
  assert.equal(task().state, 'open', 'what he did stands');
  assert.equal(nora.text(`${ASKS} span`), 'Mateo opened “Call the printer” while you did the opposite.');
  nora.click(nora.button(/^Tick it$/, `${ASKS} button`));
  await until(mateo, () => task().state === 'done', 'and now it is her choice');
});

test('⌘Z of a tick on a task that is gone says so, and can put it back as it was before the tick', async () => {
  const { nora, mateo, run } = await two();
  add(mateo, 'Call the printer');
  mateo.key('Escape');
  await run(800);
  nora.click(row(nora, 'Call the printer'));
  await run(800);
  mateo.command('z');
  await run(800);
  mateo.click(mateo.button(/^Take it away$/, `${ASKS} button`));
  await run(800);
  nora.command('z');
  await run(800);
  assert.equal(nora.text(`${ASKS} span`), 'Mateo took “Call the printer” away after you ticked it.');
  nora.click(nora.button(/^Put it back$/, `${ASKS} button`));
  await run(800);
  for (const b of [nora, mateo]) assert.equal(row(b, 'Call the printer').classList.contains('done'), false);
});

test('if it comes back while you are asked, the question is about what stands there now', async () => {
  const { nora, mateo, run } = await two();
  add(mateo, 'Call the printer');
  mateo.key('Escape');
  await run(800);
  mateo.command('z');
  nora.click(row(nora, 'Call the printer'));
  await run(800);
  redo(mateo);
  await run(800);
  assert.ok(!/Put it back/.test(nora.text(ASKS)));
  nora.click(nora.button(/^Tick it$/, `${ASKS} button`));
  await run(800);
  for (const b of [nora, mateo]) assert.ok(row(b, 'Call the printer').classList.contains('done'));
});

for (const wasDone of [false, true])
  test(`on a Barkpark the question is still there after a reload, and the task comes back whole (it was ${wasDone ? 'done' : 'open'})`, async () => {
    const park = await lend();
    const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
    for (const b of [nora, mateo]) b.desk.open('tasks');
    add(mateo, 'Call the printer');
    mateo.key('Escape');
    if (wasDone) mateo.click(row(mateo, 'Call the printer'));
    const isDone = (b) => row(b, 'Call the printer')?.classList.contains('done');
    await until(nora, () => isDone(nora) === wasDone, 'Nora sees it');
    await until(mateo, () => mateo.store.state === 'live', 'it is saved');
    const task = () => park.store.list('osTask').find(({ title }) => title === 'Call the printer');
    const { who, order } = task();
    nora.net.pull();
    if (wasDone) mateo.desk.undo();
    mateo.desk.undo();
    await until(mateo, () => !task().who, 'it is taken away');
    nora.click(row(nora, 'Call the printer'));
    nora.net.cut = false;
    await until(nora, () => nora.has(ASKS), 'she is asked');
    const later = await again(park, nora);
    await until(later, () => later.has(ASKS), 'and again after a reload');
    assert.equal(later.text(`${ASKS} span`), `Mateo took “Call the printer” away while you ${wasDone ? 'opened it again' : 'ticked it'}.`);
    later.click(later.button(/^Put it back$/, `${ASKS} button`));
    await until(mateo, () => isDone(mateo) === !wasDone, 'it is back on his desk, as she left it');
    await until(later, () => later.store.state === 'live', 'it is saved');
    assert.deepEqual([task().who, task().order, task().state], [who, order, wasDone ? 'open' : 'done']);
    assert.ok(!(await again(park, later)).has(ASKS), 'and nobody is asked twice');
  });

test('a task that couldn’t be put back, for it stood there again, and is gone once more can be put back after a reload', async () => {
  const park = await lend();
  const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
  for (const b of [nora, mateo]) b.desk.open('tasks');
  add(mateo, 'Call the printer');
  mateo.key('Escape');
  const task = () => park.store.list('osTask').find(({ title }) => title === 'Call the printer');
  const takesAway = async () => {
    mateo.desk.undo();
    await until(mateo, () => mateo.store.state === 'live' && !task().who, 'it is taken away');
  };
  await until(nora, () => row(nora, 'Call the printer'), 'Nora sees it');
  await until(mateo, () => mateo.store.state === 'live', 'it is saved');
  nora.net.pull();
  await takesAway();
  nora.click(row(nora, 'Call the printer'));
  nora.net.cut = false;
  await until(nora, () => nora.has(ASKS) && nora.store.state === 'live', 'she is asked');
  nora.net.pull();
  await until(nora, () => nora.store.state === 'offline', 'the net is gone');
  nora.click(nora.button(/^Put it back$/, `${ASKS} button`));
  redo(mateo);
  await until(mateo, () => mateo.store.state === 'live' && task().who, 'he has it back');
  nora.net.cut = false;
  await until(nora, () => nora.has(ASKS), 'she is asked again');
  await takesAway();
  const later = await again(park, nora);
  await until(later, () => later.has(ASKS), 'and after a reload');
  assert.equal(later.text(`${ASKS} span`), 'Mateo took “Call the printer” away while you ticked it.');
  later.click(later.button(/^Put it back$/, `${ASKS} button`));
  await until(mateo, () => row(mateo, 'Call the printer')?.classList.contains('done'), 'it is back, with her tick');
});

for (const reload of [false, true])
  test(`a task that couldn’t be put back, though nobody was first, can be tried again${reload ? ' after a reload' : ''}`, async () => {
    const park = await lend();
    const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
    for (const b of [nora, mateo]) b.desk.open('tasks');
    add(mateo, 'Call the printer');
    mateo.key('Escape');
    await until(nora, () => row(nora, 'Call the printer'), 'Nora sees it');
    await until(mateo, () => mateo.store.state === 'live', 'it is saved');
    nora.net.pull();
    mateo.desk.undo();
    await until(mateo, () => mateo.store.state === 'live' && !row(mateo, 'Call the printer'), 'it is taken away');
    nora.click(row(nora, 'Call the printer'));
    nora.net.cut = false;
    await until(nora, () => nora.has(ASKS) && nora.store.state === 'live', 'she is asked');
    park.instead.push(() => new No(403, 'forbidden', 'not now'));
    nora.click(nora.button(/^Put it back$/, `${ASKS} button`));
    await until(nora, () => /You can see this, but not change it/.test(nora.document.body.textContent), 'it is refused');
    const b = reload ? await again(park, nora) : nora;
    await until(b, () => b.has(ASKS) && /^“Call the printer” was not saved/.test(b.text(ASKS)), 'she is told in its own words');
    b.click(b.button(/^Try Again$/, `${ASKS} button`));
    await until(mateo, () => row(mateo, 'Call the printer')?.classList.contains('done'), 'it is back, with her tick');
  });

for (const ticked of [false, true])
  test(`after a reload, with the task there again, ${ticked ? 'nobody is asked when it is ticked already' : 'you are asked whether your tick goes on it'}`, async () => {
    const park = await lend();
    const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
    for (const b of [nora, mateo]) b.desk.open('tasks');
    add(mateo, 'Call the printer');
    mateo.key('Escape');
    await until(nora, () => row(nora, 'Call the printer'), 'Nora sees it');
    await until(mateo, () => mateo.store.state === 'live', 'it is saved');
    nora.net.pull();
    mateo.desk.undo();
    await until(mateo, () => mateo.store.state === 'live' && !row(mateo, 'Call the printer'), 'it is taken away');
    nora.click(row(nora, 'Call the printer'));
    nora.net.cut = false;
    await until(nora, () => nora.has(ASKS) && nora.store.state === 'live', 'she is asked');
    park.instead.push(() => new No(403, 'forbidden', 'not now'));
    nora.click(nora.button(/^Put it back$/, `${ASKS} button`));
    await until(nora, () => nora.has(ASKS) && /was not saved/.test(nora.text(ASKS)) && !row(nora, 'Call the printer'), 'it is refused');
    redo(mateo);
    await until(mateo, () => row(mateo, 'Call the printer'), 'he has put it back');
    if (ticked) mateo.click(row(mateo, 'Call the printer'));
    await until(nora, () => row(nora, 'Call the printer')?.classList.contains('done') === ticked && mateo.store.state === 'live', 'and she sees it');
    const later = await again(park, nora);
    later.desk.open('tasks');
    await until(later, () => row(later, 'Call the printer') && later.store.state === 'live', 'the page is there again');
    if (!ticked) {
      await until(later, () => later.has(ASKS), 'she is asked');
      assert.equal(later.text(`${ASKS} span`), 'Mateo opened “Call the printer” while you did the opposite.');
      later.click(later.button(/^Tick it$/, `${ASKS} button`));
      await until(mateo, () => row(mateo, 'Call the printer').classList.contains('done'), 'her tick is on it');
    }
    assert.ok(!later.has(ASKS), 'nothing is asked now');
    assert.ok(!(await again(park, later)).has(ASKS), 'nor after one more reload');
  });

test('Try Again on a task that somebody has put back meanwhile asks about your tick, and doesn’t lose it', async () => {
  const park = await lend();
  const [nora, mateo] = [await comeIn(park, 'nora'), await comeIn(park, 'mateo')];
  for (const b of [nora, mateo]) b.desk.open('tasks');
  add(mateo, 'Call the printer');
  mateo.key('Escape');
  await until(nora, () => row(nora, 'Call the printer'), 'Nora sees it');
  await until(mateo, () => mateo.store.state === 'live', 'it is saved');
  nora.net.pull();
  mateo.desk.undo();
  await until(mateo, () => mateo.store.state === 'live' && !row(mateo, 'Call the printer'), 'it is taken away');
  nora.click(row(nora, 'Call the printer'));
  nora.net.cut = false;
  await until(nora, () => nora.has(ASKS) && nora.store.state === 'live', 'she is asked');
  park.instead.push(() => new No(403, 'forbidden', 'not now'));
  nora.click(nora.button(/^Put it back$/, `${ASKS} button`));
  await until(nora, () => nora.has(ASKS) && /was not saved/.test(nora.text(ASKS)) && !row(nora, 'Call the printer'), 'it is refused');
  redo(mateo);
  await until(nora, () => row(nora, 'Call the printer'), 'he has put it back');
  nora.click(nora.button(/^Try Again$/, `${ASKS} button`));
  assert.equal(nora.text(`${ASKS} span`), 'Mateo opened “Call the printer” while you did the opposite.');
  nora.click(nora.button(/^Tick it$/, `${ASKS} button`));
  await until(mateo, () => row(mateo, 'Call the printer').classList.contains('done'), 'her tick is on it');
  assert.ok(!(await again(park, nora)).has(ASKS), 'and nobody is asked twice');
});
