import { readStyles } from '../stand-in/boxes.js';

/** What the style sheets ask for, added up. The longest name is as wide as Chrome drew it. */

const LONGEST_NAME = 96; // px, "United Kingdom" in the table on the page

const css = readStyles();
export const numbers = (text) => text.match(/[\d.]+/g).map(Number);

/** The plain rules in their order, each with the widest window it holds for. */
const rules = [];
for (const [, most, inside, plain] of css.matchAll(/@container \(max-width: (\d+)px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}|@(?:media|keyframes|container bot)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}|([^{}@]+\{[^{}]*\})/g))
  for (const [, selectors, body] of (inside ?? plain ?? '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) for (const selector of selectors.split(',')) rules.push({ selector: selector.trim(), body, most: most ? Number(most) : Infinity });

/** What a property is in a window this wide. @param {string} selector @param {string} name @param {number} wide */
export function says(selector, name, wide) {
  const found = rules.findLast((rule) => rule.selector === selector && rule.most >= wide && new RegExp(`(?:^|[;\\s])${name}:`).test(rule.body));
  return found && new RegExp(`(?:^|[;\\s])${name}:\\s*([^;]+)`).exec(found.body)[1].trim();
}

/** How wide a row with columns must be, and how many of its children are left to fill them. @param {string} row @param {number} children @param {number} wide */
export function columnsOf(row, children, wide) {
  const columns = says(row, 'grid-template-columns', wide).match(/minmax\([^)]*\)|\S+/g);
  const gap = says(row, '--cg', wide) ?? says(row, 'column-gap', wide);
  const widths = columns.map((column) => (column === '1fr' ? LONGEST_NAME : numbers(column)[0]));
  const shown = Array.from({ length: children }, (_, i) => i + 1).filter((n) => says(`${row} > :nth-child(${n})`, 'display', wide) !== 'none');
  const [, side] = numbers(says(row, 'padding', wide));
  return { needs: widths.reduce((sum, one) => sum + one, 0) + (columns.length - 1) * numbers(gap)[0] + 2 * side, columns: columns.length, shown };
}

/** What a length comes to in a box in a window this wide, whose scroll bar takes this much of it. @param {string} length @param {number} wide @param {number} [bar] @param {number} [desk] */
export function comesTo(length, wide, bar = 0, desk = 0) {
  const whole = { cqw: wide, '%': wide - bar, vw: desk };
  const plain = length.replace(/([\d.]+)(cqw|vw|%|px)/g, (_, n, unit) => String(unit === 'px' ? n : (n / 100) * whole[unit]));
  return Function('calc', 'max', 'min', 'clamp', `return ${plain}`)(Number, Math.max, Math.min, (low, x, high) => Math.max(low, Math.min(x, high)));
}
