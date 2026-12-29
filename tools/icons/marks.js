/**
 * The marks themselves, each drawn twice.
 *
 * `big` is for 48 px and upwards. Its frame is 84 units and becomes 23 px, with [0, 0] in the middle.
 * `small` is for 24 px, where a scaled mark would go soft. One unit is one pixel, and its edges and gaps are on whole pixels.
 *
 * A drawing is a pile of layers. Ink is the mark, and an opening shows the tile through it.
 * Every mark is one colour. A second one would say that something is alive in there, and the Dock doesn't know that.
 */
import { disc, moved, shape, side, outline, turn } from './shapes.js';

const ink = (...shapes) => ({ paint: 'ink', shapes });
const opening = (...shapes) => ({ paint: 'face', shapes });
const shift = (x, y) => ([a, b]) => [a + x, b + y];
const grow = (x, y = x) => ([a, b]) => [a * x, b * y];
const inkMoved = (moves, ...shapes) => ink(...shapes.map((one) => moved(one, ...moves)));

/** An open folder: the front leans out over the edge. The gap is widest at the fold and closes toward the hand that opens it. */
const files = {
  big: [
    ink(
      outline('M-42 -20.4C-42 -33 -36.5 -38.35 -25 -38.35L-19 -38.35C-6 -38.35 -6 -28 7 -28L17 -28C29 -28 34.3 -23.8 35.3 -14.2C21 -15.6 8 -16.2 -4 -16C-20 -15.7 -28.4 -10.4 -32.4 3L-39.4 27.4C-41.3 24.5 -42 21 -42 16.5Z'),
      shape([
        side([-24, 38.35], [-34, 38.35]),
        side([-34, 38.35], [-21.5, -5.4]),
        side([-21.5, -5.4], [-4, -6.4], [18, -6.8], [45, -6.2]),
        side([45, -6.2], [31.2, 38.35]),
        side([31.2, 38.35], [-24, 38.35]),
      ], [13, 12, 14, 17, 0]),
    ),
  ],
  small: [
    ink(
      outline('M-7 -4.4C-7 -6.2 -6.1 -7 -4.5 -7L-3.4 -7C-1.4 -7 -1.4 -5.4 .6 -5.4L3.2 -5.4C5 -5.4 5.8 -4.6 5.9 -2.7L-1.5 -2.7C-4 -2.7 -5 -1.7 -5.6 .2L-6.7 3.9C-6.9 3.5 -7 2.9 -7 2.3Z'),
      outline('M-4.2 .8C-3.7 -.6 -2.9 -1 -1.4 -1L5.2 -1C7 -1 7.5 -.1 7 1.3L6 4C5.4 5.5 4.6 6 3 6L-3.6 6C-5.4 6 -6 5.2 -5.5 3.7Z'),
    ),
  ],
};

/** A tall page. Its spine draws in a little at the waist and its foot settles; the fore edge and the foot answer with a smaller bend. */
const agility = {
  big: [
    inkMoved([grow(1.028, 1), shift(0.77, 0)],
      shape([
        side([-34.6, 42], [-31, 16], [-30.8, -14], [-32.8, -42]),
        side([-32.8, -42], [-0.6, -42]),
        side([-0.6, -42], [-2.6, -10], [4.4, 3.4], [33, 2.4]),
        side([33, 2.4], [32.2, 16], [32.4, 30], [33.4, 42]),
        side([33.4, 42], [12, 40.6], [-14, 40.8], [-34.6, 42]),
      ], [13, 2, 2.5, 16, 10]),
      shape([side([8.4, -42], [6.4, -13.5], [9.8, -5.8], [33, -6.8]), side([33, -6.8], [30.5, -20.5], [21.5, -33.5], [8.4, -42])], [2.6, 2.6]),
    ),
  ],
  small: [
    ink(
      shape([
        side([-5.35, 7], [-4.9, 2], [-4.9, -3], [-5, -7]),
        side([-5, -7], [0, -7]),
        side([0, -7], [-0.2, -2], [0.9, 0], [6, 0.1]),
        side([6, 0.1], [6, 7]),
        side([6, 7], [-5.35, 7]),
      ], [1.6, 0.3, 0.4, 2, 1.6]),
      shape([side([2, -7], [1.7, -2.6], [2.4, -1.8], [6, -1.9]), side([6, -1.9], [5.5, -3.9], [4.2, -5.9], [2, -7])], [0.3, 0.3]),
    ),
  ],
};

/**
 * A table in five pieces: a header over two rows of two. The last one is rounder, like the outer corners.
 * All in whole and half pixels from the middle, so every edge is sharp and every channel is as wide as the next.
 *
 * @param {number[]} columns @param {number[]} rows @param {{ inner: number, top: number, foot: number }} round
 */
function table([left, before, after, right], [top, under, second, half, third, foot], round) {
  const cell = (l, t, r, b, corners) => shape([side([l, t], [r, t]), side([r, t], [r, b]), side([r, b], [l, b]), side([l, b], [l, t])], corners);
  const { inner } = round;
  const even = [inner, inner, inner, inner];
  return ink(
    cell(left, top, right, under, [round.top, inner, inner, round.top]),
    cell(left, second, before, half, even),
    cell(after, second, right, half, even),
    cell(left, third, before, foot, [inner, inner, round.foot, inner]),
    cell(after, third, right, foot, [inner, round.top, inner, inner]),
  );
}
const frame = (px) => (px * 84) / 23;
const sheets = {
  big: [table([-11.5, -2.5, 0.5, 11.5].map(frame), [-11.5, -6.5, -3.5, 2.5, 5.5, 11.5].map(frame), { inner: 3, top: 11, foot: 10 })],
  small: [table([-7, -1, 1, 7], [-7, -4, -2, 1, 3, 7], { inner: 0.4, top: 2, foot: 1.8 })],
};

/** The sun stands clear of both dunes. The far one leans out as it falls, and the near one keeps its weight to the end. */
const pictures = {
  big: [
    ink(
      outline('M-42 10C-42 1 -36.4 -2.6 -28.4 .4C-8 8 11 22.6 36.4 26.6C41.6 27.4 43.4 29.6 42.6 33C41.6 37 38.6 38.2 33.6 38.4C14 39.2 -8 38.4 -27 38.4C-37.4 38.4 -42 34 -42 25Z'),
      outline('M-11.6 -.6C5.4 -7.6 7.6 -29.8 21.8 -36.4C31.4 -40.8 38 -34.6 39.8 -24.6C41.6 -14.4 43.4 -3 43 9.4C42.7 17.6 40.4 20.2 35.4 18.9C18.6 14.6 4 8.6 -11.4 2.4C-13.4 1.6 -13.4 .1 -11.6 -.6Z'),
      disc(-20.6, -23.6, 13.3),
    ),
  ],
  small: [
    inkMoved([shift(0, 0.6)],
      outline('M-7 1.6C-7 .1 -6.1 -.5 -4.7 0C-1.3 1.3 2 3.8 6 4.3C6.8 4.4 7.2 4.7 7.1 5.2C6.9 6 6.3 6.4 5.4 6.4L-4.5 6.4C-6.2 6.4 -7 5.7 -7 4.2Z'),
      outline('M-1.7 -.3C1 -1.4 1.3 -5 3.7 -6.1C5.2 -6.8 6.1 -5.8 6.3 -4.2C6.5 -2.4 7.4 -.8 7.1 1.4C7 2.6 6.7 3 5.9 2.8C3.1 2.2 .8 1.2 -1.7 .3C-2 .2 -2 -.2 -1.7 -.3Z'),
      disc(-3.5, -4.3, 2.4),
    ),
  ],
};

/** A loaded brush. The handle thins toward its end; the head swells wider than the handle, then gathers to a wet point. */
const paint = {
  big: [
    ink(
      outline('M37 -44.6C46.4 -46 49 -37.4 44.2 -28.6C36.2 -14 28.4 -1.6 18.2 10.6C6 7.6 -5.8 -3.8 -10.2 -16C1.6 -27.2 13.8 -35.8 27.6 -42C31 -43.6 34 -44.2 37 -44.6Z'),
      outline('M-16 -11.6C-10.4 3.4 -.6 13.8 14 18.2C19.4 31.4 11 42.2 -5.6 43.8C-19.6 45.2 -31.6 42.6 -45.6 44.2C-47.2 44.4 -47.8 42.8 -46.8 41.4C-39.4 31 -42.8 19.4 -39.4 7.6C-35.6 -5.4 -27.6 -12 -16 -11.6Z'),
    ),
  ],
  small: [
    ink(
      outline('M6 -7.1C7.6 -7.3 7.9 -6 7.2 -4.6C5.9 -2.2 4.6 -.2 3 1.6C1 1.1 -.9 -.7 -1.6 -2.7C.4 -4.6 2.4 -5.9 4.6 -6.8C5.1 -7 5.6 -7.1 6 -7.1Z'),
      outline('M-2.9 -1.9C-1.9 .7 -.3 2.4 2.3 3.2C3.1 5.4 1.8 7 -.9 7L-7.2 7C-7.7 7 -7.8 6.7 -7.5 6.3C-6.3 4.8 -6.9 3 -6.3 1.1C-5.7 -1 -4.6 -2 -2.9 -1.9Z'),
    ),
  ],
};

/** One check in one stroke: a short way down, a long way up, swelling through the turn. Then a full stop on the same line: done. */
const check = outline('M-49 -3.4C-45.4 -11 -37 -13.6 -29.6 -8.4C-23.4 -4 -18.8 1.2 -15.4 7.4C-5.4 -13.4 10.4 -31.6 30.2 -45.4C39.2 -51.2 48 -44.8 44.6 -34.8C36.4 -10.8 22.6 13.6 6.6 33.6C-1.4 43.6 -15.8 42.6 -22.4 31.4C-28.2 21.4 -35.6 13.6 -45 7C-49.4 3.8 -51 .8 -49 -3.4Z');
const tasks = {
  big: [ink(check, disc(36, 27.6, 14))],
  small: [inkMoved([grow(1 / 6)], moved(check, shift(-2.5, -0.5)), disc(36, 30, 13.1))],
};

/** An open bin: the rim and the underside of the lid are one curve, so the lid would close. */
const bin = {
  big: [
    ink(
      shape([
        side([-32, -13.4], [-15, -17.4], [15, -17.4], [32, -13.4]),
        side([32, -13.4], [26, 42.8]),
        side([26, 42.8], [-26, 42.8]),
        side([-26, 42.8], [-32, -13.4]),
      ], [2.8, 12.5, 12.5, 2.8]),
      moved(shape([
        side([0, 0], [18.2, -4], [54.8, -4], [73, 0]),
        side([73, 0], [73, -9.4], [57, -17.4], [36.5, -17.4], [16, -17.4], [0, -9.4], [0, 0]),
      ], [3.4, 3.4]), turn(-13.5), shift(-35, -17.4)),
    ),
  ],
  small: [
    ink(
      shape([
        side([-5.9, -1.8], [-2.7, -2.2], [2.7, -2.2], [5.9, -1.8]),
        side([5.9, -1.8], [4.8, 7]),
        side([4.8, 7], [-4.8, 7]),
        side([-4.8, 7], [-5.9, -1.8]),
      ], [0.4, 2.2, 2.2, 0.4]),
      moved(shape([
        side([0, 0], [3.2, -0.3], [10.2, -0.3], [13.4, 0]),
        side([13.4, 0], [13.4, -1.6], [10.4, -2.8], [6.7, -2.8], [3, -2.8], [0, -1.6], [0, 0]),
      ], [0.5, 0.5]), turn(-13.5), shift(-6.6, -3)),
    ),
  ],
};

/** @param {number} north the long end @param {number} south the short one @param {number} wide @param {number} tip @param {number} waist how round */
const needle = (north, south, wide, tip, waist) =>
  shape([
    side([0, -north], [wide * 0.36, -north * 0.6], [wide * 0.8, -wide * 0.6], [wide, 0]),
    side([wide, 0], [wide * 0.8, wide * 0.55], [wide * 0.36, south * 0.62], [0, south]),
    side([0, south], [-wide * 0.36, south * 0.62], [-wide * 0.8, wide * 0.55], [-wide, 0]),
    side([-wide, 0], [-wide * 0.8, -wide * 0.6], [-wide * 0.36, -north * 0.6], [0, -north]),
  ], [tip, waist, tip, waist]);

/** A compass that leans north east. The needle is open, with its long end that way, and the dot is the pin it turns on. */
const scout = {
  big: [
    inkMoved([turn(45), shift(-4, 4)], shape([
      side([0, -66], [10, -47.2], [40.8, -29.8], [40.8, 0], [40.8, 22.6], [22.6, 40.8], [0, 40.8],
        [-22.6, 40.8], [-40.8, 22.6], [-40.8, 0], [-40.8, -29.8], [-10, -47.2], [0, -66]),
    ], [5.5])),
    opening(moved(needle(52, 33.6, 22.5, 12, 1), turn(45), shift(-4, 4))),
    ink(disc(-4, 4, 8.65)),
  ],
  // The case and the needle each have a middle of their own, so that both stand on whole pixels.
  small: [
    inkMoved([turn(45), shift(-0.5, 0.5)], shape([
      side([0, -10.8], [1.5, -7.7], [6.6, -5], [6.6, 0], [6.6, 3.65], [3.65, 6.6], [0, 6.6],
        [-3.65, 6.6], [-6.6, 3.65], [-6.6, 0], [-6.6, -5], [-1.5, -7.7], [0, -10.8]),
    ], [0.9])),
    opening(...[disc(0, 0, 3.7), needle(8.9, 5.8, 4.7, 1.2, 0.2)].map((one) => moved(one, turn(45), shift(-1, 1)))),
    ink(disc(-1, 1, 1.65)),
  ],
};

/**
 * A wheel of six teeth. Each rises in a long curve to one firm corner, so the wheel leans the way it turns.
 *
 * One tooth is four points: valley, brow, corner and front. `at` is degrees round the wheel, `out` how far from the
 * middle, `way` where the outline is going (0 along the rim, -90 straight in), and `before` and `after` its two handles.
 */
function wheel(tooth, lean) {
  const points = [0, 60, 120, 180, 240, 300].flatMap((round) => tooth.map(({ at, out, way, before, after }) => {
    const angle = ((at + round + lean) * Math.PI) / 180;
    const [x, y] = [out * Math.sin(angle), -out * Math.cos(angle)];
    const [c, s] = [Math.cos(angle - (way * Math.PI) / 180), Math.sin(angle - (way * Math.PI) / 180)];
    return { from: [x - c * before, y - s * before], point: [x, y], to: [x + c * after, y + s * after] };
  }));
  return points.map((one, i) => {
    const next = points[(i + 1) % points.length];
    return [one.point, one.to, next.from, next.point];
  });
}
const settings = {
  big: [
    ink(wheel([
      { at: -28, out: 31, way: 0, before: 4.4, after: 9 },
      { at: -3, out: 43.2, way: 12, before: 10, after: 6 },
      { at: 14.6, out: 45, way: 0, before: 5.5, after: 2.5 },
      { at: 20, out: 40, way: -74, before: 3, after: 5 },
    ], -4)),
    opening(disc(0, 0, 14.2)),
  ],
  small: [
    ink(wheel([
      { at: -28, out: 5, way: 0, before: 0.75, after: 1.45 },
      { at: -4, out: 6.85, way: 8, before: 1.6, after: 1 },
      { at: 14.6, out: 7.05, way: 0, before: 0.9, after: 0.4 },
      { at: 20, out: 6.35, way: -74, before: 0.5, after: 0.8 },
    ], -3)),
    opening(disc(0, 0, 2.3)),
  ],
};

export const marks = { files, agility, sheets, pictures, tasks, paint, scout, settings, bin };
