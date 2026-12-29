/**
 * How a shape is made: sides end to end, and a radius for the corner after each.
 *
 * A side is a row of curves. A curve is two points (straight) or four (from, two handles, to). Everything stays a true
 * curve all the way to the file, so nothing gets edges however large it is shown.
 *
 * @typedef {[number, number]} Point
 * @typedef {Point[]} Curve
 * @typedef {Curve[]} Shape closed: the last curve ends where the first began
 */

const TINY = 1e-9;
const between = ([ax, ay], [bx, by], t) => /** @type {Point} */ ([ax + (bx - ax) * t, ay + (by - ay) * t]);
const far = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

/** One curve as two, parted at t. @param {Curve} curve @returns {[Curve, Curve]} */
function part(curve, t) {
  const [head, tail] = [[], []];
  for (let row = curve; row.length; row = row.slice(1).map((point, i) => between(row[i], point, t))) {
    head.push(row[0]);
    tail.unshift(row.at(-1));
  }
  return [head, tail];
}

/** @param {Curve} curve */
function long(curve) {
  if (curve.length === 2) return far(curve[0], curve[1]);
  const points = Array.from({ length: 65 }, (_, i) => part(curve, i / 64)[0].at(-1));
  return points.slice(1).reduce((sum, point, i) => sum + far(points[i], point), 0);
}

/** The same side, walked the other way. @param {Curve[]} side @returns {Curve[]} */
export const back = (side) => side.map((curve) => [...curve].reverse()).reverse();

/** What is left of a side when `much` is taken off its beginning. @param {Curve[]} side @returns {Curve[]} */
function shorter([first, ...rest], much) {
  const all = long(first);
  if (rest.length && all <= much) return shorter(rest, much - all);
  let [low, high] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (long(part(first, middle)[0]) < much) low = middle;
    else high = middle;
  }
  return [part(first, low)[1], ...rest];
}

/** Which way a side sets out. */
function way([[from, ...on]]) {
  const to = on.find((point) => far(from, point) > TINY);
  return to ? between([0, 0], [to[0] - from[0], to[1] - from[1]], 1 / far(from, to)) : [1, 0];
}
const wayOut = (side) => way(back(side)).map((v) => -v);

/** Curves end to end, each beginning where the last one ended. @param {...Point} points */
export const side = (...points) =>
  points.length === 2 ? [points] : Array.from({ length: (points.length - 1) / 3 }, (_, i) => points.slice(i * 3, i * 3 + 4));

/**
 * Sides end to end as one closed shape; `radii[i]` is how round the corner after side i looks.
 * A corner starts early and gathers slowly, so the bend grows from almost nothing. Where a side is too short, it gives way.
 *
 * @param {Curve[][]} sides @param {number[]} radii @returns {Shape}
 */
export function shape(sides, radii) {
  const [next, last] = [(i) => (i + 1) % sides.length, (i) => (i + sides.length - 1) % sides.length];
  const bends = sides.map((one, i) => {
    const [a, b] = [wayOut(one), way(sides[next(i)])];
    return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1])));
  });
  const reach = bends.map((bend, i) => radii[i] * Math.tan(bend / 2));
  const room = (i) => (sides[i].reduce((sum, curve) => sum + long(curve), 0) * 0.98) / (reach[i] + reach[last(i)] || TINY);
  const taken = reach.map((much, i) => much * Math.min(1.35, room(i), room(next(i))));
  const kept = sides.map((one, i) => back(shorter(back(shorter(one, taken[last(i)])), taken[i])));
  return kept.flatMap((one, i) => (radii[i] ? [...one, corner(one, kept[next(i)], bends[i], radii[i], taken[i] / (reach[i] || 1))] : one));
}

/** The curve from the end of one side to the beginning of the next. `early` is 1 for a plain round corner, and 1.35 at most. */
function corner(one, next, bend, radius, early) {
  const [from, to] = [one.at(-1).at(-1), next[0][0]];
  const [out, into] = [wayOut(one), way(next)];
  const round = (4 / 3) * Math.tan(bend / 4) * radius;
  const slow = 0.8 * early * radius * Math.tan(bend / 2);
  const handle = round + (slow - round) * Math.max(0, (early - 1) / 0.35);
  return [from, [from[0] + out[0] * handle, from[1] + out[1] * handle], [to[0] - into[0] * handle, to[1] - into[1] * handle], to];
}

/** From a to b, swelling `much` to the left of the way at the middle: outwards, in a shape drawn clockwise. */
export function bow(a, b, much) {
  const lean = (much * 4) / 3 / far(a, b);
  const handle = (t) => between([a[0] + (b[1] - a[1]) * lean, a[1] - (b[0] - a[0]) * lean], [b[0] + (b[1] - a[1]) * lean, b[1] - (b[0] - a[0]) * lean], t);
  return side(a, handle(1 / 3), handle(2 / 3), b);
}

/** The side as it lies `much` to the right of itself, or to the left when `much` is below 0. @param {Curve[]} one @returns {Curve[]} */
export const beside = (one, much) => one.flatMap((curve) => (curve.length === 2 ? [curve] : part(curve, 0.5))).map((curve) => {
  const [out, into] = [way([curve]), wayOut([curve])];
  const [from, to] = [[curve[0], out], [curve.at(-1), into]].map(([[x, y], [a, b]]) => /** @type {Point} */ ([x - b * much, y + a * much]));
  if (curve.length === 2) return [from, to];
  const [first, last] = [far(curve[0], curve[1]), far(curve[2], curve[3])].map((handle) => (handle * far(from, to)) / far(curve[0], curve[3]));
  return [from, [from[0] + out[0] * first, from[1] + out[1] * first], [to[0] - into[0] * last, to[1] - into[1] * last], to];
});

/** The side with a straight piece more at its beginning and at its end. @param {Curve[]} one @returns {Curve[]} */
export function longer(one, before, after) {
  const [from, to] = [one[0][0], one.at(-1).at(-1)];
  const [out, into] = [way(one), wayOut(one)];
  const head = [[from[0] - out[0] * before, from[1] - out[1] * before], from];
  const tail = [to, [to[0] + into[0] * after, to[1] + into[1] * after]];
  return [...(before ? [head] : []), ...one, ...(after ? [tail] : [])];
}

/** How far along each of two curves they first meet. Both are halved until what is left of them is a point. */
function meeting(one, other, halvings = 40) {
  const apart = [0, 1].some((i) => {
    const [a, b] = [one, other].map((curve) => curve.map((point) => point[i]));
    return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
  });
  if (apart) return null;
  if (!halvings) return [0, 0];
  const [halves, others] = [part(one, 0.5), part(other, 0.5)];
  for (const i of [0, 1]) {
    for (const j of [0, 1]) {
      const found = meeting(halves[i], others[j], halvings - 1);
      if (found) return [(i + found[0]) / 2, (j + found[1]) / 2];
    }
  }
  return null;
}

/** Two sides, each parted where the first one meets the other: [[before, after], [before, after]]. @param {Curve[]} one @param {Curve[]} other */
export function cut(one, other) {
  for (const [i, a] of one.entries()) {
    for (const [j, b] of other.entries()) {
      const found = meeting(a, b);
      if (!found) continue;
      return [[one, i, found[0]], [other, j, found[1]]].map(([all, at, t]) => {
        const [head, tail] = part(all[at], t);
        return [[...all.slice(0, at), head], [tail, ...all.slice(at + 1)]];
      });
    }
  }
  throw new Error('these two sides never meet');
}

/** What lies between two sides that meet twice: along the first one, and back along the other. */
export function loop(one, other) {
  const [[, there], [home]] = cut(one, back(other));
  const [[, last], [first]] = cut(home, there);
  return [first, last];
}

/** Part of a circle, from one angle to another in radians. @returns {Curve[]} */
export function arc(x, y, r, from, to) {
  const pieces = Math.ceil(Math.abs(to - from) / (Math.PI / 2) - TINY);
  const step = (to - from) / pieces;
  const handle = (4 / 3) * Math.tan(step / 4);
  return Array.from({ length: pieces }, (_, i) => {
    const [a, b] = [from + i * step, from + (i + 1) * step].map((angle) => [Math.cos(angle), Math.sin(angle)]);
    const points = [a, [a[0] - a[1] * handle, a[1] + a[0] * handle], [b[0] + b[1] * handle, b[1] - b[0] * handle], b];
    return points.map(([c, s]) => /** @type {Point} */ ([x + c * r, y + s * r]));
  });
}

/**
 * Two sides with a true round corner between them, turning right. `shape` begins its corners early and needs room for it;
 * this is for a piece so small that there is none.
 */
export function rounded(one, next, r) {
  const [[before], [, after]] = cut(beside(one, r), beside(next, r));
  const [x, y] = after[0][0];
  const [from, to] = [wayOut(before), way(after)].map(([a, b]) => Math.atan2(-a, b));
  const spoke = (angle) => side([x, y], [x + Math.cos(angle) * r * 1.01, y + Math.sin(angle) * r * 1.01]);
  const [[kept]] = cut(one, spoke(from));
  const [[, rest]] = cut(next, spoke(to));
  return [...kept, ...arc(x, y, r, from, to < from ? to + 2 * Math.PI : to), ...rest];
}

/** @returns {Shape} */
export const disc = (x, y, r) => arc(x, y, r, 0, 2 * Math.PI);

/** @param {number} degrees @returns {(point: Point) => Point} clockwise, round [0, 0] */
export function turn(degrees) {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return ([x, y]) => [x * c - y * s, x * s + y * c];
}

/** The same shape somewhere else. @param {Shape} one @param {...(point: Point) => Point} moves one after the other */
export const moved = (one, ...moves) => one.map((curve) => curve.map((point) => moves.reduce((at, move) => move(at), point)));

/** A shape as SVG writes it. Each point is counted from the last one, in hundredths, so the numbers are short and never drift. */
export function written(one) {
  const whole = (point) => point.map((v) => Math.round(v * 100));
  const words = (numbers) => numbers.map((v) => String(v / 100).replace(/^(-?)0\./, '$1.')).join(' ').replace(/ -/g, '-');
  let at = whole(one[0][0]);
  let path = `M${words(at)}`;
  for (const [, ...points] of one) {
    const steps = points.map((point) => whole(point).map((v, i) => v - at[i]));
    at = whole(points.at(-1));
    if (steps.at(-1).some(Boolean)) path += (points.length === 1 ? 'l' : 'c') + words(steps.flat());
  }
  return `${path}z`;
}
