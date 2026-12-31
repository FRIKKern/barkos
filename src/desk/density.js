/**
 * Three densities, named by the height of a row in a table. A low screen gets the tightest, so the same things fit on it.
 * The style sheets read these as variables.
 */
const DENSITIES = {
  36: { rh: 36, ch: 28, sum: 92, sumt: 14, fs: 40, fl: 48, pt: 44, tp: 9, lm: 12, hm: 36, lv: 20, lr: 36 },
  32: { rh: 32, ch: 26, sum: 84, sumt: 12, fs: 40, fl: 48, pt: 28, tp: 8, lm: 12, hm: 28, lv: 20, lr: 36 },
  28: { rh: 28, ch: 24, sum: 64, sumt: 8, fs: 32, fl: 40, pt: 20, tp: 7, lm: 8, hm: 20, lv: 12, lr: 28 },
};

/** @typedef {36 | 32 | 28} Density */

/** A screen this low is a laptop's. @param {number} height */
export const isLow = (height) => height < 940;

/** @param {Density} density */
export const measures = (density) => DENSITIES[density];

/** @param {Density} density */
export const asStyle = (density) => Object.entries(DENSITIES[density]).map(([name, px]) => `--${name}:${px}px`).join(';');
