import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMotion } from '../src/motion/motion.js';
import { clockwork, PICTURE } from './help/clockwork.js';

function setUp(options) {
  const time = clockwork();
  return { time, motion: createMotion(time.window, options) };
}
const close = (a, b, within = 0.01) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

test('a thing arrives when it should, and goes a hair past its mark', () => {
  const { time, motion } = setUp();
  let most = 0;
  const value = motion.value(0, (x) => (most = Math.max(most, x)), 0.1);
  value.to(100, { rest: 200 });
  time.run(100);
  close(value.now, 79.2, 0.2);
  time.run(100);
  close(value.now, 99.7, 0.2);
  time.settle();
  assert.equal(value.now, 100);
  assert.ok(most > 100 && most < 100.5, `went to ${most}`);
});

test('turned round, it keeps its place and its speed', () => {
  const { time, motion } = setUp();
  const value = motion.value(0, undefined, 0.01);
  value.to(100, { rest: 300 });
  time.run(120);
  const [place, speed] = [value.at(), value.speed()];
  value.to(0, { rest: 300 });
  close(value.at(), place);
  close(value.speed(), speed);
  time.frame();
  assert.ok(value.now > place, 'it runs on a little before it turns');
  time.settle();
  assert.equal(value.now, 0);
});

test('a fade that is turned round takes only the time it has left to go', () => {
  const { time, motion } = setUp();
  const value = motion.value(0);
  value.to(1, { light: 200 });
  time.run(50);
  const part = value.now;
  value.to(0, { light: 200 });
  const begun = time.now;
  time.settle();
  close(time.now - begun, 200 * part, PICTURE + 1);
});

test('ten quick turns leave nothing behind', () => {
  const { time, motion } = setUp();
  const value = motion.value(0, undefined, 0.1);
  for (let i = 0; i < 10; i++) {
    value.to(i % 2 ? 0 : 100, { rest: 290 });
    time.run(45);
  }
  time.settle();
  assert.equal(value.now, 0);
  assert.equal(motion.busy, false);
  assert.ok(time.idle, 'the clock sleeps when nothing moves');
});

test('with reduced motion things do not travel, but light still fades', () => {
  const { time, motion } = setUp({ calm: true });
  const place = motion.value(0);
  place.to(100, { rest: 300 });
  assert.equal(place.now, 100);
  const light = motion.value(0);
  light.to(1, { light: 100 });
  time.run(40);
  assert.ok(light.now > 0 && light.now < 1);
});

test('what falls due happens at its own moment, also between two pictures', () => {
  const { time, motion } = setUp();
  const seen = [];
  motion.after(10, () => seen.push(motion.now()));
  motion.after(5, () => seen.push(motion.now()));
  const off = motion.after(7, () => seen.push('never'));
  const begun = motion.now();
  off.off();
  time.frame();
  assert.deepEqual(seen.map((at) => Math.round(at - begun)), [5, 10]);
});

test('a camera can hold the clock and step it, and a leap ends where the steps do', () => {
  const { time, motion } = setUp({ camera: true });
  const camera = time.window.__motion;
  time.window.document.getAnimations = () => [];
  camera.pause();
  const begun = camera.now;
  const value = motion.value(0, undefined, 0.01);
  value.to(100, { rest: 220 });
  time.run(300);
  assert.equal(value.now, 0, 'held, it stands still');
  for (let i = 1; i <= 5; i++) camera.seek(begun + i * PICTURE);
  const stepped = value.now;
  value.set(0);
  value.to(100, { rest: 220 });
  camera.seek(camera.now + 5 * PICTURE);
  close(value.now, stepped);
  camera.play();
  time.settle();
  assert.equal(value.now, 100);
});
