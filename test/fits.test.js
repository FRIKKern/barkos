import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measures } from '../src/desk/density.js';
import { layOut } from '../src/scenes.js';
import { bring } from '../src/start.js';
import { columnsOf, comesTo, numbers, says } from './help/widths.js';
import { readStyles, rulesOf } from './stand-in/boxes.js';
import { open } from './stand-in/browser.js';

/**
 * The columns of a table have room at every width its window can have. The stand-in measures no words, so this adds up what the
 * style sheets ask for (help/widths.js).
 */

const LEAST = 420; // px, the narrowest a window can be made: see windows.js
const PHONE = 343; // px, and the narrowest one is opened, on a phone: see scenes.js
const TAB = 304; // px, a table in a tab beside a conversation, on the smallest phone

const SMALLEST = 258; // px, the page on a phone of 640 × 360, on its side

const css = readStyles();

test('the table shows whole columns at every width its window can have', async () => {
  const b = await open('');
  const row = b.win('markets').querySelector('.tr');
  assert.equal(row.children.length, 8);
  const steps = new Set();
  for (let wide = TAB; wide <= 1920; wide++) {
    const { needs, columns, shown } = columnsOf('.row', row.children.length, wide);
    const [, margin] = numbers(says('.row', 'margin', wide));
    assert.ok(needs + 2 * margin <= wide, `at ${wide} px the columns need ${needs + 2 * margin}`);
    assert.equal(shown.length, columns, `at ${wide} px ${shown.length} things stand in ${columns} columns`);
    for (const always of [1, 3, 4, 8]) assert.ok(shown.includes(always), `at ${wide} px the market, a number that can be cited or its status is gone`);
    steps.add(columns);
  }
  assert.deepEqual([...steps], [4, 5, 6, 8]);
});

test('in the narrowest tables the longest name, the frame of somebody who is there and how it stands each have their room', () => {
  const [NAME, CODE, WORD] = [98, 32, 70]; // px, as Chrome drew “United Kingdom”, and “Customs” with its dot
  for (let wide = TAB; wide <= 560; wide++) {
    const widths = says('.row', 'grid-template-columns', wide).match(/minmax\([^)]*\)|\S+/g).map((one) => numbers(one)[0]);
    const [[first], [stock, status]] = [widths, widths.slice(-2)];
    assert.ok(first >= NAME + (says('.tr .code', 'display', wide) === 'none' ? 0 : CODE), `at ${wide} px the name has ${first}`);
    const [frame, out] = [numbers(says('.who', 'width', wide))[0], numbers(says('.who', 'right', wide))[0]];
    assert.ok(frame - out + 4 <= stock + numbers(says('.row', '--cg', wide))[0], `at ${wide} px the frame lies on the orders`);
    const isSign = says('.tr .st', 'font-size', wide) === '0';
    assert.equal(isSign, status < WORD, `at ${wide} px how it stands has ${status}`);
    if (isSign) assert.ok(says('.tr .st.ready u', 'border', wide), 'what is ready has a sign too, and not only what is not');
  }
});

test('so does the table on the page', async () => {
  const b = await open('');
  const [head, row] = ['.cap', '.lr'].map((one) => b.win('launch').querySelector(one));
  assert.deepEqual([head.children.length, row.children.length], [5, 5]);
  const most = numbers(says('.col', 'width', LEAST))[0];
  for (const one of ['.cap', '.lr'])
    for (let wide = SMALLEST; wide <= 1920; wide++) {
      const { needs, columns, shown } = columnsOf(one, 5, wide);
      const [left, right] = ['left', 'right'].map((side) => -comesTo(says('.live', `margin-${side}`, wide) ?? '0px', wide)); // how far it reaches out beside the words
      const has = Math.min(most, comesTo(says('.col', 'max-width', wide), wide)) + left + right;
      assert.ok(needs <= has, `at ${wide} px ${one} needs ${needs} and has ${has}`);
      assert.ok(left >= 0 && right >= 0 && right <= 44, `at ${wide} px it reaches ${left} and ${right} px out, and the page ends 48 px beside the words`);
      assert.equal(shown.length, columns);
      for (const always of [2, 3, 5]) assert.ok(shown.includes(always), `at ${wide} px the market, its percent or its status is gone`);
    }
});

for (const [w, h, markets] of [[375, 667, 1], [390, 844, 7], [480, 960, 7], [480, 1072, 7], [768, 1024, 7], [860, 1400, 7]])
  test(`on a high and narrow screen, ${w} × ${h}, the page stands above the table, ${markets} markets are seen whole, and what is said covers neither of them`, () => {
    const [table, page] = layOut('', { w, h }).map(({ place }) => place);
    assert.ok(page.y >= 32 && table.y === page.y + page.h + 16 && table.y + table.h <= h - 126, `the table ends at ${table.y + table.h}, and the message begins at ${h - 126}`);
    assert.ok(page.x >= 16 && page.x + page.w <= w - 16 && table.x === page.x && table.w === page.w);
    const ends = 48 + 64 + 33 + 6 + markets * 28;
    assert.ok(ends <= table.h, `the last of them ends at ${ends}, and the table at ${table.h}`);
    assert.ok(page.h >= 48 + 6 + 24 + 8 + 2 * 24 + 16 + 3 * 24 + 12 + 28 + 5, 'there is room for what we decide today, from its heading to its two buttons');
  });

test('in the narrow picture in the README the table on the page is seen whole, and the one under it ends right under Italy', () => {
  const [table, page] = layOut('', { w: 480, h: 1072 }).map(({ place }) => place);
  assert.ok(page.h >= 524, `the page is ${page.h} px`); // added up from the style sheets; npm run pictures measures it in Chrome and stops if it is cut
  assert.equal(table.h, 48 + 64 + 33 + 6 + 7 * 28 + 5);
});

test('on a narrow page only the first letter of a name is drawn, on the line it belongs to, with room of its own', () => {
  const [cursor, name] = ['.col p .car:has(.tag.up)', '.col p .tag.up'];
  for (const wide of [PHONE, LEAST, 448, 663]) {
    const [room, needs] = [says(cursor, 'padding-right', wide), says(name, 'width', wide)];
    assert.ok(room && room === needs, `at ${wide} px it has ${room} and needs ${needs}`);
    // 5 px before it, up to 11 for the letter itself, and then as much air as it is high, so the next one begins outside
    assert.ok(/^(1[6-9]|20)px$/.test(room), `at ${wide} px one letter has ${room}`);
    assert.equal(says(cursor, 'display', wide), 'inline', `at ${wide} px a line can break between the letter and the word it belongs to`);
    assert.equal(says(`${cursor}::after`, 'content', wide), '"\\2060"', `at ${wide} px a line can break before the letter when the sentence ends with it`);
    assert.deepEqual([says(cursor, 'vertical-align', wide), says(`${cursor}::before`, 'top', wide)], ['baseline', '1px'], `at ${wide} px the cursor stands beside its line`);
    assert.deepEqual(['top', 'overflow', 'letter-spacing'].map((what) => says(name, what, wide)), ['1px', 'hidden', '1em']);
  }
  assert.deepEqual([says(cursor, 'padding-right', 664), says(`${cursor}::after`, 'content', 664), says(name, 'width', 664), says('.tag.up', 'top', 664)], [undefined, undefined, undefined, '-18px'], 'and on a wide one all of it stands over the line');
});

test('the marked words can go on to the next line, whatever rule it is that reaches them', async () => {
  const b = await open('#write');
  const [marked] = b.all('.col p .mk');
  // every rule at every width. A neighbour or a state it asks for is taken as given, so it reaches at least as far as in a browser
  const asIfSo = (selector) => selector.replace(/[^\s>+~]+\s*[+~]\s*/g, '').replace(/:[\w-]+(\([^()]*\))?/g, '').trim();
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors.split(/,(?![^(]*\))/).map((one) => ({ selector: one.trim(), body })));
  const own = rules.filter(({ selector }) => !/^@|::/.test(selector)); // what is drawn before and after them is not the words
  for (const [words, display] of [[marked, 'inline'], [marked.closest('p'), 'block']]) {
    const found = own.filter(({ selector }) => words.matches(asIfSo(selector)));
    assert.ok(found.length > 0, `there is a rule for the ${words.tag}`);
    for (const { selector, body } of found) {
      assert.doesNotMatch(body, /nowrap|white-space:\s*pre\s*(?:;|$)/, `${selector} keeps them together`);
      for (const [, is] of body.matchAll(/(?:^|[;\s])display:\s*([^;]+)/g)) assert.equal(is.trim(), display, `${selector} keeps them together`);
    }
  }
});

for (const [w, h, markets] of [[360, 640, 8], [360, 740, 11], [375, 667, 9], [390, 844, 14], [430, 932, 14], [480, 960, 14], [651, 1000, 14]])
  test(`on a phone, ${w} × ${h}, the table is as wide as the screen, ${markets} markets are seen whole, and so is the title of the page behind it`, () => {
    const [page, table] = layOut('desk', { w, h }).map(({ place }) => place);
    assert.ok(table.w >= PHONE && table.x >= 8 && table.x + table.w <= w - 8, `it stands from ${table.x} to ${table.x + table.w}`);
    assert.ok(page.y >= 32 && page.x === table.x && page.w === table.w && table.y - page.y >= 48);
    assert.ok(page.y + page.h < table.y + table.h && table.y + table.h <= h - 148, `the table ends at ${table.y + table.h}, and the message begins at ${h - 148}`);
    const left = table.h - (48 + 64 + 33 + 6 + markets * 28);
    assert.ok(left >= 0 && left <= 16, `under the last of them there are ${left} px`);
  });

for (const [w, h] of [[360, 640], [390, 844], [768, 1024]])
  test(`what you write on, at ${w} × ${h}, is as wide as the screen too, and the two behind show their titles`, () => {
    const places = layOut('write', { w, h }).map(({ place }) => place);
    for (const { x, w: wide } of places) assert.ok(x >= 8 && wide === w - 2 * x && wide >= PHONE);
    const [still, tasks, page] = places;
    assert.ok(tasks.y - still.y >= 48 && page.y - tasks.y >= 48 && page.y + page.h <= h - 148 && still.y >= 32);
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

/** Only the menus and, on a trial, the sign-in warning come before search. */
test('at 360 px the widest app name and the trial leave room for search', () => {
  const inside = /@media \(max-width: 479px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css)[1];
  const each = (selector) => {
    const rule = rulesOf(inside).find((one) => one.selector === selector);
    const padding = rule ? /padding: 0 (\d+)px/.exec(rule.body)[1] : numbers(says(selector, 'padding', 360) ?? '0')[1];
    return 2 * Number(padding);
  };
  const words = [14, 54, 21, 23, 29, 48]; // the dog, Pictures, File, Edit, View and Window
  const menus = (pad) => each('.menubar') / 2 - 9 + words.reduce((sum, one) => sum + one + pad, 0);
  assert.ok(menus(each('.menubar > .mi')) + 28 <= 360);
  const trial = each('.menubar:has(.lent) > .mi') || each('.menubar > .mi');
  assert.ok(menus(trial) + 4 + 76 + trial + 4 + 28 <= 360);
  assert.match(inside, /\.menubar:has\(\.lent\) > \.pp, \.menubar:has\(\.lent\) > \[data-do="theme"\] \{ display: none; \}/);
});

const narrowBar = /@media \(max-width: 639px\)[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css)?.[1] ?? '';
test('search comes before the faces, Offline and Viewing as', () => {
  assert.match(narrowBar, /\.menubar > \[data-do="search"\] \{ order: -1; \}/);
});

test('faces without room beside search leave the bar a whole face at a time', () => {
  assert.match(narrowBar, /\.menubar > \.pp \{ flex-wrap: wrap; align-content: flex-start; height: 20px; overflow: hidden; \}/);
});

test('at 480 px the clock goes whole', () => {
  assert.match(narrowBar, /\.clock \{ display: none; \}/);
});

test('on a phone the message names no keys, for the phone has none', () => {
  assert.match(css, /@media \(pointer: coarse\), \(max-width: 480px\) \{ \.note \.k \{ display: none; \} \}/);
});

/** The page as its style sheets lay it, line by line. How wide its letters are is added up and not measured: a picture in Chrome has the last word. */
function lay(win, { w, h }, place, density) {
  const { pt, lm, hm, lv, lr } = measures(density);
  const [page, column] = [win.querySelector('.page'), win.querySelector('.col')];
  const wide = Math.min(600, comesTo(says('.col', 'max-width', place.w), place.w));
  const lines = (one, letter) => Math.ceil((one.textContent.length * letter) / wide);
  const [first, second] = win.querySelectorAll('.decide button').map(({ textContent }) => textContent.length * 6.6 + 22);
  const above = { lead: lm, H2: hm, P: 8, more: 16, block: lv };
  let [y, before] = [pt, ''];
  for (const one of column.children.filter(({ classList }) => !classList.contains('others'))) {
    const kind = one.classList.contains('lead') ? 'lead' : one.classList.contains('live') || one.classList.contains('decide') ? 'block' : one.tag.toUpperCase();
    const high = one.classList.contains('live') ? 9 + lr * (1 + one.querySelectorAll('.lr').length) : one.classList.contains('decide') ? (first + 8 + second > wide ? 64 : 28) : kind === 'H1' ? 40 * lines(one, 15) : kind === 'lead' ? 26 * lines(one, 9) : 24 * lines(one, 7.5);
    const top = (y += kind === 'P' && before === 'P' ? above.more : (above[kind] ?? 0));
    one.getBoundingClientRect = () => ({ top: place.y + 48 + top - page.scrollTop, bottom: place.y + 48 + top + high - page.scrollTop });
    [y, before] = [y + high, kind];
  }
  page.getBoundingClientRect = () => ({ top: place.y + 48, bottom: place.y + place.h });
  Object.assign(page, { scrollTop: 0, scrollHeight: Math.max(y + 64, place.h - 48), clientHeight: place.h - 48 });
}

for (const [w, h, isWhole] of [[1280, 720, true], [1280, 800, true], [1440, 900, true], [1920, 1200, true], [1280, 640, false], [1280, 570, false], [390, 844, false], [430, 932, false], [390, 664, false], [375, 667, false], [768, 1024, false], [375, 553, false], [390, 480, false], [320, 568, false], [320, 497, false], [320, 454, false]])
  test(`opened at ${w} × ${h} the white button is seen without scrolling${isWhole ? ', and so is all of the page above it' : ''}`, async () => {
    const b = await open('', { size: { w, h } });
    const [win, { place, density, shows }] = [b.win('launch'), layOut('', { w, h }).at(-1)];
    const [page, button] = [win.querySelector('.page'), win.querySelector('.decide')];
    assert.match(button.textContent, /^Move 1,700 units/);
    lay(win, { w, h }, place, density);
    bring(win, shows);
    page.scrollTop = Math.min(page.scrollTop, page.scrollHeight + numbers(page.style['--more'] || '0px')[0] - page.clientHeight); // no browser goes further
    const [edge, box] = [page, button].map((one) => one.getBoundingClientRect());
    assert.ok(box.top >= edge.top && box.bottom <= edge.bottom, `it stands from ${box.top} to ${box.bottom}, and the page is seen from ${edge.top} to ${edge.bottom}`);
    assert.equal(page.scrollTop === 0, isWhole);
    if (isWhole) return;
    const cut = win.querySelector('.col').children.filter((one) => !one.classList.contains('others')).filter((one) => { const { top, bottom } = one.getBoundingClientRect(); return top < edge.top && bottom > edge.top && !(one.dataset.para === 'launch-why' && (edge.top - top) % 24 === 0); });
    assert.deepEqual(cut.map(({ textContent }) => textContent), [], 'no line is cut at the top');
    const why = win.querySelector('[data-para="launch-why"]').getBoundingClientRect();
    assert.ok(why.bottom - edge.top >= 24, 'nobody has to press a button without a word about what it costs');
  });

/** The stand-in is only roughly right about heights, so this phone is lower than any. That the button is seen is measured in Chrome. */
test('on a low phone both windows are scrolled to what the scene is about, and on a large screen neither is', async () => {
  const down = async (size) => {
    const b = await open('', { size });
    return [b.win('launch').querySelector('.page'), b.win('markets').querySelector('.rows')].map((box) => box.scrollTop > 0);
  };
  assert.deepEqual(await down({ w: 375, h: 560 }), [true, true]);
  assert.deepEqual(await down({ w: 1600, h: 1000 }), [false, false]);
});

for (const [w, h] of [[1280, 840], [1440, 900], [1470, 840], [1512, 860]])
  test(`what is said under the windows at ${w} × ${h} covers neither of them, and every market is seen`, () => {
    for (const { place } of layOut('', { w, h })) assert.ok(place.y + place.h <= h - 126 && place.h >= 48 + 64 + 33 + 6 + 14 * 28 + 16);
  });

for (const [w, h] of [[1280, 800], [1280, 840], [1440, 900], [1512, 860]])
  test(`at ${w} × ${h} the page is high enough for its two buttons`, () => {
    assert.ok(layOut('', { w, h }).at(-1).place.h >= 568); // added up from the style sheets: they end 555 px down in it
  });

for (const [w, h] of [[1100, 850], [1194, 834]])
  test(`at ${w} × ${h} the page is narrow and its words need more lines, so it keeps all the height there is`, () => {
    const { place } = layOut('', { w, h }).at(-1);
    assert.ok(place.w < 664 && place.h === h - 32 - 76 - 28);
  });

for (const [w, h] of [[1280, 720], [1280, 800], [1440, 900], [1470, 840], [1512, 860], [1600, 1000]])
  test(`side by side at ${w} × ${h} the table on the page has all its columns, and the one beside it the stock and the status`, () => {
    const [table, page] = layOut('', { w, h }).map(({ place }) => place.w);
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

test('in the narrowest window the summary over the table is read whole, on the lines there is room for', () => {
  const longest = Math.max(...['units missing in three markets', 'orders wait for customs papers'].map(({ length }) => length)) * 7.6; // px, in letters of 16
  const figure = '1,700'.length * 21; // and of 40
  for (let wide = PHONE - 39; wide < LEAST; wide++) { // beside a conversation it is 304 px on the narrowest phone
    assert.deepEqual([says('.sum .say', 'white-space', wide), says('.sum .say', 'line-height', wide)], ['normal', '20px'], `at ${wide} px`);
    const [side] = numbers(says('.sum', 'padding', wide).replace('var(--sumt)', ''));
    const room = wide - 2 * side - figure - numbers(says('.say', 'margin-left', wide))[0];
    const more = says('.say::after', 'content', wide) !== 'none' ? ', two more at customs'.length * 6.2 : 0; // in letters of 13
    assert.equal(more > 0, wide >= 357, `at ${wide} px`);
    assert.ok(Math.ceil((longest + more) / (room * 0.85)) <= 2, `at ${wide} px it has ${room} px, and room for two lines`);
  }
  for (let wide = LEAST; wide <= 1200; wide++) assert.notEqual(Boolean(says('.say::after', 'content', wide)), says('.tot', 'display', wide) !== 'none', `at ${wide} px what waits at customs is said once`);
});

test('in a narrow search the results and the answer stand one above the other, inside both edges', () => {
  const narrow = /@media \(max-width: 735px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css)?.[1] ?? '';
  assert.match(narrow, /\.cmd \{ left: 8px; right: 8px; width: auto; margin-left: 0; \}/);
  assert.match(narrow, /\.two \{ flex-direction: column; \}/);
  assert.match(narrow, /\.ans \{ width: auto; height: 50%; \}/);
});

test('on its side the question stays above the answer and the last button can be scrolled into reach', () => {
  const small = /@media \(max-width: 735px\), \(max-height: 599px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css)?.[1] ?? '';
  assert.match(small, /\.cmd \{ top: 40px; \}/);
  assert.match(small, /height: min\(436px, calc\(100dvh - 109px\)\)/); // 40 above, 61 for the field and its line, 8 below
  assert.match(small, /\.av \{ overflow-y: auto;/);
});

test('what search asks for can be read whole, also on a phone', async () => {
  const [short, long] = ['Find a file or a person', 'Find a file, a person or something to do'];
  for (const [w, hint] of [[320, short], [390, short], [479, short], [480, long], [1280, long]]) {
    const b = await open('#desk', { size: { w, h: 844 } });
    b.ask('');
    assert.equal(b.one('.cmd input').getAttribute('placeholder'), hint, `at ${w} px`);
  }
});

test('the whole Dock stands on the screen, also on the narrowest phone', async () => {
  const b = await open('#desk', { size: { w: 320, h: 568 } });
  const wide = parseFloat(b.one('.dock').style.width);
  const [, narrow, scale] = /@media \(max-width: (\d+)px\) \{ \.dock \{ scale: ([\d.]+); transform-origin: 50% 100%; \} \}/.exec(css) ?? [0, 0, 1];
  assert.ok(wide * Number(scale) <= 320 - 16, `${wide} px, and ${scale} of it at 320`);
  assert.ok(wide <= Number(narrow) + 1 - 16, `${wide} px at ${Number(narrow) + 1}`);
});

test('one tap on the cross leaves search without opening a result', async () => {
  const b = await open('#desk', { size: { w: 390, h: 844 } });
  b.ask('tasks');
  b.click(b.button(/^Close search$/, '.cmd button'));
  assert.ok(!b.desk.palette.isOpen);
  assert.equal(b.desk.windows.front().id, 'markets');
  assert.match(css, /\.cmd \.close \{ display: flex; width: 44px; height: 44px; \}/);
});

test('the desk ends above the browser bar when it comes into view', () => {
  assert.match(css, /\.desk \{[^}]*height: 100vh; height: 100dvh;/);
});

test('under a finger the sign-in fields, stock and page use letters of 16 px and search keeps its own size', () => {
  assert.match(css, /@media \(pointer: coarse\) \{\s*\.pair input, \.cell input, \.page \{ font-size: 16px; \}\s*\}/);
  assert.equal(says('.cmd .in', 'font-size', 390), '20px');
});

test('the lights stand equally far from the corner in every window', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, who, what]) => who.split(',').some((one) => /\.(tb|ctl)$/.test(one.trim())) && /(^|[\s;])(padding|margin)[^:]*:/.test(what));
  assert.deepEqual(rules.map(([, who, what]) => `${who.trim()} ${/(?:padding|margin)[^;]*/.exec(what)[0]}`), ['.tb padding: 0 16px', '.ctl margin: 0 20px 0 -3px'], 'no app has a title bar with other sides');
});

test('a drag belongs to the title bar', () => {
  assert.equal(says('.tb', 'touch-action', 390), 'none');
});

test('a list at its end never pulls the desk along', () => {
  for (const root of ['html', 'body']) assert.equal(says(root, 'overscroll-behavior-y', 390), 'none');
});
