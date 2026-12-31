import { tall } from './apps/sheets/index.js';
import { tasks } from './apps/tasks/index.js';
import { isLow, measures } from './desk/density.js';

/**
 * How the desk is laid when it is opened. With no name in the address the page is in front, with the table beside it. The
 * names are `#desk`, `#write` and `#command`.
 *
 * @typedef {{ file: string, place: import('./desk/frame.js').Place, density: import('./desk/density.js').Density, behind?: number, shows?: { from?: string[], last: string } }} Laid
 *   `shows`: what must be seen when there isn't room for all of it: down to `last`, from the earliest place in `from` there is room for
 */

const TOP = 32;
const DOCK = 76;
const STILL = 160; // px: its title bar, some of its picture and its button
const NOTE = 126; // from the bottom of the screen to the top of what is said there: see .note
const PAGE = 664; // so wide the table on the page has all its columns
const HEAD = 156; // of a table: all that stands above its markets, and 5 px under the last one, so no words of the next are seen
const WHOLE = 568; // so high a page of that width shows all it says, down to its two buttons
const LONG = 668; // and so high a narrower one, where the words need more lines
const DECIDES = 268; // so high a page on a phone shows what is to be decided, from its heading to its two buttons
const ASKS = 171; // and so low a one still shows the last of what is said, and the two buttons under it
const LEAD = 460; // so wide the words are when the first sentence of the page stands on one line
const LEAST = 420; // so narrow a window can be made by hand: see windows.js

/** The white button is what the page is opened for, so it is always seen. */
const BUTTON = { from: ['[data-para="lead"]', '[data-para="headline"]', '.live', '[data-para="launch-heading"]', '[data-para="launch-what"]', '[data-para="launch-why"]'], last: '.decide' };

/** What is free on each side of a window that is as wide as the screen. On the narrowest phones the table needs the rest. @param {number} w */
const aside = (w) => (w < 375 ? 8 : 16);

/** @param {{ w: number, h: number, phone?: boolean }} size @returns {Laid[]} the window at the back first */
export function layOut(scene, size) {
  if (scene === 'write') return workspace(size);
  return scene === 'desk' || scene === 'command' ? tableOverPage(size) : pageBesideTable(size);
}

/** The page, with the tasks and the still beside it, all ending on one line. */
function workspace({ w, h }) {
  const free = h - TOP - DOCK;
  const low = isLow(h);
  const density = low ? 28 : 36;
  const gap = 16;
  const side = w < 1400 ? 380 : 400;
  if (w - side - gap - 80 < LEAST) return pile(['still', 'tasks', 'launch'], w, h);
  const wide = Math.min(816, w - side - gap - 80);
  const high = low ? free - 28 : 727; // the page ends 64 px under its last button
  const list = Math.min(tasks.size(low)[1], high - gap - STILL); // on a very low screen the tasks are scrolled
  const x = Math.round((w - wide - gap - side) / 2);
  const y = TOP + Math.round((free - high) / 2);
  const right = x + wide + gap;
  return [
    { file: 'still', density, place: { x: right, y: y + list + gap, w: side, h: high - list - gap } },
    { file: 'tasks', density, place: { x: right, y, w: side, h: list } },
    { file: 'launch', density, place: { x, y, w: wide, h: high } },
  ];
}

/**
 * The table in the middle. The page behind it shows its title and its first sentence whole, then only its empty margin: no
 * word is cut. On a low screen there is no room for the sentence, so only the title bar shows. On a phone on its side the table needs that room too.
 */
function tableOverPage({ w, h, phone = false }) {
  const free = h - TOP - DOCK;
  const low = isLow(h);
  const out = low ? 64 : 92;
  const wide = Math.min(1112, w - 48 - out * 2);
  if (wide < LEAST) return pile(['launch', 'markets'], w, h);
  const lines = Math.min(816, wide) - (out + 24 - 48) - 96 < LEAD ? 2 : 1; // the words of a page behind begin where the table ends: see .back
  const left = lines > 1 ? h - 39 : h; // the second line and the room it needs, so every market is still seen under it
  const density = isLow(left) ? 28 : left < 1040 ? 32 : 36;
  const { pt, lm, hm } = measures(density);
  const down = phone && w > h ? 0 : low ? 68 : 48 + pt + 40 + lm + 26 * lines + Math.min(24, hm - 4); // over the heading that comes next
  const high = Math.min(tall(density), free - 32 - down);
  const x = Math.round((w - wide) / 2);
  const y = TOP + Math.max(16, Math.round((free - high - down) / 2));
  return [
    { file: 'launch', density, behind: out + 24, place: { x: x - out, y, w: Math.min(816, wide), h: Math.min(729, high + down - 40) } },
    { file: 'markets', density, place: { x, y: y + down, w: wide, h: high } },
  ];
}

/**
 * The page and the table side by side, ending on one line: what is changed in one is seen in the other. On a laptop the page
 * first gets what the table on it needs to show all its columns. The one beside it has fewer when it is narrow.
 */
function pageBesideTable({ w, h }) {
  if (w < 900 && h > w) return pageAboveTable(w, h);
  const free = h - TOP - DOCK;
  const low = isLow(h);
  const density = low ? 28 : 36;
  const gap = 16;
  const room = Math.min(696 + 824, w - 64 - gap); // so wide the page keeps its lines, and the table its bars
  const page = Math.min(696, Math.max(Math.round(room * 0.46), Math.min(PAGE, room - 480)));
  const table = room - page;
  // what just happened is said right under the windows, if the page still has room for all it says and the table for every market
  const clear = h - NOTE - 8 - (TOP + 14);
  const high = low ? (page >= PAGE && clear >= WHOLE ? clear : free - 28) : 727;
  const x = Math.round((w - room - gap) / 2);
  const y = low ? TOP + 14 : TOP + Math.round((free - high) / 2);
  return [
    { file: 'markets', density, place: { x: x + page + gap, y, w: table, h: high } },
    { file: 'launch', density, shows: BUTTON, place: { x, y, w: page, h: high } },
  ];
}

/**
 * The same two on a screen that is higher than it is wide, and what is said under them has room of its own. The table shows whole
 * markets down to Italy, the seventh, and on a low phone fewer: the page needs room for the button. The United Kingdom, which the
 * button changes, is always one of them. On the lowest there isn't room for both, so the page lies over the table.
 * @param {number} w @param {number} h */
function pageAboveTable(w, h) {
  const [side, gap, top, row] = [aside(w), 16, TOP + 14, 28];
  const both = h - NOTE - 8 - gap - top;
  const rows = Math.max(1, Math.min(7, Math.floor((both - DECIDES - HEAD) / row)));
  if (both - HEAD - row < ASKS) return pile(['markets', 'launch'], w, h).map((one) => (one.file === 'launch' ? { ...one, shows: BUTTON } : one));
  const wide = Math.min(696, w - 2 * side);
  const page = Math.min(wide < PAGE ? LONG : WHOLE, both - HEAD - rows * row);
  const place = { x: Math.round((w - wide) / 2), y: top, w: wide };
  return [
    { file: 'markets', density: 28, shows: { last: '[data-market="GB"]' }, place: { ...place, y: place.y + page + gap, h: both - page } },
    { file: 'launch', density: 28, shows: BUTTON, place: { ...place, h: page } },
  ];
}

/**
 * On a phone the windows lie one over the other, each as wide as the screen. Of those behind only the title bar is seen, and all
 * of it. A table ends under a whole market, also one that is brought to the front, and a message on two lines covers none of them.
 * @param {string[]} files the one at the back first @param {number} w @param {number} h @returns {Laid[]}
 */
function pile(files, w, h) {
  const [bar, row] = [56, 28]; // 8 px more than a title bar
  const down = bar * (files.length - 1);
  const under = h - NOTE - 22; // the button on its own line adds 18 px of words and a 4 px gap
  const room = under - (TOP + 14) - down;
  const whole = (most) => (most < HEAD + row ? most : Math.min(tall(28), HEAD + Math.floor((most - HEAD) / row) * row));
  const high = files.at(-1) === 'markets' ? whole(room) : Math.min(727, room);
  const wide = Math.min(816, w - 2 * aside(w));
  const x = Math.round((w - wide) / 2);
  const y = Math.min(under - high - down, TOP + Math.round((h - TOP - DOCK - high - down) / 2));
  // those behind end higher up, so that no edge of theirs is seen under the one in front
  const behind = (file, i) => (file === 'markets' ? whole : Number)(high + down - bar * i - 40);
  return files.map((file, i) => ({ file, density: 28, place: { x, y: y + bar * i, w: wide, h: file === files.at(-1) ? high : behind(file, i) } }));
}
