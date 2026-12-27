import { mock } from 'node:test';

/**
 * Chance that comes out the same every time, so that a season which goes wrong can be seen again. Each seed goes its own way, and
 * goes on for billions of throws before it comes back to where it was.
 * @param {number} seed @returns {(sides: number) => number}
 */
export function dice(seed) {
  let now = Math.imul(seed + 1, 0x9e3779b1);
  return (sides) => {
    now = (now + 0x6d2b79f5) | 0;
    let mixed = Math.imul(now ^ (now >>> 15), now | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * sides);
  };
}

/** Also what things are called: two that lie in the same place stand in the order of their names. @param {number} seed */
export function sameNames(seed) {
  const roll = dice(seed + 1e6);
  const part = (length) => Array.from({ length }, () => roll(16).toString(16)).join('');
  mock.method(crypto, 'randomUUID', () => [8, 4, 4, 4, 12].map(part).join('-'));
}
