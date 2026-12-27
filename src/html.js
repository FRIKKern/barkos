import { icon as lines } from './icons/ui.js';

/**
 * The only way to make elements from text. What somebody has written is never markup: whatever is put into html`…` is
 * written as the letters it is, in a sentence and in an attribute alike, unless it was made by html`…` itself. A piece that
 * wasn't made here can't become elements at all, so forgetting is a fault you see and not a door left open.
 *
 * No other file sets innerHTML, and `npm run check` sees to it. Every attribute has its quotes.
 */

const MARKS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** A piece of markup. Nobody else can make one. @typedef {Html} Piece */
class Html {
  /** @param {string} text */
  constructor(text) {
    this.text = text;
  }
  toString() {
    return this.text;
  }
}

/** Nothing at all is written for what isn't there, so `${isOn && html`…`}` can stand in a sentence. @param {any} value @returns {string} */
function written(value) {
  if (value instanceof Html) return value.text;
  if (Array.isArray(value)) return value.map(written).join('');
  if (value === undefined || value === null || value === false) return '';
  return String(value).replace(/[&<>"']/g, (mark) => MARKS[mark]);
}

/** @param {TemplateStringsArray} pieces @param {any[]} values */
export const html = (pieces, ...values) => new Html(pieces.reduce((text, piece, i) => text + written(values[i - 1]) + piece));

/** A small icon. @param {any} name @param {number} [size] */
export const icon = (name, size) => new Html(lines(name, size));

/** Puts new elements in place of what an element holds. @param {Element} element @param {Piece} inside */
export function fill(element, inside) {
  if (!(inside instanceof Html)) throw new TypeError(`Only what html\`…\` has made can become elements, and not ${typeof inside}`);
  element.innerHTML = inside.text;
}

/** The first element of a piece. @param {Document} document @param {Piece} piece @returns {HTMLElement} */
export function draw(document, piece) {
  const box = document.createElement('div');
  fill(box, piece);
  return /** @type {HTMLElement} */ (box.firstElementChild);
}
