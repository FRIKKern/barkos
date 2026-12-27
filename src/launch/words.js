/** Numbers and small words, the way they are written everywhere on the desk. */

const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];

/** 1700 → "1,700" @param {number} n */
export const number = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');

/** 100 % means that nothing is missing. Until then 99 is the most it says. @param {number} part */
export function percent(part) {
  const whole = Math.round(part * 100);
  return `${part < 1 ? Math.min(99, whole) : whole}%`;
}

/** 3 → "three" @param {number} n */
export const count = (n) => COUNTS[n] ?? number(n);

/** @param {string} text */
export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** ["Italy", "Spain"] → "Italy and Spain" @param {string[]} names */
export const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
