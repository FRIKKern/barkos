import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { pictures } from '../../tools/icons/draw.js';
import { apps } from '../apps/index.js';
import { picture } from '../desk/dock.js';
import { icon, icons } from './ui.js';

const here = new URL('./dock/', import.meta.url);
const files = readdirSync(here).sort();
// as they are drawn now. That the files are the same is said in drawn.test.js, so a fault in a drawing is not noticed there first
const drawn = pictures();
const read = (file) => drawn[`src/icons/dock/${file}`];

/** The paths of one of the two drawings, each a row of closed shapes, and each shape as points along its curves. */
function outlines(file, size) {
  const [, drawing] = new RegExp(`<g class="${size}">(.*?)</g>`).exec(read(file));
  return [...drawing.matchAll(/<path (?:fill|opacity)="([^"]+)" d="([^"]+)"/g)].map(([, paint, path]) => ({ paint, shapes: path.split('z').filter(Boolean).map(along) }));
}
function along(path) {
  const points = [];
  for (const [, letter, numbers] of path.matchAll(/([Mlc])([^Mlc]+)/g)) {
    const flat = numbers.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number);
    const from = points.at(-1) ?? [0, 0];
    const [a, b, c] = [0, 2, 4].map((i) => [from[0] + flat[i], from[1] + flat[i + 1]]);
    if (letter !== 'c') points.push(a);
    else for (let t = 1 / 32; t <= 1; t += 1 / 32) points.push([0, 1].map((i) => (1 - t) ** 3 * from[i] + 3 * (1 - t) ** 2 * t * a[i] + 3 * (1 - t) * t * t * b[i] + t ** 3 * c[i]));
  }
  return points;
}
const reach = (points) => [0, 1].flatMap((side) => [Math.min, Math.max].map((most) => Number(most(...points.map((point) => point[side])).toFixed(2))));

test('every small icon draws itself, takes the colour of the text and stays silent', () => {
  for (const name of Object.keys(icons)) {
    const svg = icon(name);
    assert.match(svg, /currentColor/, name);
    assert.match(svg, /aria-hidden="true"/, name);
    assert.doesNotMatch(svg, /undefined|NaN|#[0-9a-f]{3}/i, name);
  }
});

test('a small icon that does not exist is an error, not an empty button', () => {
  assert.throws(() => icon('no-such-icon'), /no-such-icon/);
  assert.throws(() => icon('toString'), /toString/);
});

test('every app has a picture in the Dock, in both themes', () => {
  assert.ok(apps.length > 0, 'there are apps to look at');
  for (const { name, icon: drawing } of apps) {
    for (const theme of ['light', 'dark']) assert.ok(existsSync(new URL(picture(drawing, theme))), `${name}, ${theme}`);
  }
});

// a tile at 48 has its edges on whole numbers, and at 24 on even ones, since the frame is 48 for both
for (const [at, size, pixel] of [[48, 'big', 1], [24, 'small', 2]]) {
  test(`at ${at} px every Dock icon stands on whole pixels, and nothing is cut off at the side`, () => {
    assert.ok(files.length > 0, 'there are icons to look at');
    for (const file of files) {
      const [shadow, edge, face, ...mark] = outlines(file, size).map(({ shapes }) => shapes.flat());
      for (const side of [...reach(edge), ...reach(face)]) assert.equal(side % pixel, 0, `${file} has a soft edge at ${side}`);
      assert.ok(mark.length > 0, `${file} has a mark`);
      for (const side of reach([shadow, edge, face, ...mark].flat())) assert.ok(side > 0 && side < 48, `${file} reaches ${side} of 48`);
    }
    // its sides swell a little, so each one touches its pixel at the middle and lies a hair inside it elsewhere
    const table = reach(outlines('sheets-light.svg', size)[3].shapes.flat());
    for (const [i, name] of ['left', 'right', 'top', 'foot'].entries()) {
      assert.ok(Math.abs(table[i] / pixel - Math.round(table[i] / pixel)) < 0.05, `the table is soft at its ${name}: ${table[i]}`);
    }
  });
}

/** How far it is from a point to an outline. */
const away = ([x, y], outline) => Math.min(...outline.map(([ax, ay], i) => {
  const [bx, by] = outline[(i + 1) % outline.length];
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}));

for (const [at, size, pixel, air] of [[48, 'big', 1, 2], [24, 'small', 2, 1.8]]) {
  test(`at ${at} px there is ${air} px of air between the parts of every mark, all along where they meet`, () => {
    // the parts are the last ink: what lies under an opening is one piece, like the ring of the compass
    const parted = files.map((file) => ({ file, parts: outlines(file, size).filter(({ paint }) => /^#/.test(paint)).at(-1).shapes })).filter(({ parts }) => parts.length > 1);
    assert.equal(parted.length, files.length - 4, 'every mark but the wheel and the dog has parts');
    for (const { file, parts } of parted) {
      let [even, wider] = [0, 0];
      for (const [i, part] of parts.entries()) {
        const widths = part.map((point) => Math.min(...parts.filter((other) => other !== part).map((other) => away(point, other))) / pixel);
        const least = Math.min(...widths);
        assert.ok(Math.abs(least - air) < 0.05, `${file}: part ${i + 1} comes ${least.toFixed(2)} px from the next`);
        for (const [k, width] of widths.entries()) {
          const step = k ? Math.hypot(part[k][0] - part[k - 1][0], part[k][1] - part[k - 1][1]) : 0;
          if (width < air + 0.1) even += step;
          else if (width < air + 0.8) wider += step;
        }
      }
      assert.ok(even > wider, `${file}: the air is even for ${even.toFixed(1)} px, and opens up for ${wider.toFixed(1)}`);
    }
  });
}

// the needle is broad at its tip, so its shoulders come a little nearer to the ring than the tip itself: 1.69 px at 24
for (const [at, size, pixel, air, edge] of [[48, 'big', 1, 2, 2.6], [24, 'small', 2, 1.8, 1.4]]) {
  test(`at ${at} px the needle in the compass keeps clear of its ring, and the check in Tasks of the edge of its card`, () => {
    const cuts = (file) => outlines(file, size).slice(3).map(({ shapes }) => shapes);
    const least = (points, outline) => Math.min(...points.map((point) => away(point, outline))) / pixel;
    for (const theme of ['light', 'dark']) {
      const [, [hole], needle] = cuts(`scout-${theme}.svg`);
      assert.equal(needle.length, 2, 'the needle is parted once');
      for (const half of needle) {
        const clear = least(half, hole);
        assert.ok(clear > air - 0.15 && clear < air + 0.05, `the needle comes ${clear.toFixed(2)} px from the ring, ${theme}`);
      }
      const [[, card], [check]] = cuts(`tasks-${theme}.svg`);
      const [inside, round] = [reach(check), reach(card)];
      assert.ok(inside[0] > round[0] && inside[1] < round[1] && inside[2] > round[2] && inside[3] < round[3], `the check lies on its card, ${theme}`);
      const rim = least(check, card);
      assert.ok(rim > edge, `the check comes ${rim.toFixed(2)} px from the edge of its card, ${theme}`);
    }
  });
}

test('a Dock icon lies still, asks for nothing, and has no colour that says somebody is there', () => {
  assert.ok(files.length > 0, 'there are icons to look at');
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /<(animate|set|script|image|use|a)\b|animation|transition|href|https?:(?!\/\/www\.w3\.org\/2000\/svg")/, file);
    const colours = [...text.matchAll(/#([0-9a-f]{6})\b/g)].map(([, colour]) => [0, 2, 4].map((i) => parseInt(colour.slice(i, i + 2), 16)));
    assert.ok(colours.length > 0, `${file} is drawn with something`);
    for (const colour of colours) assert.ok(Math.max(...colour) - Math.min(...colour) < 16, `${file} has a colour in it: ${colour}`);
  }
});

test('an icon is the small drawing at 24 px and the big one in the Dock', () => {
  for (const file of files) {
    const [, most] = /\.small\{display:none\}@media\(max-width:(\d+)px\)\{\.big\{display:none\}\.small\{display:inline\}\}/.exec(read(file)) ?? [];
    assert.ok(Number(most) >= 24 && Number(most) < 48, `${file} changes at ${most} px`);
  }
});
