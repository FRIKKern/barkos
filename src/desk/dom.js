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

/** Whether this is the one among many that is pointed at, for the eye and for whoever hears the page. @param {HTMLElement} element @param {boolean} is */
export const point = (element, is) => (is ? element.setAttribute('aria-current', 'true') : element.removeAttribute('aria-current'));

/** Focus without scrolling anything into view. @param {HTMLElement | null | undefined} element */
export const focus = (element) => element?.focus?.({ preventScroll: true });

const OVER = 16; // px from the edge where a scroll bar lies when it takes no room of its own

/** A press on a box's own scroll bar. The browser says only which box it was, so where it was tells the rest. A finger scrolls the content itself. @param {any} event */
export function onBar({ target, offsetX, pointerType }) {
  if (pointerType === 'touch' || !target.hasAttribute?.('data-scrolls') || target.scrollHeight <= target.clientHeight) return false;
  const takesRoom = target.offsetWidth > target.clientWidth;
  return offsetX >= target.clientWidth - (takesRoom ? 0 : OVER);
}

/**
 * Hears a press when it is known to be one. A mouse presses at once. A finger may be about to scroll, so it is heard when it is
 * lifted, and not at all if the browser scrolled with it. On the edges and the title bar of a window nothing scrolls.
 * @param {any} element @param {(event: any) => void} listen gets the press as it began, or as it ended if what was under it has been drawn anew @param {boolean} [first] before anybody inside
 * @returns {() => void} stops listening
 */
export function onPress(element, listen, first = false) {
  /** @type {Map<number, any>} */
  const down = new Map();
  const press = (event) => {
    if (event.pointerType === 'touch' && !event.target.closest('[data-drag], [data-edge]')) down.set(event.pointerId, event);
    else listen(event);
  };
  const lift = (event) => {
    const began = down.get(event.pointerId);
    down.delete(event.pointerId);
    if (began && event.type === 'pointerup') listen(began.target.isConnected ? began : event);
  };
  const ways = Object.entries({ pointerdown: press, pointerup: lift, pointercancel: lift });
  for (const [name, way] of ways) element.addEventListener(name, way, first);
  return () => ways.forEach(([name, way]) => element.removeEventListener(name, way, first));
}
