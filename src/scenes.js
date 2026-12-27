import { tall } from './apps/sheets/index.js';
import { tasks } from './apps/tasks/index.js';
import { isLow, measures } from './desk/density.js';

/**
 * How the desk is laid when it is opened, by the name in the address: `#desk`, `#write`, `#beside`, `#command`.
 *
 * @typedef {{ file: string, place: import('./desk/frame.js').Place, density: import('./desk/density.js').Density, behind?: number }} Laid
 */

const TOP = 32;
const DOCK = 76;
const STILL = 160; // px: its title bar, some of its picture and its button

/** @param {{ w: number, h: number }} size @returns {Laid[]} the window at the back first */
export function layOut(scene, size) {
  if (scene === 'write') return workspace(size);
  return scene === 'beside' ? pageBesideTable(size) : tableOverPage(size);
}

/** The page, with the tasks and the still beside it, all ending on one line. */
function workspace({ w, h }) {
  const free = h - TOP - DOCK;
  const low = isLow(h);
  const density = low ? 28 : 36;
  const gap = 16;
  const side = w < 1400 ? 380 : 400;
  const wide = Math.min(816, w - side - gap - 80);
  const high = low ? free - 28 : 777; // the page ends 64 px under its last button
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
 * word is cut. On a low screen there is no room for the sentence, so only the title bar shows.
 */
function tableOverPage({ w, h }) {
  const free = h - TOP - DOCK;
  const low = isLow(h);
  const density = low ? 28 : h < 1040 ? 32 : 36;
  const aside = low ? 64 : 92;
  const down = low ? 68 : 176 + measures(density).pt;
  const wide = Math.min(1112, w - 48 - aside * 2);
  const high = Math.min(tall(density), free - 32 - down);
  const x = Math.round((w - wide) / 2);
  const y = TOP + Math.max(16, Math.round((free - high - down) / 2));
  return [
    { file: 'launch', density, behind: aside + 24, place: { x: x - aside, y, w: Math.min(816, wide), h: Math.min(729, high + down - 40) } },
    { file: 'markets', density, place: { x, y: y + down, w: wide, h: high } },
  ];
}

/**
 * The page and the table side by side, ending on one line: what is changed in one is seen in the other. On a laptop the page
 * first gets what the table on it needs to show all its columns. The one beside it has fewer when it is narrow.
 */
function pageBesideTable({ w, h }) {
  const free = h - TOP - DOCK;
  const low = isLow(h);
  const density = low ? 28 : 36;
  const gap = 16;
  const room = Math.min(696 + 824, w - 64 - gap); // so wide the page keeps its lines, and the table its bars
  const page = Math.min(696, Math.max(Math.round(room * 0.46), Math.min(664, room - 480)));
  const table = room - page;
  const high = low ? free - 28 : 777;
  const x = Math.round((w - room - gap) / 2);
  const y = TOP + Math.round((free - high) / 2);
  return [
    { file: 'launch', density, place: { x, y, w: page, h: high } },
    { file: 'markets', density, place: { x: x + page + gap, y, w: table, h: high } },
  ];
}
