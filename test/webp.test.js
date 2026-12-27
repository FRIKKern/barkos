import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxesOf, film } from '../tools/pictures/webp.js';

/** The film in the README: one file, with every picture in its place and for its time. Chrome itself is asked by tools/pictures.js. */

const box = (name, ...bytes) => Buffer.concat([Buffer.from(name), Buffer.from([bytes.length, 0, 0, 0]), Buffer.from(bytes), Buffer.alloc(bytes.length % 2)]);
function webp(...boxes) {
  const all = Buffer.concat([Buffer.from('WEBP'), ...boxes]);
  return Buffer.concat([Buffer.from('RIFF'), Buffer.from([all.length, 0, 0, 0]), all]);
}
const whole = { bytes: webp(box('VP8 ', 1, 2, 3)), x: 0, y: 0, w: 300, h: 200, ms: 1100 };
const part = { bytes: webp(box('VP8X', 0), box('ICCP', 9, 9), box('ALPH', 7), box('VP8L', 4, 5)), x: 260, y: 10, w: 40, h: 20, ms: 25 };
const at = (bytes, from) => bytes.readUIntLE(from, 3);

test('each picture has its place, its size and its time, and only the first takes the place of what was there', () => {
  const made = film({ w: 300, h: 200 }, [whole, part]);
  assert.equal(made.readUInt32LE(4), made.length - 8);
  const [head, how, ...pictures] = boxesOf(made);
  assert.deepEqual([head.name, how.name, ...pictures.map(({ name }) => name)], ['VP8X', 'ANIM', 'ANMF', 'ANMF']);
  assert.equal(head.inside[0], 0x12, 'it moves, and parts of it are see-through');
  assert.deepEqual([at(head.inside, 4), at(head.inside, 7)], [299, 199]);
  assert.equal(how.inside.readUInt16LE(4), 0, 'it goes round for ever');
  const [first, second] = pictures.map(({ inside }) => [0, 3, 6, 9, 12].map((from) => at(inside, from)));
  assert.deepEqual(first, [0, 0, 299, 199, 1100]);
  assert.deepEqual(second, [130, 5, 39, 19, 25]);
  assert.deepEqual(pictures.map(({ inside }) => inside[15]), [2, 0]);
});

test('only what draws a picture comes along, and not what it says about itself', () => {
  const [, , , { inside }] = boxesOf(film({ w: 300, h: 200 }, [whole, part]));
  assert.deepEqual(inside.subarray(16), Buffer.concat([box('ALPH', 7), box('VP8L', 4, 5)]));
});

test('a film that would show something else than it should is never made', () => {
  const size = { w: 300, h: 200 };
  assert.throws(() => film(size, []), /must be whole/);
  assert.throws(() => film(size, [part]), /must be whole/);
  assert.throws(() => film(size, [whole, { ...part, x: 261 }]), /even place/);
  assert.throws(() => film(size, [whole, { ...part, x: 262 }]), /reaches outside/);
  assert.throws(() => film(size, [whole, { ...part, ms: 2.5 }]), /no number/);
  assert.throws(() => film(size, [{ ...whole, bytes: webp(box('ALPH', 1)) }]), /no picture/);
  assert.throws(() => film(size, [{ ...whole, bytes: whole.bytes.subarray(0, 21) }]), /cut short/);
  assert.throws(() => film(size, [{ ...whole, bytes: Buffer.from('JPEG, or something else') }]), /no WebP/);
});
