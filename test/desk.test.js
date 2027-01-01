import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { open } from './stand-in/browser.js';

/** Buttons under the finger, the menu bar, the Dock, tasks and the still, and two desks on one content. */

const box = (one) => one.getBoundingClientRect();
const scale = (one) => Number(/scale\(([\d.]+)/.exec(one.style.transform)?.[1] ?? 1);

// ---------- under the finger ----------

test('a button goes down in the first picture, lets go if you drag off it, and only acts if you let go on it', async () => {
  const b = await open('#write');
  const button = b.button(/^Move 1,700/, '.decide button');
  const at = b.middle(button);
  const off = { clientX: at.clientX + 400, clientY: at.clientY };
  b.fire(button, 'pointerdown', at);
  assert.ok(button.classList.contains('press'));
  b.frame();
  assert.ok(scale(button) < 1);
  b.run(100);
  assert.equal(scale(button), 0.985);
  b.fire(button, 'pointermove', off);
  assert.ok(!button.classList.contains('press'));
  b.fire(button, 'pointermove', at);
  assert.ok(button.classList.contains('press'));
  b.fire(button, 'pointerup', off);
  b.fire(button, 'click', off);
  b.settle();
  assert.equal(button.style.transform, '');
  assert.equal(b.store.waiting.length + b.store.known().length, 0, 'it acted though it was let go somewhere else');
  b.fire(button, 'pointerdown', at);
  b.fire(button, 'pointercancel', at);
  b.fire(button, 'click', at);
  assert.equal(b.store.known().length, 0, 'it acted though it was called off');
});

test('the keyboard has the same picture, and a button that can’t be used shakes its head', async () => {
  const b = await open('#write');
  const button = b.button(/^Remind Aiko/);
  button.focus();
  b.fire(button, 'keydown', { key: ' ' });
  b.frame();
  assert.ok(scale(button) < 1);
  b.fire(button, 'keyup', { key: ' ' });
  b.settle();
  assert.equal(button.style.transform, '');
  b.desk.viewAs('aiko');
  const move = b.button(/^Move 1,700/, '.decide button');
  b.tap(move);
  b.frame();
  assert.match(move.style.transform, /translate3d\([1-9]/);
  b.settle();
  assert.equal(b.store.known().length, 0);
});

// ---------- the menu bar ----------

test('a menu opens under the finger, slides to the next, and one stroke can choose', async () => {
  const b = await open();
  const title = (words) => b.button(words, '.mi');
  b.fire(title(/^File$/), 'pointerdown');
  assert.match(b.text('.menu'), /^New Page ?Open…K ?Share… ?Close Window$/);
  b.fire(title(/^View$/), 'pointermove', { buttons: 1 });
  assert.match(b.text('.menu'), /Light ?Dark ?All Markets ?Markets Not Ready ?View as Yourself ?View as Aiko/);
  b.fire(b.button(/^Markets Not Ready/, '.menu button'), 'pointerup');
  b.settle();
  assert.equal(b.all('.tr').length, 3);
  assert.equal(b.has('.menu'), false);
});

test('a menu answers the arrows and Escape', async () => {
  const b = await open();
  b.click(b.button(/^Edit$/, '.mi'));
  assert.ok(b.button(/^Undo/, '.menu button').disabled, 'there is nothing to undo');
  b.press('ArrowDown');
  assert.match(b.document.activeElement.textContent, /^Change Stock in the United Kingdom/, 'the grey ones are passed over');
  b.press('ArrowRight');
  assert.match(b.text('.menu'), /View as Aiko/);
  b.key('Escape');
  assert.equal(b.has('.menu'), false);
});

test('the Edit menu opens the cell, and the Window menu knows every window', async () => {
  const b = await open();
  b.click(b.button(/^Edit$/, '.mi'));
  b.click(b.button(/^Change Stock/, '.menu button'));
  assert.ok(b.has('.rows input'));
  b.key('Escape');
  b.click(b.button(/^Window$/, '.mi'));
  assert.match(b.text('.menu'), /Minimise ?Fill the Desk ?Left Half ?Right Half ?Launch markets ?Kelvin Two launch ?Front page still ?Tasks/);
  b.click(b.button(/^Tasks/, '.menu button'));
  assert.equal(b.all('.win.on')[0].dataset.file, 'tasks');
});

// ---------- the Dock ----------

test('the nearest icon grows but stays inside the tray, its neighbours feel it, and its name is there at once', async () => {
  const b = await open();
  const icons = b.all('.di');
  const size = (i) => scale(icons[i].querySelector('.ic'));
  const over = (i) => b.fire(icons[i], 'pointermove', { clientX: box(icons[i]).left + 24, clientY: box(icons[i]).top + 20 });
  over(2);
  assert.ok(b.light(icons[2].querySelector('.tip')) === 1, 'at once');
  b.run(400);
  assert.ok(size(2) > 1.14 && size(1) > 1.04 && size(1) < 1.12 && size(0) === 1);
  over(3);
  assert.deepEqual(b.all('.tip').map((tip) => b.light(tip)), [0, 0, 0, 1, 0, 0], 'one at a time');
  b.settle();
  // the tile begins at y 5 of 48, 3 px above its place, and grows from 90 % down
  const lift = Number(/,([-\d.]+)px/.exec(icons[3].querySelector('.ic').style.transform)[1]);
  const top = box(icons[3]).top - 3 + 43.2 + (5 - 43.2) * size(3) + lift;
  assert.ok(top - box(b.one('.dock')).top >= 2.9, `${top - box(b.one('.dock')).top} px are left`);
  b.fire(b.element, 'pointermove', { clientX: 20, clientY: 300 });
  assert.ok(!b.has('.di.named'), 'and gone at once');
  b.settle();
  assert.ok(icons.every((_, i) => size(i) === 1) && !b.has('.di.named'));
});

test('a dot says that it is open, a bar that it is in front, and one small bounce that it opens', async () => {
  const b = await open('#write');
  const sheets = b.button(/^Sheets/, '.di');
  const mark = sheets.querySelector('u');
  assert.equal(mark.className, '');
  b.tap(sheets);
  let highest = 0;
  for (let i = 0; i < 30; i++) {
    b.frame();
    highest = Math.min(highest, Number(/,([-\d.]+)px/.exec(sheets.querySelector('.ic').style.transform)?.[1] ?? 0));
  }
  assert.ok(highest < -4 && highest > -14, `it bounced ${highest} px`);
  assert.equal(mark.className, 'run f');
  b.click(b.win('launch').querySelector('.title'));
  assert.equal(mark.className, 'run');
});

// ---------- tasks and the still ----------

test('a task you tick travels to its place; one that is done elsewhere is ticked where it stands', async () => {
  const b = await open('#write');
  const order = () => b.all('[data-task]').map((line) => line.dataset.task).join(' ');
  const press = b.button(/Write to the press list/, '.tk1');
  const from = box(press).top;
  b.tap(press);
  const top = () => box(b.button(/Write to the press list/, '.tk1')).top;
  assert.ok(Math.abs(top() - from) < 0.6, 'it starts from where it stood');
  b.settle();
  assert.ok(top() > from + 60);
  assert.match(b.text('.todo'), /^Open4.*Done3/);
  b.command('z');
  b.settle();
  assert.match(b.text('.todo'), /^Open5.*Done2/);
  const was = order();
  b.click(b.button(/^Move 1,700/, '.decide button'));
  assert.equal(order(), was, 'something moved that nobody moved');
  assert.match(b.text('.todo'), /^Open4.*Done3/);
  b.click(b.win('tasks').querySelector('[data-window-act="away"]'));
  b.click(b.button(/^Tasks/, '.di'));
  assert.notEqual(order(), was, 'sorted when it is opened again');
});

test('the still is Aiko’s to approve: you can remind Aiko, or look as Aiko', async () => {
  const b = await open('#write');
  assert.equal(b.text('.under'), 'Waiting for AikoRemind Aiko');
  const button = b.button(/^Remind Aiko/);
  b.tap(button);
  b.run(120);
  assert.match(button.textContent, /Noted/);
  b.settle();
  assert.match(b.text('.under'), /Waiting for AikoReminder noted 14:20/);
  b.click(b.button(/^View$/, '.mi'));
  b.click(b.button(/View as Aiko/, '.menu button'));
  assert.match(b.text('.menubar'), /Viewing as Aiko/);
  b.click(b.button(/^Approve$/));
  assert.match(b.text('.under'), /Approved by you/);
  assert.ok(b.button(/Approve the still/, '.tk1').classList.contains('done'));
  b.command('z');
  b.settle();
  assert.match(b.text('.under'), /Waiting for your yes, Aiko/);
});

// ---------- reduced motion ----------

test('with reduced motion nothing travels or changes size, and everything still answers', async () => {
  const b = await open('#desk', { calm: true });
  assert.ok(b.element.classList.contains('calm'));
  const moved = new Set();
  const look = (ms) => {
    for (let t = 0; t < ms; t += 17) {
      b.frame();
      for (const one of b.all('[style]')) if (/translate3d|scale\(/.test(one.style.transform)) moved.add(one.className);
    }
  };
  b.ask('uk');
  look(200);
  b.press('Enter', { metaKey: true });
  look(700);
  assert.match(b.text('.sum'), /^493units missing in one market2,206 wait for customs/);
  b.tap(b.win('markets').querySelector('[data-window-act="away"]'));
  look(200);
  assert.equal(b.win('markets').style.display, 'none');
  b.tap(b.button(/^Sheets/, '.di'));
  look(200);
  assert.equal(b.win('markets').style.display, '');
  b.tap(b.button(/^Not ready/, '.seg button'));
  look(300);
  assert.deepEqual([...moved], []);
});

// ---------- together ----------

test('two people on the same content see each other’s changes, at the same pace', async () => {
  const place = new Place({ docs: kelvin() });
  const yours = await open('#write', { place });
  const theirs = await open('#desk', { place, person: { id: 'nora', name: 'Nora Lind' } });
  yours.tap(yours.button(/^Move 1,700/, '.decide button'));
  yours.settle();
  await new Promise((go) => setTimeout(go, 5));
  const stock = () => theirs.text('.tr[data-market="GB"] [data-stock-now]');
  assert.equal(stock(), '6,200');
  const seen = new Set();
  for (let i = 0; i < 30; i++) {
    theirs.frame();
    seen.add(stock());
  }
  assert.ok(seen.size > 8, 'the figure was seen to travel');
  assert.match(theirs.text('.sum'), /^493units missing in one market2,206 wait for customs/);
  assert.match(theirs.text('.page'), /We moved 1,700 units/);
});
