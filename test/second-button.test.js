import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { FIELD, LINE, row as task } from './help/new-task.js';
import { sit, two } from './help/pages.js';
import { open } from './stand-in/browser.js';

/** The second button on a file or a task: a menu at the pointer, with what can be done with just that one. */

const PRESS = 'Write to the press list';
const file = (b, name) => b.all('.win.files .tr').find((one) => one.querySelector('.tx').textContent === name);
const lines = (b) => b.all('.menu:not(.leaving) button');
const line = (b, text) => lines(b).find((one) => one.textContent === text);
const says = (b) => lines(b).map((one) => one.textContent);
const front = (b) => b.desk.windows.front()?.id;
const state = (b, id) => b.desk.content.one('task', id)?.state;

const SECOND = { button: 2, buttons: 2 };
const CTRL = { ctrlKey: true, buttons: 1 };
/** Down, as a browser does it: the keys go along to what is pressed, unless it is told not to. */
function down(b, one, how, at = b.middle(one)) {
  b.fire(one, 'pointerdown', { ...at, ...how });
  if (!b.fire(one, 'mousedown', { ...at, ...how }).prevented) (one.closest('button, textarea, [tabindex]') ?? one).focus();
  return at;
}
/** And up again, in the same place. @returns {boolean} whether the browser's own menu comes up */
function second(b, one, how = SECOND, at = undefined) {
  const where = { ...down(b, one, how, at), ...how };
  b.fire(one, 'pointerup', where);
  if (!how.button) b.fire(one, 'click', where);
  return !b.fire(one, 'contextmenu', where).prevented;
}

async function files(size) {
  const b = await open('#desk', size && { size });
  b.desk.open('files');
  b.settle();
  return b;
}

test('on a file it chooses the file, and the menu at the pointer has what can be done with it', async () => {
  for (const how of [SECOND, CTRL]) {
    const b = await files();
    assert.ok(!second(b, file(b, 'Tasks'), how));
    assert.deepEqual(says(b), ['Open'], 'nobody can share it');
    b.press('Escape');
    b.settle();
    const at = { clientX: 412, clientY: 300 };
    assert.ok(!second(b, file(b, 'Launch markets'), how, at));
    const menu = b.one('.menu:not(.leaving)');
    assert.deepEqual([menu.style.left, menu.style.top], ['412px', '300px']);
    assert.equal(menu.getAttribute('aria-label'), 'Launch markets');
    assert.equal(b.text('.win.files .tr.on .tx'), 'Launch markets');
    assert.equal(front(b), 'files', 'and it isn’t opened');
    assert.deepEqual(says(b), ['Open', 'Share…']);
    b.click(line(b, 'Share…'));
    assert.match(b.text('.cmd'), /Share Launch markets with/);
    b.key('Escape');
    b.key('Escape');
    second(b, file(b, 'Tasks'), how);
    b.press('o');
    b.key('Enter');
    assert.equal(front(b), 'tasks');
  }
});

test('held, drawn and let go on a line it chooses that line; let go where it began it does not, whatever lies there', async () => {
  const b = await files();
  const one = file(b, 'Tasks');
  const corner = { clientX: 1590, clientY: 990 };
  down(b, one, SECOND, corner);
  const { style } = b.one('.menu');
  assert.ok(parseFloat(style.left) + 296 <= 1592 && parseFloat(style.top) + 36 <= 992, 'it is seen whole');
  b.fire(line(b, 'Open'), 'pointermove', { ...corner, buttons: 2 });
  b.fire(line(b, 'Open'), 'pointerup', { ...corner, button: 2 });
  assert.equal(front(b), 'files');
  assert.ok(b.has('.menu:not(.leaving)'), 'it has come in under the finger, and stays');
  b.press('Escape');
  for (const [x, y] of [[5, 5], [60, 8], [-3, 11]]) {
    const at = down(b, one, SECOND);
    const slipped = { clientX: at.clientX + x, clientY: at.clientY + y };
    b.fire(line(b, 'Open'), 'pointermove', { ...slipped, buttons: 2 });
    b.fire(line(b, 'Open'), 'pointerup', { ...slipped, button: 2 });
    assert.equal(front(b), 'files', `a hand that slips ${x}, ${y} px chooses nothing`);
    assert.ok(b.has('.menu:not(.leaving)'));
    b.press('Escape');
  }
  for (const [where, then] of [[() => b.one('.wall'), 'files'], [() => line(b, 'Open'), 'tasks']]) {
    down(b, one, SECOND);
    b.fire(where(), 'pointermove', { clientX: 700, clientY: 500, buttons: 2 });
    b.fire(where(), 'pointerup', { clientX: 700, clientY: 500, button: 2 });
    b.settle();
    assert.equal(front(b), then);
    assert.ok(!b.has('.menu'));
  }
});

test('on a task it ticks that one, or opens it again, and the press itself does neither', async () => {
  for (const how of [SECOND, CTRL]) {
    const b = await open('#write');
    for (const [says1, before, after] of [['Tick', 'open', 'done'], ['Open Again', 'done', 'open']]) {
      second(b, task(b, PRESS), how);
      b.settle();
      assert.equal(state(b, 'press'), before);
      assert.equal(b.one('.menu').getAttribute('aria-label'), PRESS);
      assert.deepEqual(says(b), [says1]);
      b.click(line(b, says1));
      assert.equal(state(b, 'press'), after);
    }
  }
});

test('if somebody else takes the task away the menu goes, and if they tick it first Tick doesn’t open it again', async () => {
  const { nora, mateo, run } = await two();
  const change = (set) => {
    const { type, id, rev } = mateo.desk.content.one('task', 'press');
    mateo.desk.commit({ label: 'Something', edits: [{ type, id, rev, set }] });
  };
  second(nora, task(nora, PRESS));
  change({ state: 'done' });
  await run(1500);
  assert.equal(task(nora, PRESS).querySelector('.ow').textContent, 'Mateo');
  nora.click(line(nora, 'Tick'));
  await run(500);
  assert.deepEqual([state(nora, 'press'), state(mateo, 'press')], ['done', 'done']);
  second(nora, task(nora, PRESS));
  assert.ok(line(nora, 'Open Again'));
  change({ title: null, who: null, state: null, order: null });
  await run(50);
  assert.ok(task(nora, PRESS) && !nora.has('.menu:not(.leaving)'), 'before it has gone from the list');
  const leaving = nora.all('.menu').length;
  second(nora, task(nora, PRESS));
  assert.equal(nora.all('.menu').length, leaving, 'nor does it come up for what is only seen still');
  await run(1500);
  assert.ok(!task(nora, PRESS));
});

test('ctrl that is held is sent again and again, and the menu it brought up stays; with another key it goes', async () => {
  const b = await files();
  b.window.navigator.platform = 'Win32';
  second(b, file(b, 'Tasks'), CTRL);
  b.press('Control', { ctrlKey: true, repeat: true });
  assert.ok(b.has('.menu:not(.leaving)'));
  b.press('f', { ctrlKey: true });
  assert.ok(!b.has('.menu:not(.leaving)'));
});

test('a window behind stays behind, and the words you are writing have the keys all the time', async () => {
  for (const how of [SECOND, CTRL]) {
    const b = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
    b.desk.open('files');
    b.desk.open('launch');
    b.settle();
    b.pen.at('Nora recommends');
    for (const one of [task(b, PRESS), file(b, 'Tasks')]) {
      second(b, one, how);
      assert.ok(b.has('.menu:not(.leaving)'));
      b.press('ArrowDown');
      b.key('Escape');
      assert.ok(!b.has('.menu'));
      assert.equal(front(b), 'launch');
      assert.ok(b.document.activeElement === b.pen.box);
    }
  }
});

test('a task that is being written keeps the browser’s own menu, and its words while another is ticked', async () => {
  const b = await open('#write');
  b.click(LINE);
  b.document.writes('Call the printer');
  assert.ok(second(b, b.one(FIELD)));
  assert.ok(!b.has('.menu'));
  second(b, task(b, PRESS));
  b.click(line(b, 'Tick'));
  assert.equal(state(b, 'press'), 'done');
  assert.ok(b.document.activeElement === b.one(FIELD));
  assert.equal(b.one(FIELD).value, 'Call the printer');
});
