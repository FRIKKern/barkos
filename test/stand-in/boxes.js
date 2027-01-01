import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Where things stand and how much of them is seen. Not a layout engine: a rule for each kind of thing that moves, so that
 * every movement has a true place to come from and to go to. And the light the style sheets give a thing at rest.
 */

const px = (text) => parseFloat(text) || 0;
const has = (element, name) => element.classList.contains(name);
const LINE = 24;
const LETTERS = 82; // in a line of a page
const WIDE = 7; // px, each of them

/** Everything that lies in a row with this one. What rides along on top is not in the row. */
const inRow = (element) => element.parentNode.children.filter((one) => !has(one, 'glide'));

/** How high the words of a paragraph are. */
export const linesOf = (element) => Math.max(1, Math.ceil(element.textContent.length / LETTERS));

function heightInPage(element) {
  if (has(element, 'live')) return 45 + 36 * element.querySelectorAll('.lr').length;
  if (has(element, 'decide')) return 28;
  const own = element.tag === 'p' ? LINE * linesOf(element) : element.tag === 'h1' ? 40 : LINE;
  return Math.max(px(element.style.minHeight), own);
}
const gapAfter = (element) => (element.style.position === 'absolute' ? -heightInPage(element) : element.tag === 'h2' ? 8 : 16);

/** The box of an element as it is laid out, before anything moves it. */
function laidOut(element, view) {
  const parent = element.parentNode;
  if (has(element, 'desk') || !parent || parent.tag === 'body') return { left: 0, top: 0, width: view.w, height: view.h };
  const { style } = element;
  if (has(element, 'win')) return { left: px(style.left), top: px(style.top), width: px(style.width), height: px(style.height) };
  if (has(element, 'dock')) return { left: view.w / 2 - 172, top: view.h - 76, width: 344, height: 64 };
  if (has(element, 'di')) return { left: view.w / 2 - 164 + 56 * inRow(element).indexOf(element), top: view.h - 68, width: 48, height: 48 };
  if (has(element, 'note')) return noteBox(element, view);
  const box = boxOf(parent, view);
  if (has(element, 'menu')) return { ...box, width: 296, height: 8 + 28 * element.querySelectorAll('button').length + 9 * element.querySelectorAll('hr').length }; // as wide as what is said about a trial
  const at = inRow(element).indexOf(element);
  const row = (height, start = 0) => ({ left: box.left, top: box.top + start + at * height, width: box.width, height });
  if (has(element, 'col')) return { ...box, top: box.top - parent.scrollTop };
  if (has(element, 'others')) return { ...box, width: 0, height: 0 };
  if (has(element, 'sum')) return { ...box, top: box.top + 48, height: 84 };
  if (has(element, 'rows')) return { ...box, top: box.top + 165, height: box.height - 165 };
  if (has(element, 'tr')) return row(32, 6);
  if (has(element, 'lr')) return row(36, 4);
  if (has(element, 'o')) {
    const heads = inRow(element).slice(0, at).filter((one) => has(one, 'gl')).length;
    return { left: box.left, top: box.top + 20 + 42 * (at - heads) + 44 * heads, width: 440, height: 42 };
  }
  if (element.dataset.task) return row(36);
  if (has(parent, 'seg')) return { left: box.left + (at ? 59 : 0), top: box.top, width: at ? 95 : 57, height: 28 };
  if (has(parent, 'col')) {
    const above = inRow(element).slice(0, at).reduce((sum, one) => sum + heightInPage(one) + gapAfter(one), 0);
    return { left: box.left, top: box.top + above, width: 600, height: heightInPage(element) };
  }
  // side by side: the cells of a row, the parts of a line, two buttons
  if (['tr', 'lr', 'sum', 'tk1', 'under'].some((name) => has(parent, name))) return { left: box.left + at * 200, top: box.top, width: 190, height: box.height };
  if (has(parent, 'decide')) return { left: box.left + at * 160, top: box.top, width: element.tag === 'button' ? 123 : 150, height: 28 };
  if (element.tag === 'button') return { left: box.left, top: box.top, width: has(element, 'go') ? 220 : 90, height: 28 };
  return box;
}

/** The box as it is seen, with what moves it. */
export function boxOf(element, view) {
  const { left, top, width, height } = laidOut(element, view);
  const moved = element.style.transform;
  const [, across, down] = /translate3d\(([-\d.]+)px,([-\d.]+)px/.exec(moved) ?? [0, 0, 0];
  const [, wide, high] = /scale\(([\d.]+)(?:,([\d.]+))?\)/.exec(moved) ?? [0, 1, 1];
  const box = { left: left + Number(across), top: top + Number(down), width: width * Number(wide), height: height * Number(high ?? wide) };
  return { ...box, x: box.left, y: box.top, right: box.left + box.width, bottom: box.top + box.height };
}

/** The line a caret is on. @param {{ node: any, offset: number }} at */
export function caretBox({ node, offset }, view) {
  const block = node.parentNode.closest('[data-para]') ?? node.parentNode;
  const words = [];
  const walk = (one) => (one === node ? true : (one.nodeType === 3 && words.push(one.data), one.childNodes.some(walk)));
  walk(block);
  const { left, top } = boxOf(block, view);
  const before = words.join('').length + offset;
  const line = Math.floor(Math.max(0, before - 1) / LETTERS);
  const x = left + (before - line * LETTERS) * WIDE;
  return { left: x, right: x, width: 0, height: LINE, top: top + line * LINE, bottom: top + (line + 1) * LINE };
}

/** @param {any} element */
export const heightOf = (element, view) => laidOut(element, view).height;
/** From the top of what it lies in, whatever moves it. */
export const topOf = (element, view) => laidOut(element, view).top - laidOut(element.parentNode, view).top;
export const widthOf = (element, view) => laidOut(element, view).width;

// ---------- light ----------

const styles = join(import.meta.dirname, '../../styles');

/** Every style sheet as one text, in the order the page reads them. */
export function readStyles() {
  const page = readFileSync(join(import.meta.dirname, '../../index.html'), 'utf8');
  const names = [...page.matchAll(/href="styles\/([\w-]+\.css)"/g)].map(([, name]) => name);
  if (names.length !== readdirSync(styles).length) throw new Error('index.html does not read every style sheet');
  return names.map((name) => readFileSync(join(styles, name), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Every plain rule, without the ones for a pointer or for a small window. */
export function rulesOf(css) {
  const plain = css.replace(/@(?:media|container|keyframes)[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  return [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) =>
    selectors.split(/,(?![^(]*\))/).map((selector) => ({ selector: selector.trim(), body })),
  );
}

const LIGHT = rulesOf(readStyles())
  .filter(({ selector }) => !/:(?!not)/.test(selector))
  .map(({ selector, body }) => ({ selector, opacity: /(?:^|;)\s*opacity:\s*([\d.]+)/.exec(body)?.[1], visibility: /(?:^|;)\s*visibility:\s*(\w+)/.exec(body)?.[1] }))
  .filter(({ opacity, visibility }) => opacity || visibility);

/** What an element says itself, or what the style sheets say about it. */
function own(element, name) {
  if (element.style[name]) return element.style[name];
  return LIGHT.findLast((rule) => rule[name] && element.matches(rule.selector))?.[name] ?? '';
}

/** How much of it can be seen, 0 to 1: its own light, and that of everything it lies in. */
export function lightOf(element) {
  let light = 1;
  let visibility = '';
  for (let one = element; one?.nodeType === 1 && one.tag !== 'body'; one = one.parentNode) {
    if (one.style.display === 'none') return 0;
    light *= Number(own(one, 'opacity') || 1);
    visibility ||= own(one, 'visibility');
  }
  return visibility === 'hidden' ? 0 : light;
}

// ---------- what the desk says ----------

const NOTES = rulesOf(readStyles()).filter(({ selector }) => /^\.note(\[|$)/.test(selector));

/** As the style sheet says it: “16px”, “calc(50% + 132px)”. @param {any} note @param {string} name @param {number} whole */
function lengthOf(note, name, whole) {
  const says = new RegExp(`[;\\s]${name}:\\s*(?:calc\\()?(?:([\\d.]+)%)?\\s*([+-]?)\\s*(?:([\\d.]+)px)?`);
  const rule = NOTES.findLast(({ selector, body }) => says.test(body) && note.matches(selector));
  const [, part = 0, sign = '', px = 0] = says.exec(rule?.body) ?? [];
  return (whole * part) / 100 + Number(sign + px);
}

/** Its words have as many lines as they need there, and buttons that have no room beside them stand below. @param {any} note */
function noteBox(note, view) {
  const { at } = note.dataset;
  const [left, end, bottom] = [lengthOf(note, 'left', view.w), view.w - lengthOf(note, 'right', view.w), view.h - lengthOf(note, 'bottom', view.h)];
  const [words, ...others] = note.children.map((one) => one.textContent.length * WIDE);
  const beside = others.reduce((sum, one) => sum + one + 40, 0);
  const width = Math.min(end - left, 22 + words + beside);
  const lines = (long) => Math.ceil(long / (width - 22));
  const height = 22 + words + beside <= end - left ? 40 : Math.max(40, 12 + 18 * lines(words) + 32 * lines(beside));
  const top = at === 'over' ? bottom - height : at === 'bar' ? lengthOf(note, 'top', view.h) : (lengthOf(note, 'top', view.h) + bottom - height) / 2;
  return { left: at === 'right' ? left : at === 'over' ? (left + end - width) / 2 : end - width, top, width, height };
}
