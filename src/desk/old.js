import { all } from './dom.js';

/**
 * The desk as it was, on top of the new one while the theme changes. Its light goes from 1 to 0, and back if somebody
 * turns round. It is only to be looked at: every press and every key goes to the desk under it, where the caret, an open
 * menu and what is scrolled are the ones that were there.
 *
 * It isn't a picture taken by the browser (`document.startViewTransition`), for a browser that shows one loses every press.
 *
 * @typedef {object} Old
 * @property {import('./look.js').Theme} theme
 * @property {import('../motion/value.js').Value} light
 * @property {() => void} remove
 */

/** @param {import('./desk.js').Desk} desk @param {import('./look.js').Theme} theme @param {string} [photograph] quick to read @returns {Old} */
export function keepOld({ element, motion }, theme, photograph) {
  const copy = /** @type {HTMLElement} */ (element.cloneNode(true));
  copy.classList.add('old');
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  for (const wall of all(copy, '.wall')) {
    if (wall.dataset.theme !== theme) wall.remove();
    else if (photograph) {
      wall.querySelector('.photo').setAttribute('decoding', 'sync'); // or its first picture may be without the photograph
      wall.querySelector('.photo').setAttribute('src', photograph);
    }
  }
  element.parentNode.appendChild(copy);
  const scrolled = all(element, '[data-scrolls]');
  all(copy, '[data-scrolls]').forEach((box, i) => (box.scrollTop = scrolled[i].scrollTop));
  copyPicture(element.querySelector('.ground'), copy.querySelector('.ground'));
  return { theme, light: motion.value(1, (part) => (copy.style.opacity = part.toFixed(3)), 0.002), remove: () => copy.remove() };
}

/** A copied canvas is empty until it is drawn on. @param {HTMLCanvasElement} from @param {HTMLCanvasElement} to */
function copyPicture(from, to) {
  if (from?.width) to?.getContext('2d')?.drawImage(from, 0, 0);
}
