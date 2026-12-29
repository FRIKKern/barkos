import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { pictures } from '../../tools/icons/draw.js';
import { apps } from '../apps/index.js';
import { picture } from '../desk/dock.js';
import { icon, icons } from './ui.js';

const here = new URL('./dock/', import.meta.url);
const files = readdirSync(here).sort();
const read = (file) => readFileSync(fileURLToPath(new URL(file, here)), 'utf8');

/** Every point one of the two drawings goes through or bends towards, path by path. */
function outlines(file, size) {
  const [, drawing] = new RegExp(`<g class="${size}">(.*?)</g>`).exec(read(file));
  return [...drawing.matchAll(/ d="([^"]+)"/g)].map(([, path]) => {
    const points = [];
    let at = [0, 0];
    for (const [, letter, numbers] of path.matchAll(/([Mlc])([^Mlcz]+)/g)) {
      const flat = numbers.match(/-?(?:\d+\.?\d*|\.\d+)/g).map(Number);
      const from = letter === 'M' ? [0, 0] : at;
      for (let i = 0; i < flat.length; i += 2) points.push([from[0] + flat[i], from[1] + flat[i + 1]]);
      at = points.at(-1);
    }
    return points;
  });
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

test('the Dock icons are the ones the drawings make, in light and dark, and none is left over', () => {
  const drawn = Object.entries(pictures()).filter(([file]) => file.startsWith('src/icons/dock/'));
  assert.deepEqual(files, drawn.map(([file]) => file.replace('src/icons/dock/', '')).sort());
  for (const [file, text] of Object.entries(pictures())) {
    assert.ok(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8') === text, `${file} is not as it is drawn: node tools/icons/draw.js`);
  }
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
      const [shadow, edge, face, ...mark] = outlines(file, size);
      for (const side of [...reach(edge), ...reach(face)]) assert.equal(side % pixel, 0, `${file} has a soft edge at ${side}`);
      assert.ok(mark.length > 0, `${file} has a mark`);
      for (const side of reach([shadow, edge, face, ...mark].flat())) assert.ok(side > 0 && side < 48, `${file} reaches ${side} of 48`);
    }
    const table = outlines('sheets-light.svg', size)[3];
    for (const [i, name] of ['left', 'right', 'top', 'foot'].entries()) assert.equal(reach(table)[i] % pixel, 0, `the table is soft at its ${name}`);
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
