import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD, hasKeys, row, saved, TASKS, write } from './help/new-task.js';
import { breath } from './help/pages.js';
import { open } from './stand-in/browser.js';

/** Presses beside the line a task is written on: which of them are done with it, and which leave it alone. */

test('⌘K, a menu and the title bar leave the line alone, with the keys on it when they are gone', async () => {
  const b = await open('#write');
  write(b, 'Call the pri');
  b.command('k');
  b.settle();
  b.key('Escape');
  assert.ok(hasKeys(b));
  b.click(b.button(/^View$/, '.mi'));
  b.key('Escape');
  b.tap(b.win('tasks').querySelector('.tb'));
  b.settle();
  assert.equal(b.one(FIELD).value, 'Call the pri');
  assert.deepEqual(await saved(b.place), []);
});

test('ticking a task while the line is half written does both', async () => {
  const b = await open('#write');
  write(b, 'Call the printer');
  b.click(row(b, 'Translate the box insert to Polish'));
  await breath();
  assert.deepEqual(await saved(b.place), ['Call the printer']);
  assert.equal(b.desk.content.one('task', 'insert').state, 'open');
});

test('marking what you have written with the mouse adds nothing, also when you let go beside the line', async () => {
  const b = await open('#write');
  write(b, 'Call the pritner');
  b.fire(b.one(FIELD), 'pointerdown');
  b.fire(b.one(`${TASKS} .todo`), 'pointerup');
  b.fire(b.one(`${TASKS} .todo`), 'click'); // a browser gives it to what holds them both
  assert.ok(hasKeys(b));
  assert.deepEqual([b.one(FIELD).value, await saved(b.place)], ['Call the pritner', []]);
  b.click(`${TASKS} .todo`);
  assert.deepEqual(await saved(b.place), ['Call the pritner'], 'a press that begins there is another matter');
});
