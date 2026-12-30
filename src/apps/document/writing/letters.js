import { apply } from './merge.js';

/**
 * The words in an element, and where in them a place on the screen is. A paragraph is one piece of text. Until somebody has
 * written in it, a sentence from the content may hold more: a word that is marked, and islands that are nobody's words, like
 * the name at somebody's cursor.
 *
 * @typedef {{ node: Node, offset: number }} Spot as a browser says it
 */

const isText = (node) => node.nodeType === 3;
const isIsland = (node) => node.nodeType === 1 && node.getAttribute('contenteditable') === 'false';

/** Every piece of text in an element, in order, without the islands. @param {Node} element @returns {Text[]} */
export function pieces(element) {
  return [...element.childNodes].flatMap((node) => (isText(node) ? [/** @type {Text} */ (node)] : isIsland(node) ? [] : pieces(node)));
}

/** @param {Element} element */
export const textOf = (element) => pieces(element).map((piece) => piece.data).join('');

/** How many letters stand before a spot. @param {Element} element @param {Node} node @param {number} offset */
export function lettersBefore(element, node, offset) {
  let letters = 0;
  const walk = (one) => {
    if (one === node && isText(one)) return void (letters += Math.min(offset, one.data.length)) || true;
    const children = [...one.childNodes];
    for (let i = 0; i < children.length; i++) {
      if (one === node && i >= offset) return true;
      if (isIsland(children[i])) {
        if (children[i].contains(node)) return true;
      } else if (isText(children[i]) && children[i] !== node) letters += children[i].data.length;
      else if (walk(children[i])) return true;
    }
    return one === node;
  };
  walk(element);
  return letters;
}

/** @param {Element} element @param {number} offset @returns {Spot} */
export function spotAt(element, offset) {
  let left = offset;
  const all = pieces(element);
  for (const piece of all) {
    if (left <= piece.data.length) return { node: piece, offset: left };
    left -= piece.data.length;
  }
  const last = all.at(-1);
  return last ? { node: last, offset: last.data.length } : { node: element, offset: 0 };
}

/** Writes the words anew. An empty paragraph holds a break, or it would have no height and no place for a caret. @param {Element} element @param {string} text */
export function put(element, text) {
  const { ownerDocument: document } = element;
  element.replaceChildren(text ? document.createTextNode(text) : document.createElement('br'));
}

/** Whether it holds its words as one piece, and nothing else. @param {Element} element */
export const isPlain = (element) => element.childNodes.length === 1 && isText(element.firstChild);

/**
 * Changes only the letters that differ, so the browser's own marks in the rest stay where they are.
 * @param {Element} element @param {import('./merge.js').Hunk[]} hunks @param {string} text what it says afterwards
 */
export function change(element, hunks, text) {
  const piece = /** @type {Text} */ (element.firstChild);
  if (!text || !isPlain(element) || apply(piece.data, hunks) !== text) return put(element, text);
  for (const { at, end, text: words } of [...hunks].reverse()) piece.replaceData(at, end - at, words);
}
