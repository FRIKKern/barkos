/**
 * The marks themselves, each drawn once with two sets of numbers.
 *
 * The frame is 84 units with [0, 0] in the middle. `big` is for 48 px and upwards, where the frame is 23 px. `small` is for
 * 24 px, where it is 14 px and a scaled mark would close up.
 *
 * Between two parts of a mark there is always the same air. Where they meet, one edge is drawn and the other is laid exactly
 * one gap beside it, so the channel can't drift. A corner is round outside the mark and small where it meets a channel.
 *
 * A drawing is a pile of layers. Ink is the mark, and an opening shows the tile through it.
 * Every mark is one colour. A second one would say that something is alive in there, and the Dock doesn't know that.
 */
import { arc, back, beside, bow, cut, disc, longer, loop, moved, rounded, shape, side, turn } from './shapes.js';

/** Units to a pixel, and the air between two parts in pixels. This is the only place it is set. */
const SIZES = { big: { pixel: 84 / 23, air: 2 }, small: { pixel: 84 / 14, air: 1.8 } };

const ink = (...shapes) => ({ paint: 'ink', shapes });
const opening = (...shapes) => ({ paint: 'face', shapes });
const start = (one) => one[0][0];
const end = (one) => one.at(-1).at(-1);

/**
 * A mark at both sizes. `small` holds only the numbers that differ. `fit` is the last touch on its size, and the air is
 * counted so that it is right after it.
 */
function mark(draw, big, small) {
  const at = (size, numbers) => {
    const { fit = 1, ...rest } = numbers;
    const { pixel, air } = SIZES[size];
    const layers = draw({ gap: (air * pixel) / fit, ...rest });
    return layers.map(({ paint, shapes }) => ({ paint, shapes: shapes.map((one) => moved(one, ([x, y]) => [x * fit, y * fit])) }));
  };
  return { big: at('big', big), small: at('small', { ...big, ...small }) };
}

/** An open folder: the front leans out over the edge, and what is behind it follows it all the way round the corner. */
const files = mark(({ gap, rear, front, round, inner }) => {
  const flap = shape(front, round);
  const [behind, edge] = loop(side(...rear), longer(beside(flap.slice(0, 4), -gap), 8, 8));
  return [ink(shape([behind, edge], inner), flap)];
}, {
  rear: [[-38.4, 35], [-40.6, 29], [-42.8, 14], [-42.8, -8], [-42.8, -31], [-38, -39], [-25, -39.2], [-23, -39.3], [-21, -39.3], [-19, -39],
    [-7, -37.6], [-6, -28.8], [7, -28.8], [11, -29], [14, -29], [18, -28.7], [30, -28], [36, -23.6], [36.8, -9]],
  front: [bow([-34.6, 38.4], [-21.6, -5.8], 0.7), side([-21.6, -5.8], [-4, -7.2], [20, -7.4], [45.4, -6]), bow([45.4, -6], [31.6, 38.4], 1.3), bow([31.6, 38.4], [-34.6, 38.4], 1)],
  round: [13.5, 14, 17, 8],
  inner: [4.2, 5.4],
  fit: 0.985,
}, {
  rear: [[-39, 33], [-41, 27], [-42, 16], [-42, 2], [-42, -14], [-42, -22], [-42, -26.4], [-42, -37.2], [-36.6, -42], [-27, -42], [-24, -42], [-22, -42], [-20.4, -42],
    [-8.4, -42], [-8.4, -32.4], [3.6, -32.4], [9, -32.4], [14, -32.4], [19.2, -32.4], [30, -32.4], [35.4, -27.6], [35.4, -10]],
  front: [bow([-36, 36], [-23.5, -6], 0.5), side([-23.5, -6], [45, -6]), bow([45, -6], [33, 36], 0.8), side([33, 36], [-36, 36])],
  round: [12, 13, 15, 9],
  inner: [3, 2],
  fit: 1,
});

/** A tall page with a turned leaf. The leaf lies along the cut in the page. */
const agility = mark(({ gap, left, right, top, foot, swell, from, to, bend, round, inner, tip }) => {
  const edge = side([from, top], ...bend, [right, to]);
  const [, [, inside]] = cut(side([left, top], [right, top]), longer(beside(edge, -gap), 9, 9));
  const [[near]] = cut(inside, side([right, top], [right, foot]));
  const [high, low] = [start(near), end(near)];
  return [ink(
    shape([
      bow([left, foot], [left, top], swell),
      bow([left, top], [from, top], swell * 0.3),
      edge,
      bow([right, to], [right, foot], swell * 0.8),
      bow([right, foot], [left, foot], swell * 0.8),
    ], [round, inner, inner, round + 1, round]),
    shape([near, side(low, [right - 1.8, low[1] - 15.5], [right - 11.5, top + 9.5], high)], [tip, tip]),
  )];
}, {
  left: -33, right: 33, top: -41.8, foot: 40.6, swell: 1.9, from: -0.8, to: 3.4, bend: [[-2.6, -10.4], [4.6, 4]], round: 14.5, inner: 4.2, tip: 4,
}, {
  left: -34.4, right: 35.6, top: -42, foot: 42, swell: 0.4, from: -1, to: 0, bend: [[-1.2, -12], [5.4, 0.6]], round: 12.5, inner: 3, tip: 2.4,
});

/**
 * A table in five pieces: a header over two rows of two, seen through a lens, so the corners draw in by `lens`.
 * Only the middle of a channel goes through the lens. Half a gap is laid to each side of it, so all three are as wide.
 * At 48 the pieces are 10 and 10 px across and 6, 6 and 6 down, and the table is moved half a pixel to have them whole.
 */
const sheets = mark(({ gap, wide, high, first, second, round, inner, lens, shift = 0 }) => {
  const at = ([x, right], [y, down]) => [x * (1 - lens * (y / high) ** 2) + right + shift, y * (1 - lens * (x / wide) ** 2) + down + shift];
  // through the lens a straight edge is part of a parabola, and a curve with these handles is that parabola
  const edge = (a, b) => {
    const [from, middle, to] = [0, 0.5, 1].map((t) => at(...[0, 1].map((i) => a[i].map((v, k) => v + (b[i][k] - v) * t))));
    const handle = (near) => near.map((v, i) => v + (4 * middle[i] - from[i] - to[i] - 2 * v) / 3);
    return side(from, handle(from), handle(to), to);
  };
  const cell = (left, top, right, foot, corners) =>
    shape([edge([left, top], [right, top]), edge([right, top], [right, foot]), edge([right, foot], [left, foot]), edge([left, foot], [left, top])], corners);
  const [left, right, top, foot] = [[-wide, 0], [wide, 0], [-high, 0], [high, 0]];
  const [before, after] = [(v) => [v, -gap / 2], (v) => [v, gap / 2]];
  return [ink(
    cell(left, top, right, before(first), [round, inner, inner, round]),
    cell(left, after(first), before(0), before(second), [inner, inner, inner, inner]),
    cell(after(0), after(first), right, before(second), [inner, inner, inner, inner]),
    cell(left, after(second), before(0), foot, [inner, inner, round, inner]),
    cell(after(0), after(second), right, foot, [inner, round, inner, inner]),
  )];
}, {
  wide: 11 * SIZES.big.pixel, high: 11 * SIZES.big.pixel, first: -4 * SIZES.big.pixel, second: 4 * SIZES.big.pixel, shift: -SIZES.big.pixel / 2,
  round: 11.4, inner: 6.6, lens: 0.045,
}, {
  wide: 42, high: 42, first: -12, second: 18, shift: 0, round: 12, inner: 4.4, lens: 0.03,
});

/** Two slim peaks with a valley between them, and a sun that hangs one gap over the lower one. */
const pictures = mark(({ gap, top, near, slope, sun: [x, r], inner, swell }) => {
  const steep = [...near, [23.5, top]];
  const peak = shape([side(...steep, [37.4, top], [43.4, 14], [42, 41.4]), bow([42, 41.4], near[0], swell)], [18, inner + 0.6]);
  const far = side([-41.6, 41.4], [-43.4, 14], [-34, -38.4], [-18.5, -38.4], ...slope);
  const [[outer], [, valley]] = cut(far, longer(back(beside(side(...steep), -gap)), 12, 12));
  const [[wall]] = cut(valley, side([-60, 41.4], [60, 41.4]));
  const [[down]] = cut(side([x, -90], [x, 0]), beside(peak, -r - gap));
  return [ink(shape([outer, wall, bow(end(wall), [-41.6, 41.4], swell * 0.6)], [inner, inner + 0.6, 18]), peak, disc(...end(down), r))];
}, {
  top: -12.4, near: [[-8, 41.4], [-1.6, 18], [6, -12.4]], slope: [[-6, -38.4], [2, -12], [15, 8]], sun: [24.4, 12.2], inner: 5.2, swell: 1,
}, {
  top: -9.6, near: [[-8, 41.4], [-1.6, 18], [6, -9.6]], sun: [24, 11.7], inner: 2.4, swell: 0.6,
});

/** A loaded brush. The foot ends one gap away from the head, along the same curve. `apart` pulls the two from each other. */
const paint = mark(({ gap, wide, size, apart, inner, tip, by: [right, down] }) => {
  // wider across the handle, which points north east
  const lean = (wide - 1) / 2;
  const put = (much, ...points) => side(...points.map(([x, y]) => [x + much, y - much]).map(([x, y]) => [right + size * ((1 + lean) * x + lean * y), down + size * (lean * x + (1 + lean) * y)]));
  const head = put(apart, [-15.4, -12], [-5.6, -23], [5, -30.6], [17, -36.8], [24, -40.4], [30, -42.2], [35, -42.2], [46.2, -42.2], [46.4, -30], [40.8, -19], [33.6, -5], [26.6, 5.6], [16.8, 15.6]);
  const rim = put(apart, [16.8, 15.6], [2.5, 12.6], [-10.6, 1], [-15.4, -12]);
  const heel = put(-apart, [-45, 33.6], [-34, 31.6], [-41.8, 20.5], [-38.8, 8], [-36.2, -3.4], [-30, -8.2], [-20.6, -8]);
  const toe = put(-apart, [11.6, 21.6], [15.6, 37.4], [-4, 43.2], [-22.5, 42.2], [-33.5, 41.6], [-42, 39.4], [-45, 33.6]);
  const [[rise], [, rest]] = cut(longer(heel, 0, 6), longer(back(beside(rim, -gap)), 6, 6));
  const [[edge], [, fall]] = cut(rest, longer(toe, 6, 0));
  return [ink(shape([head, rim], [inner, inner]), shape([edge, fall, rise], [inner, tip, inner]))];
}, {
  wide: 1.15, size: 1.02, apart: 0.1, inner: 5, tip: 2.6, by: [0.6, 0],
}, {
  size: 1, apart: 0.3, inner: 3.4, tip: 3, by: [0, -0.4],
});

/** A check, `wide` across, through three points. */
function check([from, low, to], wide, round) {
  const edge = (much) => {
    const [[down], [, up]] = cut(longer(beside(side(from, low), much), 0, wide), longer(beside(side(low, to), much), wide, 0));
    return [start(down), end(down), end(up)];
  };
  const corners = [...edge(wide / 2), ...edge(-wide / 2).reverse()];
  return shape(corners.map((corner, i) => side(corner, corners[(i + 1) % 6])), corners.map(() => round));
}

/** Two cards. The one in front is done, and the one behind leans out to the right. */
const tasks = mark(({ gap, front, rear, round, swell, lean, inner, tick, wide, soft }) => {
  const card = ([left, top, right, foot], degrees) => {
    const [x, y] = [(left + right) / 2, (top + foot) / 2];
    const whole = shape([
      bow([left, foot], [left, top], swell),
      bow([left, top], [right, top], swell),
      bow([right, top], [right, foot], swell),
      bow([right, foot], [left, foot], swell),
    ], [round, round, round, round]);
    return moved(whole, ([a, b]) => [a - x, b - y], turn(degrees), ([a, b]) => [a + x, b + y]);
  };
  const near = card(front, 0);
  return [ink(shape(loop(card(rear, lean), beside(near, -gap)), [inner, inner]), near), opening(check(tick, wide, soft))];
}, {
  front: [-40, -23.4, 19, 40.2], rear: [-20, -40, 38.4, 30], round: 14.5, swell: 1.6, lean: 6.4, inner: 3, tick: [[-28, 9.4], [-15.4, 21.8], [6.4, -4.4]], wide: 13.6, soft: 3.2,
}, {
  front: [-42, -19, 18, 42], rear: [-18, -42, 42, 18], round: 12, swell: 0, lean: 0, inner: 1.8, tick: [[-29, 12], [-17, 24], [5, 1]], soft: 2.4,
});

/**
 * A compass: a ring and one plump needle, parted once. The parting lies off the middle, so it is less like the bar of a sign
 * that says no. It is still a little like one, most of all in the dark. Drawn upright and turned. `blunt` is how blunt the
 * needle's tips are, and `full` how full its sides.
 */
const scout = mark(({ gap, ring, bore, wide, blunt, full, inner, parting }) => {
  const long = bore - gap;
  const flip = (one) => back(moved(one, ([x, y]) => [-x, y]));
  const east = side([0, -long], [blunt * wide, -long], [wide, -full * long], [wide, 0], [wide, full * long], [blunt * wide, long], [0, long]);
  const [above, below] = [parting - gap / 2, parting + gap / 2];
  const [[upper]] = cut(east, side([0, above], [ring, above]));
  const [[, lower]] = cut(east, side([0, below], [ring, below]));
  const halves = [rounded(upper, side(end(upper), [0, above]), inner), rounded(side([0, below], start(lower)), lower, inner)];
  return [ink(disc(0, 0, ring)), opening(disc(0, 0, bore)), ink(...halves.map((one) => moved([...one, ...flip(one)], turn(45))))];
}, {
  ring: 46.5, bore: 31, wide: 22.8, blunt: 0.18, full: 0.49, inner: 5.4, parting: 7,
}, {
  ring: 44.6, bore: 32, wide: 22, blunt: 0.24, full: 0.48, inner: 3.4, parting: 6.8,
});

/** A wheel of six round lobes, `out` from the middle, with a valley of its own roundness between each two. */
const settings = mark(({ out, lobe, valley, bore }) => {
  const half = Math.PI / 6;
  const deep = out * Math.cos(half) + Math.sqrt((lobe + valley) ** 2 - (out * Math.sin(half)) ** 2);
  const at = (far, angle) => [far * Math.sin(angle), -far * Math.cos(angle)];
  // how far round its own middle a lobe goes, to each side of straight out
  const [x, y] = at(deep, half);
  const reach = Math.PI / 2 + Math.atan2(y + out, x);
  const wheel = [0, 1, 2, 3, 4, 5].flatMap((i) => {
    const angle = 2 * half * i;
    const north = angle - Math.PI / 2;
    const south = north + half + Math.PI;
    const lean = reach - half;
    return [...arc(...at(out, angle), lobe, north - reach, north + reach), ...arc(...at(deep, angle + half), valley, south + lean, south - lean)];
  });
  return [ink(wheel), opening(disc(0, 0, bore))];
}, {
  out: 29.2, lobe: 14.7, valley: 9.4, bore: 3.5 * SIZES.big.pixel,
}, {
  out: 28.8, lobe: 14.2, valley: 8, bore: 12.6,
});

/** A wide bin with its lid ajar. The rim follows the underside of the lid. */
const bin = mark(({ gap, rim: [y, wide], foot: [low, narrow], sag, swell, inner, round, hinge, lid, lean, end: thick, crown, lift, tip }) => {
  const put = (...points) => moved(side(...points), turn(-lean), ([a, b]) => [a + hinge[0], b + hinge[1]]);
  const under = put([0, 0], [lid * 0.262, -lift], [lid * 0.738, -lift], [lid, 0]);
  const over = put([lid, 0], [lid - 0.6, -thick], [lid * 0.75, -crown], [lid / 2, -crown], [lid * 0.25, -crown], [0.6, -thick], [0, 0]);
  const [[left], [, rest]] = cut(longer(bow([-narrow, low], [-wide, y], swell), 0, 20), longer(beside(under, gap), 9, 9));
  const [[edge], [, right]] = cut(rest, longer(bow([wide, y], [narrow, low], swell), 20, 0));
  return [ink(shape([edge, right, bow([narrow, low], [-narrow, low], sag), left], [inner, round, round, inner]), shape([under, over], [tip, tip]))];
}, {
  rim: [-7.6, 37.8], foot: [40.8, 30.2], sag: 1.2, swell: 1.2, inner: 5.6, round: 15.5,
  hinge: [-42.4, -14.6], lid: 86, lean: 6.8, end: 14.6, crown: 21.4, lift: 4.4, tip: 4.4, fit: 0.975,
}, {
  rim: [-6, 37], foot: [42, 31], sag: 0, swell: 0.6, inner: 4, round: 13,
  hinge: [-42, -16], lid: 84, lean: 4.6, end: 15, crown: 21, tip: 3.4, fit: 1,
});

/**
 * BarkBot: a labrador from the front, two ears and a face, like the one in the menu bar. The ears hang behind the head, one
 * gap from it all the way down. Only the right half is drawn, and the left is the same one turned over. An eye and the nose
 * are [x, y, half as wide, half as high].
 */
const barkbot = mark(({ gap, half, ear, inner, eye, nose }) => {
  const flip = (one) => back(moved(one, ([x, y]) => [-x, y]));
  const oval = ([x, y, wide, high]) => moved(disc(0, 0, 1), ([a, b]) => [x + a * wide, y + b * high]);
  const head = [...flip(side(...half)), ...side(...half)];
  const right = shape(loop(side(...ear), beside(head, -gap)), [inner, inner]);
  return [ink(flip(right), head, right), opening(flip(oval(eye)), oval(eye), oval(nose))];
}, {
  half: [[0, -36], [12, -36], [19, -29], [19.5, -16], [20, -4], [26, 4], [26, 18], [26, 32], [15, 39], [0, 39]],
  ear: [[4, -22], [10, -36], [20, -40], [30, -35], [42, -29], [48, -8], [45, 5], [42, 16], [31, 17], [26, 8], [20, 0], [8, -8], [4, -22]],
  inner: 4, eye: [8.8, -8, 3.5, 5.4], nose: [0, 14.5, 8.4, 5.8],
}, {
  half: [[0, -38], [10, -38], [15, -31], [15.5, -18], [16, -6], [24, 3], [24, 18], [24, 33], [14, 41], [0, 41]],
  ear: [[2, -22], [10, -38], [20, -43], [30, -37], [42, -30], [47, -8], [44, 4], [41, 15], [31, 16], [25, 6], [20, 0], [8, -8], [2, -22]],
  inner: 2.6, eye: [7.4, -9.6, 3.6, 5.8], nose: [0, 14.5, 7.6, 5.2],
});

export const marks = { files, agility, sheets, pictures, tasks, barkbot, paint, scout, settings, bin };
