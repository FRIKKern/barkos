import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layOut } from '../src/scenes.js';
import { readStyles, rulesOf } from './stand-in/boxes.js';
import { open } from './stand-in/browser.js';

/**
 * The columns of a table have room at every width its window can have. The stand-in measures no words, so this adds up what the
 * style sheets ask for. The longest name is as wide as Chrome drew it.
 */

const LONGEST_NAME = 96; // px, "United Kingdom" in the table on the page
const LEAST = 420; // px, the narrowest a window can be made: see windows.js
const PHONE = 343; // px, and the narrowest one is opened, on a phone: see scenes.js

const css = readStyles();
const numbers = (text) => text.match(/[\d.]+/g).map(Number);

/** The plain rules in their order, each with the widest window it holds for. */
const rules = [];
for (const [, most, inside, plain] of css.matchAll(/@container \(max-width: (\d+)px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}|@(?:media|keyframes)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}|([^{}@]+\{[^{}]*\})/g))
  for (const [, selectors, body] of (inside ?? plain ?? '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const selector of selectors.split(',')) rules.push({ selector: selector.trim(), body, most: most ? Number(most) : Infinity });

/** What a property is in a window this wide. @param {string} selector @param {string} name @param {number} wide */
function says(selector, name, wide) {
  const found = rules.findLast((rule) => rule.selector === selector && rule.most >= wide && new RegExp(`(?:^|[;\\s])${name}:`).test(rule.body));
  return found && new RegExp(`(?:^|[;\\s])${name}:\\s*([^;]+)`).exec(found.body)[1].trim();
}

/** How wide a row with columns must be, and how many of its children are left to fill them. @param {string} row @param {number} children @param {number} wide */
function columnsOf(row, children, wide) {
  const columns = says(row, 'grid-template-columns', wide).match(/minmax\([^)]*\)|\S+/g);
  const gap = says(row, '--cg', wide) ?? says(row, 'column-gap', wide);
  const widths = columns.map((column) => (column === '1fr' ? LONGEST_NAME : numbers(column)[0]));
  const shown = Array.from({ length: children }, (_, i) => i + 1).filter((n) => says(`${row} > :nth-child(${n})`, 'display', wide) !== 'none');
  const [, side] = numbers(says(row, 'padding', wide));
  return { needs: widths.reduce((sum, one) => sum + one, 0) + (columns.length - 1) * numbers(gap)[0] + 2 * side, columns: columns.length, shown };
}

test('the table shows whole columns at every width its window can have', async () => {
  const b = await open('#beside');
  const row = b.win('markets').querySelector('.tr');
  assert.equal(row.children.length, 8);
  const steps = new Set();
  for (let wide = PHONE; wide <= 1920; wide++) {
    const { needs, columns, shown } = columnsOf('.row', row.children.length, wide);
    const [, margin] = numbers(says('.row', 'margin', wide));
    assert.ok(needs + 2 * margin <= wide, `at ${wide} px the columns need ${needs + 2 * margin}`);
    assert.equal(shown.length, columns, `at ${wide} px ${shown.length} things stand in ${columns} columns`);
    for (const always of [1, 4, 8]) assert.ok(shown.includes(always), `at ${wide} px the market, its stock or its status is gone`);
    steps.add(columns);
  }
  assert.deepEqual([...steps], [3, 4, 5, 6, 8]);
});

test('so does the table on the page', async () => {
  const b = await open('#beside');
  const [head, row] = ['.cap', '.lr'].map((one) => b.win('launch').querySelector(one));
  assert.deepEqual([head.children.length, row.children.length], [5, 5]);
  const [most, sides] = [numbers(says('.col', 'width', LEAST))[0], numbers(says('.col', 'max-width', LEAST))[1]];
  for (const one of ['.cap', '.lr'])
    for (let wide = PHONE; wide <= 1920; wide++) {
      const { needs, columns, shown } = columnsOf(one, 5, wide);
      assert.ok(needs <= Math.min(most, wide - sides), `at ${wide} px ${one} needs ${needs} and has ${Math.min(most, wide - sides)}`);
      assert.equal(shown.length, columns);
      for (const always of [2, 3, 5]) assert.ok(shown.includes(always), `at ${wide} px the market, its percent or its status is gone`);
    }
});

for (const [w, h, markets] of [[375, 667, 4], [390, 844, 7], [480, 960, 7], [480, 1040, 7], [768, 1024, 7], [860, 1400, 7]])
  test(`on a high and narrow screen, ${w} × ${h}, the page stands above the table, ${markets} markets are seen whole, and what is said covers neither of them`, () => {
    const [page, table] = layOut('beside', { w, h }).map(({ place }) => place);
    assert.ok(page.y >= 32 && table.y === page.y + page.h + 16 && table.y + table.h <= h - 126, `the table ends at ${table.y + table.h}, and the message begins at ${h - 126}`);
    assert.ok(page.x >= 16 && page.x + page.w <= w - 16 && table.x === page.x && table.w === page.w);
    const ends = 48 + 64 + 33 + 6 + markets * 28;
    assert.ok(ends <= table.h, `the last of them ends at ${ends}, and the table at ${table.h}`);
    assert.ok(page.h >= 48 + 6 + 24 + 8 + 2 * 24, 'there is room for “Where we stand” and the sentence that changes, on two lines');
  });

for (const [w, h, markets] of [[360, 640, 8], [375, 667, 9], [390, 844, 14], [430, 932, 14], [480, 960, 14], [651, 1000, 14]])
  test(`on a phone, ${w} × ${h}, the table is as wide as the screen, ${markets} markets are seen whole, and so is the title of the page behind it`, () => {
    const [page, table] = layOut('desk', { w, h }).map(({ place }) => place);
    assert.ok(table.w >= PHONE && table.x >= 8 && table.x + table.w <= w - 8, `it stands from ${table.x} to ${table.x + table.w}`);
    assert.ok(page.y >= 32 && page.x === table.x && page.w === table.w && table.y - page.y >= 48);
    assert.ok(page.y + page.h < table.y + table.h && table.y + table.h <= h - 126, `the table ends at ${table.y + table.h}, and the message begins at ${h - 126}`);
    const left = table.h - (48 + 64 + 33 + 6 + markets * 28);
    assert.ok(left >= 0 && left <= 16, `under the last of them there are ${left} px`);
  });

for (const [w, h] of [[360, 640], [390, 844], [768, 1024]])
  test(`what you write on, at ${w} × ${h}, is as wide as the screen too, and the two behind show their titles`, () => {
    const places = layOut('write', { w, h }).map(({ place }) => place);
    for (const { x, w: wide } of places) assert.ok(x >= 8 && wide === w - 2 * x && wide >= PHONE);
    const [still, tasks, page] = places;
    assert.ok(tasks.y - still.y >= 48 && page.y - tasks.y >= 48 && page.y + page.h <= h - 126 && still.y >= 32);
    assert.ok(page.h >= 300 && still.y + still.h < page.y + page.h && tasks.y + tasks.h < page.y + page.h);
  });

for (const h of [844, 480])
  test(`on a phone ${h} px high, what is opened from the Dock lies on the screen, whole`, async () => {
    const b = await open('#desk', { size: { w: 390, h } });
    for (const file of ['tasks', 'still']) {
      b.desk.open(file);
      b.settle();
      const { left, top, right, bottom } = b.win(file).getBoundingClientRect();
      assert.ok(left >= 8 && right <= 382 && top >= 32 && bottom <= h - 76, `${file} stands from ${left}, ${top} to ${right}, ${bottom}`);
    }
  });

test('on a phone a window doesn’t jump out over the edge when you take hold of its side', async () => {
  const b = await open('#desk', { size: { w: 390, h: 844 } });
  const side = b.win('markets').querySelector('[data-edge="e"]');
  const from = b.middle(side);
  b.fire(side, 'pointerdown', from);
  for (const type of ['pointermove', 'pointerup']) b.fire(side, type, { ...from, clientX: from.clientX - 4 });
  b.settle();
  assert.equal(b.desk.windows.front().frame.place.w, 358);
});

/** Its words are as wide as Chrome drew them. Nothing here is about more people than you, and that is for pictures. */
test('on a phone search is never pushed off the edge of the menu bar', () => {
  const inside = /@media \(max-width: 479px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css)[1];
  const each = (selector) => 2 * Number(new RegExp(`${selector.replace(/[.()]/g, '\\$&')} \\{ padding: 0 (\\d+)px`).exec(inside)[1]);
  const words = [14, 43, 21, 23, 29, 48]; // the dog, Sheets, File, Edit, View and Window
  const menus = (pad) => 7 + words.reduce((sum, one) => sum + one + pad, 0) + 10;
  const theme = 28;
  assert.ok(menus(each('.menubar > .mi')) + 28 + theme <= 360 - 32, 'and there is room for one more person');
  assert.ok(menus(each('.menubar:has(.lent) > .mi:not(.lent)')) + (4 + 76 + each('.menubar > .mi') + 4) + 28 <= 375);
  assert.match(inside, /\.clock, \.menubar:has\(\.lent\) > \[data-do="theme"\] \{ display: none; \}/);
});

test('on a phone the message names no keys, for the phone has none', () => {
  assert.match(css, /@media \(pointer: coarse\), \(max-width: 480px\) \{ \.note \.k \{ display: none; \} \}/);
});

/** The stand-in is only roughly right about heights, so this phone is lower than any. That Italy is seen whole is measured in Chrome. */
test('on a low phone both windows are scrolled to what the scene is about, and on a large screen neither is', async () => {
  const down = async (size) => {
    const b = await open('#beside', { size });
    return [b.win('launch').querySelector('.page'), b.win('markets').querySelector('.rows')].map((box) => box.scrollTop > 0);
  };
  assert.deepEqual(await down({ w: 375, h: 560 }), [true, true]);
  assert.deepEqual(await down({ w: 1600, h: 1000 }), [false, false]);
});

for (const [w, h] of [[1280, 840], [1440, 900], [1470, 840], [1512, 860]])
  test(`what is said under the windows at ${w} × ${h} covers neither of them, and every market is seen`, () => {
    for (const { place } of layOut('beside', { w, h })) assert.ok(place.y + place.h <= h - 126 && place.h >= 48 + 64 + 33 + 6 + 14 * 28 + 16);
  });

for (const [w, h] of [[1280, 800], [1280, 840], [1440, 900], [1512, 860]])
  test(`at ${w} × ${h} the page is high enough for its two buttons`, () => {
    assert.ok(layOut('beside', { w, h })[0].place.h >= 650); // measured in Chrome at 1280 × 800: they end at 682 px, and the page begins at 46
  });

for (const [w, h] of [[1100, 850], [1194, 834]])
  test(`at ${w} × ${h} the page is narrow and its words need more lines, so it keeps all the height there is`, () => {
    const [{ place }] = layOut('beside', { w, h });
    assert.ok(place.w < 664 && place.h === h - 32 - 76 - 28);
  });

for (const [w, h] of [[1280, 720], [1280, 800], [1440, 900], [1470, 840], [1512, 860], [1600, 1000]])
  test(`side by side at ${w} × ${h} the table on the page has all its columns, and the one beside it the stock and the status`, () => {
    const [page, table] = layOut('beside', { w, h }).map(({ place }) => place.w);
    assert.equal(columnsOf('.lr', 5, page).columns, 5, `the page is ${page} px`);
    assert.ok(columnsOf('.row', 8, table).columns >= 4, `the table is ${table} px`);
  });

test('Share and the faces stay beside a title with no message', () => {
  for (const part of ['.pp', '.bt']) {
    assert.notEqual(says(`.document .tb ${part}`, 'display', LEAST), 'none');
    const withWords = `.document .tb:has(.sub:not(:empty)) ${part}`;
    assert.equal(says(withWords, 'display', 560), 'none');
    assert.notEqual(says(withWords, 'display', 561), 'none');
  }
});

test('in a window made small the page still says whether your words are saved, and every task can be read', () => {
  const longest = 'Not saved. Barkpark would not take this change, so it is not saved.'.length * 6.5; // px, in letters of 12
  assert.deepEqual([says('.tb .sub', 'white-space', LEAST), says('.tk1 .tx', 'white-space', LEAST), says('.list', 'overflow-y', LEAST)], ['normal', 'normal', 'auto']);
  for (let wide = LEAST; wide <= 1920; wide++) {
    const beside = [['.pp', 46], ['.bt', 81]].filter(([one]) => says(`.document .tb:has(.sub:not(:empty)) ${one}`, 'display', wide) !== 'none');
    const room = wide - 243 - beside.reduce((sum, [, px]) => sum + px, 0); // without the edges, the lights and the title
    assert.ok(Math.ceil(longest / (room * 0.85)) <= 3, `at ${wide} px it needs more than the three lines a title bar has`);
  }
});

for (const [w, h] of [[1093, 504], [1000, 600], [1280, 800]])
  test(`at ${w} × ${h} the still has room for its picture and its button, and ends where the page ends`, () => {
    const [still, list, page] = layOut('write', { w, h }).map(({ place }) => place);
    assert.ok(still.h >= 160 && list.h >= 190 && still.y + still.h === page.y + page.h);
  });

test('a message opened from the menu bar can scroll without bars along its edges', () => {
  const note = '.note[data-at="bar"]';
  assert.equal(says(note, 'overflow-y', 1000), 'auto');
  assert.equal(says(note, 'scrollbar-width', 1000), 'none');
});

/** Rules for screens from 480 px, at the given width. */
function desktop(wide) {
  const blocks = css.matchAll(/@media \(min-width: 480px\)(?: and \(max-width: (\d+)px\))? \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g);
  const plain = [...blocks].filter(([, most]) => !most || wide <= Number(most)).map(([, , body]) => body).join('\n');
  const rules = rulesOf(plain);
  return (selector) => rules.findLast((rule) => rule.selector === selector)?.body ?? '';
}

test('the trial and Offline leave room for two messages even with four faces in the menu bar', () => {
  const sign = numbers(says('.told', 'min-width', 1000))[0];
  const margin = numbers(says('.net', 'margin-right', 1000))[0];
  for (const wide of [1000, 1080]) {
    const rule = desktop(wide);
    const trial = /min-width: (\d+)px/.exec(rule('.menubar:has(.told) .lent'));
    assert.match(rule('.menubar:has(.told) .lent .dim'), /overflow: hidden; text-overflow: ellipsis;/);
    const short = rule('.menubar:has(.told):has(.lent) .net .dim').includes('display: none');
    // Pictures and its menus, four faces, search and theme, then the clock. Geist at 13 px, including margins.
    const fixed = 322 + 108 + 56 + 130;
    const needed = fixed + 2 * (sign + margin) + (trial ? Number(trial[1]) + 14 : 287) + (short ? 67 : 192);
    assert.ok(needed <= wide, `at ${wide} px the menu bar needs ${needed}`);
  }
});

test('the summary, the reminder and long words on a page can run to another line', () => {
  const rule = desktop(1000);
  assert.match(rule('.sum .say'), /white-space: normal; line-height: 20px;/);
  assert.match(rule('.under'), /white-space: normal;/);
  for (const part of ['h1', 'h2', 'p']) assert.match(rule(`.col ${part}`), /overflow-wrap: anywhere;/);
});
