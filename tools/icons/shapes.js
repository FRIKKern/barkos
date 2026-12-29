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

const turned = (side) => side.map((curve) => [...curve].reverse()).reverse();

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
const wayOut = (side) => way(turned(side)).map((v) => -v);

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
  const kept = sides.map((one, i) => turned(shorter(turned(shorter(one, taken[last(i)])), taken[i])));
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

/** A shape from SVG's own words: M, L and C with full numbers, and Z. @param {string} words @returns {Shape} */
export function outline(words) {
  /** @type {Shape} */
  const curves = [];
  let at;
  for (const [, letter, numbers] of words.matchAll(/([MLC])([^MLCZ]+)/g)) {
    const flat = numbers.match(/-?[\d.]+/g).map(Number);
    const points = Array.from({ length: flat.length / 2 }, (_, i) => /** @type {Point} */ ([flat[i * 2], flat[i * 2 + 1]]));
    if (letter !== 'M') curves.push([at, ...points]);
    at = points.at(-1);
  }
  return curves;
}

/** Four quarters, near enough to a circle that no screen can tell. @returns {Shape} */
export function disc(x, y, r) {
  const h = r * 0.5523;
  const quarter = [[r, 0], [r, h], [h, r], [0, r]];
  return [0, 90, 180, 270].map((angle) => quarter.map((point) => turn(angle)(point)).map(([a, b]) => [x + a, y + b]));
}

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
