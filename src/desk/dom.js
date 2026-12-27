/** Small helpers for what stands on the screen already. New elements are made in ../html.js. */

/** @param {Element} box @param {string} selector @returns {HTMLElement[]} */
export const all = (box, selector) => /** @type {HTMLElement[]} */ ([...box.querySelectorAll(selector)]);

/**
 * The one that carries this value. Looked for by comparing and not in the selector, since a value from the content may hold
 * anything.
 * @param {Element} box @param {string} name as in data-… @param {string} value @returns {HTMLElement | null}
 */
export const carrying = (box, name, value) => all(box, `[data-${name}]`).find((element) => element.getAttribute(`data-${name}`) === value) ?? null;

/** Changes the words only if they are different, and tells whether they were. @param {Element | null} element @param {string} text */
export function say(element, text) {
  if (!element || element.textContent === text) return false;
  element.textContent = text;
  return true;
}

/** @param {HTMLElement} element @param {HTMLElement} other */
export const looksLike = (element, other) => element.innerHTML === other.innerHTML && element.className === other.className;

/** Makes one element look like another, in place, and tells whether there was a difference. What the other holds moves over. @param {HTMLElement} element @param {HTMLElement} other */
export function become(element, other) {
  if (looksLike(element, other)) return false;
  element.className = other.className;
  element.replaceChildren(...other.childNodes);
  return true;
}

/** Focus without scrolling anything into view. @param {HTMLElement | null | undefined} element */
export const focus = (element) => element?.focus?.({ preventScroll: true });
