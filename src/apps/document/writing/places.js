/**
 * Where things stand on a page: a number each, with room between them, so something new can stand between two others
 * without anybody else having to move.
 */

/** What the page has from before. A paragraph somebody adds gets a number between two of these. */
export const FIXED = { title: 1e6, lead: 2e6, headline: 3e6, stand: 4e6, live: 5e6, heading: 6e6, what: 7e6, why: 8e6, decide: 9e6 };

/** Close enough to the one before that there is plenty left for the next ones. */
const STEP = 1024;

/** @param {{ place: number, id: string }} a @param {{ place: number, id: string }} b @returns {number} 0 only for one and the same */
export const inOrder = (a, b) => a.place - b.place || (a.id < b.id ? -1 : Number(a.id > b.id));

/**
 * Places for `n` new ones between two, or null when there is no room left.
 * @param {number} low @param {number} high @param {number} n @param {number} [step]
 */
export function between(low, high, n, step = STEP) {
  const gap = Math.min(step, (high - low) / (n + 1));
  const places = Array.from({ length: n }, (_, i) => low + gap * (i + 1));
  const isRoom = [low, ...places, high].every((place, i, all) => !i || place > all[i - 1]);
  return isRoom ? places : null;
}
