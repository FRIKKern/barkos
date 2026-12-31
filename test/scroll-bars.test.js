import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onBar } from '../src/desk/dom.js';
import { columnsOf, comesTo, numbers, says } from './help/widths.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

/**
 * The scroll bars are the browser's own, and the stand-in has none. So this adds up what the style sheets leave for one, and
 * says where on a box it was pressed.
 */

const BARS = [0, 15, 17]; // px a scroll bar takes: none while it lies over the content, and what a Mac and Windows keep for one that is always there

test('the page, the tasks, the files and the table show how much more there is, and only downwards', () => {
  for (const box of ['.page', '.list', '.rows']) {
    assert.equal(says(box, 'scrollbar-width', 1000), undefined, box);
    assert.deepEqual([says(box, 'overflow-y', 1000), says(box, 'overflow-x', 1000)], ['auto', 'hidden'], box);
  }
});

test('the numbers stand under their headings, with a scroll bar beside them and without', () => {
  for (const wide of [343, 419, 420, 721, 1112, 1920])
    for (const bar of BARS) {
      const out = says('.rows .row', '--out', wide);
      const [margin, padding] = ['margin-right', 'padding-right'].map((name) => comesTo(says('.rows .row', name, wide).replaceAll('var(--out)', out), wide, bar));
      const [head, inside] = ['margin', 'padding'].map((name) => numbers(says('.row', name, wide))[1]);
      assert.equal(bar + margin + padding, head + inside, `at ${wide} px with a bar of ${bar}`);
      assert.ok(margin >= -1 && padding >= 0, 'nothing of the row is lost under the bar');
      if (!bar) assert.deepEqual([margin, padding], [head, inside]);
    }
});

test('no word on the page moves when it grows past its window and gets a scroll bar', () => {
  for (const wide of [343, 420, 664, 696, 697, 816, 1920]) {
    const places = BARS.map((bar) => {
      const [, , , left] = /^(\S+) (\S+) (\S+) (.+)$/.exec(says('.col', 'margin', wide)).slice(1);
      const own = says('.col', 'margin-left', wide); // on a phone
      const most = comesTo(says('.col', 'max-width', wide), wide, bar);
      return [comesTo(own ?? left, wide, bar), Math.min(600, most)];
    });
    const across = Math.min(600, wide - (wide < 420 ? 40 : 96));
    for (const place of places) assert.deepEqual(place, [(wide - across) / 2, across], `at ${wide} px`);
  }
});

test('a page that lay behind the table shows all its words when it comes to the front, and none of them beside the table before', async () => {
  for (const [behind, out] of [[116, 92], [88, 64]])
    for (let wide = 420; wide <= 1112; wide++)
      for (const bar of BARS) {
        const measured = says('.back .page', 'container-type', wide) === 'inline-size';
        const before = measured ? comesTo(says('.back .page', 'padding-left', wide).replace('var(--bm)', `${behind}px`), wide) : 0;
        const room = measured ? wide - bar - before : wide;
        const left = before + comesTo(says('.back .col', 'margin', wide).replace('var(--bm)', `${behind}px`).split(' ').at(-1), room);
        const across = Math.min(600, comesTo(says('.back .col', 'max-width', wide) ?? says('.col', 'max-width', wide), room));
        assert.ok(left + across + 16 <= wide - bar, `at ${wide} px with a bar of ${bar} the words end at ${left + across}`);
        assert.ok(left >= out + 24, `at ${wide} px the words begin at ${left}, and the table at ${out}`);
        for (const one of ['.cap', '.lr']) assert.ok(columnsOf(one, 5, room).needs <= across + (bar === 17 ? 1 : 0), `at ${wide} px ${one} has ${across}`);
      }
  assert.equal(says('.back .page', 'scrollbar-gutter', 1000), 'stable', 'and no word moves when the bar comes');
});

/** Whether a grip on the window's edge is under a pointer this far right of its side and below its foot, or left of and above them when less than nothing. */
function covers(name, x, y, end, desk) {
  const own = (what) => comesTo(says(`.h.${name}`, what, 1000).replace('var(--end)', `${end}px`), 0, 0, desk);
  const inX = -own('right');
  const inY = -own('bottom');
  if (name === 'e') return x < inX && x > inX - own('width') && y < inY;
  if (name === 's') return y < inY && y > inY - own('height') && x < inX;
  const [w, h] = [own('width'), own('height')];
  const [px, py] = [x - inX + w, y - inY + h];
  if (px < 0 || py < 0 || px > w || py > h) return false;
  const cut = says('.h.se', 'clip-path', 1000);
  if (!cut) return true;
  const points = /polygon\((.*)\)/.exec(cut)[1].split(',').map((point) => point.trim().split(' ').map((n, i) => (n === '100%' ? [w, h][i] : parseFloat(n))));
  return points.reduce((inside, [ax, ay], i) => {
    const [bx, by] = points.at(i - 1);
    return ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax ? !inside : inside;
  }, false);
}
const steps = (from, to) => Array.from({ length: to - from }, (_, i) => from + i + 0.5);

test('all of a scroll bar can be pressed, down to the round corner, and the edge beside it is as easy to catch as ever', () => {
  const desk = 1280;
  for (const left of [200, 16, 8, 7, 4, 2, 0, -2]) {
    const end = desk - left; // where the window's side is: this much is left of the desk beside it
    const lent = Math.max(0, Math.min(3, 7 - left)); // at the very side of the desk there is nowhere else to take hold
    for (const x of steps(-17, -lent))
      for (const y of steps(-40, 0)) {
        if (x + lent > -12 && y > -12 && Math.hypot(x + lent + 12, y + 12) > 12) continue; // outside the round corner there is no window
        for (const name of ['e', 's', 'se']) assert.ok(!covers(name, x, y, end, desk), `${name} lies on the bar at ${x}, ${y} with ${left} px beside the window`);
      }
    const caught = steps(-10, 10).filter((x) => x < left && covers('e', x, -40, end, desk)).length;
    assert.ok(caught >= Math.min(7, left + 3), `${caught} px to catch the side by, with ${left} px beside the window`);
  }
  const corner = steps(-30, 30).flatMap((x) => steps(-30, 30).filter((y) => covers('se', x, y, 800, desk))).length;
  assert.ok(corner >= 15 * 15, `${corner} px to catch the corner by`);
});

test('a window knows how near the side of the desk it stands', async () => {
  const b = await open();
  const side = b.win('markets').querySelector('[data-edge="e"]');
  const from = { clientX: 900, clientY: 400 };
  b.fire(side, 'pointerdown', from);
  for (const type of ['pointermove', 'pointerup']) b.fire(side, type, { ...from, clientX: 940 });
  b.settle();
  const { x, w } = b.desk.windows.get('markets').frame.place;
  assert.equal(b.win('markets').style['--end'], `${x + w}px`);
});

/** Takes hold of a scroll bar, which the stand-in hasn't got: it says how wide the box is without it, and where it was pressed. */
function dragBar(b, box, room) {
  Object.assign(box, { clientWidth: box.offsetWidth - room, clientHeight: 300, scrollHeight: 900 });
  const at = { offsetX: box.offsetWidth - 6, pointerType: 'mouse' };
  b.fire(box, 'pointerdown', at);
  assert.ok(b.fire(box, 'mousedown', at).prevented, 'or the browser would take the caret away');
  b.fire(box, 'pointerup', at);
  b.settle();
}

for (const [when, room] of [['always there', 15], ['there only while you scroll', 0]]) {
  test(`with scroll bars that are ${when}, you can drag the page's and the tasks' and write on at the same letter`, async () => {
    const b = await open('#write');
    const pen = new Pen(b).at('Nora recommends', 15);
    const [before, front] = [pen.where, b.desk.windows.front().id];
    for (const box of [pen.box, b.one('.list')]) dragBar(b, box, room);
    assert.ok(b.document.activeElement === pen.box);
    assert.deepEqual([pen.where, b.desk.windows.front().id], [before, front]);
    pen.type(' warmly');
    assert.match(pen.where, /^Nora recommends warmly\|/);
  });

  test(`with scroll bars that are ${when}, a number stays half written while you look further down, in the table and on the page beside it`, async () => {
    const b = await open('');
    b.double('.tr[data-market="GB"] [data-stock]');
    b.write('.rows input', '73');
    const field = b.one('.rows input');
    const rows = b.one('.rows');
    for (const box of [rows, b.one('.page')]) dragBar(b, box, room);
    assert.ok(b.document.activeElement === field && field.isConnected && field.value === '73');
    assert.equal(b.desk.content.one('market', 'GB').stock, 6200);
    b.fire(rows, 'pointerdown', { offsetX: rows.offsetWidth - (room || 16) - 1 });
    assert.equal(b.desk.content.one('market', 'GB').stock, 73, 'a press beside the bar is a press on the table');
  });

  test(`with scroll bars that are ${when}, a file stays chosen while you look further down`, async () => {
    const b = await open();
    b.desk.open('files');
    b.settle();
    b.click('.files .tr');
    const { opens } = b.one('.files .tr.on').dataset;
    dragBar(b, b.one('.files .rows'), room);
    assert.equal(b.one('.files .tr.on').dataset.opens, opens);
  });
}

/** Some browsers tell us it was a finger only at the start of the tap. */
function tap(b, box, at) {
  for (const type of ['pointerdown', 'pointerup']) b.fire(box, type, { ...at, pointerType: 'touch' });
  const { prevented } = b.fire(box, 'mousedown', at);
  b.fire(box, 'click', at);
  b.settle();
  return !prevented;
}

for (const room of [15, 0])
  test(`a finger at the side of the files behind is a tap like any other, with ${room} px for a scroll bar`, async () => {
    const b = await open();
    b.desk.open('files');
    b.settle();
    b.tap(b.win('markets').querySelector('.title'));
    b.double('.tr[data-market="GB"] [data-stock]');
    b.write('.sheets .rows input', '73');
    const list = b.one('.files .rows');
    Object.assign(list, { clientWidth: list.offsetWidth - room, clientHeight: 300, scrollHeight: 900 });
    assert.equal(b.desk.windows.front().id, 'markets');
    assert.ok(tap(b, list, { offsetX: list.offsetWidth - 6 }), 'the keys may go where the finger went');
    assert.equal(b.desk.windows.front().id, 'files');
    assert.ok(b.document.activeElement === list);
    assert.equal(b.desk.content.one('market', 'GB').stock, 73, 'the number is saved, as when any window comes in front of it');
  });

test('where everything is in view there is no scroll bar to press, and the edge of the table is the table', async () => {
  const b = await open();
  b.double('.tr[data-market="GB"] [data-stock]');
  b.write('.rows input', '73');
  const rows = b.one('.rows');
  Object.assign(rows, { clientWidth: rows.offsetWidth, clientHeight: 300, scrollHeight: 300 });
  b.fire(rows, 'pointerdown', { offsetX: rows.offsetWidth - 6 });
  assert.equal(b.desk.content.one('market', 'GB').stock, 73);
});

test('a press on the page around the desk is on no scroll bar', async () => {
  const { document } = await open();
  assert.equal(onBar({ target: document, offsetX: 6 }), false);
});
