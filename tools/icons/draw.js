/**
 * Draws the Dock's icons, one file for each name and theme, and the picture of the whole family. See README.md.
 *
 *   node tools/icons/draw.js
 */
import { writeFileSync } from 'node:fs';
import { marks } from './marks.js';
import { moved, side, written } from './shapes.js';

const THEMES = /** @type {const} */ (['light', 'dark']);

/** The mark is `ink`. The tile is its shadow on the tray, its edge, and its face from the top down: opaque but for the shadow. */
const LOOKS = {
  light: { ink: '#1c1a17', face: ['#fafaf9', '#f6f6f4'], edge: ['#dfdfde', '#dbdbd9'], shadow: 0.11, tray: '#e1e1df', wall: '#ececed' },
  dark: { ink: '#ede9e2', face: ['#313136', '#2c2c31'], edge: ['#49494e', '#3c3c41'], shadow: 0.45, tray: '#1f1f20', wall: '#101011' },
};

/**
 * Where the two drawings lie in a picture of 48 by 48. `pixel` is one pixel at the size it is meant for, and the tile is on
 * whole pixels there. `unit` is one unit of the mark. The big one stands a pixel and a half low: over it is the room to grow.
 */
const SIZES = {
  big: { pixel: 1, x: 3, y: 5, wide: 41, unit: 23 / 84 },
  small: { pixel: 2, x: 4, y: 4, wide: 40, unit: 28 / 84 },
};

/** Shown this wide or less, an icon is the small drawing. The Dock's grow from 48 by a transform, so there it is always the big one. */
const SMALL = 32;

/** A square whose sides begin to bend early and slowly, so its corners never look stuck on. */
function tile(x, y, wide) {
  const [right, foot, bend] = [x + wide, y + wide, wide * 0.29];
  const pull = bend * 0.285;
  return [
    side([x + bend, y], [right - bend, y]),
    side([right - bend, y], [right - pull, y], [right, y + pull], [right, y + bend]),
    side([right, y + bend], [right, foot - bend]),
    side([right, foot - bend], [right, foot - pull], [right - pull, foot], [right - bend, foot]),
    side([right - bend, foot], [x + bend, foot]),
    side([x + bend, foot], [x + pull, foot], [x, foot - pull], [x, foot - bend]),
    side([x, foot - bend], [x, y + bend]),
    side([x, y + bend], [x, y + pull], [x + pull, y], [x + bend, y]),
  ].flat();
}

/** @param {string} name @param {'light' | 'dark'} theme @param {'big' | 'small'} size */
function drawing(name, theme, size) {
  const { pixel, x, y, wide, unit } = SIZES[size];
  const { ink, shadow } = LOOKS[theme];
  const middle = wide / 2;
  const place = ([a, b]) => [x + middle + a * unit, y + middle + b * unit];
  const path = (paint, shapes) => `<path fill="${paint}" d="${shapes.map(written).join('')}"/>`;
  return [
    `<path opacity="${shadow}" d="${written(tile(x, y + 1.5 * pixel, wide))}"/>`,
    path(`url(#${theme}-edge)`, [tile(x, y, wide)]),
    path(`url(#${theme}-face)`, [tile(x + pixel, y + pixel, wide - 2 * pixel)]),
    ...marks[name][size].map(({ paint, shapes }) => path(paint === 'ink' ? ink : `url(#${theme}-face)`, shapes.map((one) => moved(one, place)))),
  ].join('');
}

/** An opening has the colours of the face behind it, so both are counted from the top of the tile. The edge is lit from above. */
function paints(theme) {
  const { face, edge } = LOOKS[theme];
  const fade = (name, [top, rest], until) =>
    `<linearGradient id="${theme}-${name}" gradientUnits="userSpaceOnUse" x2="0" y1="5" y2="${until}"><stop stop-color="${top}"/><stop offset="1" stop-color="${rest}"/></linearGradient>`;
  return fade('face', face, 46) + fade('edge', edge, 14);
}

const svg = (width, height, inside) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inside}</svg>\n`;

/** @param {string} name @param {'light' | 'dark'} theme */
export function icon(name, theme) {
  const choose = `<style>.small{display:none}@media(max-width:${SMALL}px){.big{display:none}.small{display:inline}}</style>`;
  const both = ['big', 'small'].map((size) => `<g class="${size}">${drawing(name, theme, /** @type {'big' | 'small'} */ (size))}</g>`);
  return svg(48, 48, `${choose}<defs>${paints(theme)}</defs>${both.join('')}`);
}

/** Every mark on its tray, and under it as it is drawn for 24 px. */
export function family() {
  const names = Object.keys(marks);
  const wide = names.length * 56 + 8;
  const band = (theme, i) => {
    const { wall, tray } = LOOKS[theme];
    const row = names.map((name, at) => `<g transform="translate(${28 + at * 56} 25)">${drawing(name, theme, 'big')}</g>`
      + `<g transform="translate(${40 + at * 56} 100) scale(.5)">${drawing(name, theme, 'small')}</g>`);
    return `<g transform="translate(0 ${i * 144})"><path fill="${wall}" d="M0 0h${wide + 40}v144H0z"/><rect x="20" y="20" width="${wide}" height="64" rx="18" fill="${tray}"/>${row.join('')}</g>`;
  };
  return svg(wide + 40, 288, `<defs>${THEMES.map(paints).join('')}</defs>${THEMES.map(band).join('')}`);
}

/** Every file this draws, and what is in it. @returns {Record<string, string>} */
export function pictures() {
  const icons = Object.keys(marks).flatMap((name) => THEMES.map((theme) => [`src/icons/dock/${name}-${theme}.svg`, icon(name, theme)]));
  return Object.fromEntries([...icons, ['tools/icons/family.svg', family()]]);
}

if (process.argv[1] === import.meta.filename) {
  for (const [file, text] of Object.entries(pictures())) writeFileSync(new URL(`../../${file}`, import.meta.url), text);
}
