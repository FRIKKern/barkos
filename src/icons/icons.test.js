import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { icon, icons } from './ui.js';

const here = new URL('./dock/', import.meta.url);
const pictures = (folder) => readdirSync(new URL(folder, here)).filter((file) => file.endsWith('.png')).sort();

/** Reads an RGBA picture of 8 bits: its size, and how solid it is at a point. */
function read(url) {
  const file = readFileSync(url);
  const width = file.readUInt32BE(16);
  const height = file.readUInt32BE(20);
  assert.deepEqual([...file.subarray(24, 26)], [8, 6], 'eight bits, with transparency');
  const parts = [];
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
  }
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * 4;
  const pixels = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const left = x < 4 ? 0 : pixels[y * row + x - 4];
      const up = y ? pixels[(y - 1) * row + x] : 0;
      const corner = x < 4 || !y ? 0 : pixels[(y - 1) * row + x - 4];
      pixels[y * row + x] = raw[y * (row + 1) + 1 + x] + guess(filter, left, up, corner);
    }
  }
  return { width, height, solid: (x, y) => pixels[y * row + x * 4 + 3] };
}

/** The five ways a PNG foretells a byte from its neighbours. */
function guess(filter, left, up, corner) {
  if (filter < 3) return [0, left, up][filter];
  if (filter === 3) return (left + up) >> 1;
  const [a, b, c] = [left, up, corner].map((near) => Math.abs(left + up - corner - near));
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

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

test('every Dock icon is there in light and dark, small and large', () => {
  const small = pictures('./');
  const names = [...new Set(small.map((file) => file.replace(/-(light|dark)\.png$/, '')))];
  assert.deepEqual(names.filter((name) => !name.includes('.')), ['agility', 'bin', 'bin-full', 'files', 'paint', 'pictures', 'scout', 'settings', 'sheets', 'tasks']);
  assert.deepEqual(small, names.flatMap((name) => [`${name}-dark.png`, `${name}-light.png`]).sort());
  assert.deepEqual(pictures('./large/'), small);
});

for (const [folder, size] of [['./', 192], ['./large/', 512]]) {
  test(`at ${size} px no Dock icon or shadow is cut off at the side of its picture`, () => {
    const clear = Math.round((size * 8) / 192);
    const files = pictures(folder);
    assert.ok(files.length > 0, 'there are pictures to look at');
    for (const file of files) {
      const { width, height, solid } = read(new URL(folder + file, here));
      assert.deepEqual([width, height], [size, size], file);
      assert.ok(solid(size / 2, size / 2) > 230, `${file} has something in the middle`);
      for (let along = 0; along < size; along++) {
        for (let deep = 0; deep < clear; deep++) {
          const far = size - 1 - deep;
          const most = Math.max(solid(along, deep), solid(along, far), solid(deep, along), solid(far, along));
          assert.ok(most === 0, `${file} reaches ${deep} px from the side`);
        }
      }
    }
  });
}
