import { draw, html } from '../html.js';
import { TOP } from './drag.js';
import { become } from './widen.js';

/**
 * A window can be given a part of the desk: all of it, a half or a quarter. Drawn to the edge by its title bar, it is shown where
 * it will lie, and lies there when it is let go. The size it had is remembered once, however many parts it has been given since.
 *
 * @typedef {'whole' | 'left' | 'right' | 'top left' | 'top right' | 'bottom left' | 'bottom right'} Part
 * @typedef {import('./frame.js').Place} Place
 * @typedef {import('./drag.js').Size} Size
 * @typedef {import('./windows.js').Windows} Windows
 * @typedef {import('./windows.js').Open} Open
 */

/** px from the edge where the hand is at it. A finger is thicker than a pointer. */
const EDGE = { mouse: 8, touch: 24 };
const CORNER = 76; // px from a corner along the edge. At the top it is only the menu bar, or a window drawn straight to the side would get a quarter

/** The part of the desk the hand asks for, and what it gets if there is no room for that. @param {{ clientX: number, clientY: number, pointerType?: string }} hand @param {Size} desk @returns {Part[]} */
export function partsAt({ clientX: x, clientY: y, pointerType }, { w, h }) {
  const edge = pointerType === 'touch' ? EDGE.touch : EDGE.mouse;
  const beside = (px) => (x < px ? 'left' : x >= w - px ? 'right' : null);
  const side = beside(edge);
  const level = y < TOP ? 'top' : y >= h - CORNER ? 'bottom' : null;
  const isAbove = y < edge;
  const near = side ?? (isAbove || y >= h - edge ? beside(CORNER) : null);
  const corner = level && near ? [/** @type {Part} */ (`${level} ${near}`)] : [];
  return [...corner, ...(side ? [side] : isAbove ? [/** @type {Part} */ ('whole')] : [])];
}

const isHalf = { w: (part) => /left|right/.test(part), h: (part) => /top|bottom/.test(part) };

/** Whether two windows of this app could share the desk so. A phone is too small to be shared. @param {Windows} windows @param {any} app @param {Part} part */
export function hasRoom(windows, app, part) {
  const whole = windows.whole();
  const least = windows.leastOf(app);
  return !windows.desk.size.phone && ['w', 'h'].every((side) => !isHalf[side](part) || 2 * least[side] + whole.x <= whole[side]);
}

/**
 * Where such a part is. Two that lie side by side have all of the desk between them, with as much air as there is beside them.
 * On a screen that has become too small for that, a window keeps its side, and the least size it can have.
 * @param {Windows} windows @param {any} app @param {Part | null} [part] all of it, if nothing is said @returns {Place}
 */
export function partOf(windows, app, part) {
  const whole = windows.whole();
  const least = windows.leastOf(app);
  const air = whole.x;
  const first = (size) => Math.floor((size - air) / 2);
  const isSecond = { w: /right/.test(part), h: /bottom/.test(part) };
  const size = (side) => Math.max(least[side], isSecond[side] ? whole[side] - air - first(whole[side]) : first(whole[side]));
  const w = isHalf.w(part) ? size('w') : whole.w;
  const h = isHalf.h(part) ? size('h') : whole.h;
  return { x: isSecond.w ? whole.x + whole.w - w : whole.x, y: isSecond.h ? whole.y + whole.h - h : whole.y, w, h };
}

/** @param {Windows} windows @param {Open} window @param {Part} part @param {Place} [before] where it goes back to */
export function lay(windows, window, part, before = window.before ?? window.turned ?? window.frame.place) {
  Object.assign(window, { before, part, turned: undefined });
  become(windows.desk, window, partOf(windows, window.app, part));
  window.frame.dropExtraRoom();
}

/** As large as it was, and where it was. @param {Windows} windows @param {Open} window */
export function giveBack(windows, window) {
  const place = windows.inReach(window.before);
  Object.assign(window, { before: null, turned: undefined });
  become(windows.desk, window, place);
  window.frame.dropExtraRoom();
}

/** What a window in the hand knows of the desk: the size it gets back when it is drawn loose, and where it lands if it is let go now. */
export class Landing {
  /** @param {Windows} windows @param {Open} window */
  constructor(windows, window) {
    Object.assign(this, { windows, window });
    /** @type {Part | null} */
    this.part = null;
    /** @type {HTMLElement | null} */
    this.element = null;
    this.before = window.before;
    this.isRefused = false;
    this.isOver = false;
    this.key = (event) => {
      if (event.key !== 'Escape' || !this.part) return;
      event.preventDefault();
      event.stopPropagation(); // or a number half written would go, too
      this.isRefused = true;
      this.show(null);
    };
    windows.desk.document.addEventListener('keydown', this.key, true);
  }

  /** It lies in a part of the desk, and stays there until it is drawn loose. */
  get isLaid() {
    return Boolean(this.window.before || this.window.turned);
  }

  /** It lies there no more. @returns {Size | null} what it was before. On a phone it stays as large as it is */
  loosen() {
    const { window } = this;
    const size = this.windows.desk.size.phone ? null : window.before;
    Object.assign(window, { before: null, turned: undefined });
    if (size) window.frame.dropExtraRoom();
    return size;
  }

  /** The hand is here now. After Escape nothing is offered until it has been away from the edge. @param {PointerEvent} hand */
  over(hand) {
    if (this.isOver) return;
    const { windows, window } = this;
    const part = partsAt(hand, windows.desk.size).find((one) => hasRoom(windows, window.app, one)) ?? null;
    if (!part) this.isRefused = false;
    this.show(this.isRefused ? null : part);
  }

  /** @param {Part | null} part */
  show(part) {
    if (part === this.part) return;
    const { windows, window, element: old } = this;
    const { moves, document } = windows.desk;
    this.part = part;
    this.element = null;
    if (old) moves.fade(old, null, 0, moves.T.light.shut, () => old.remove());
    if (!part) return;
    const { x, y, w, h } = partOf(windows, window.app, part);
    this.element = draw(document, html`<i class="lands" aria-hidden="true" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${window.z}"></i>`);
    windows.desk.element.insertBefore(this.element, window.frame.element); // as high as the window, and under it
    moves.fade(this.element, 0, 1, moves.T.light.come);
  }

  /** The hand lets go, or the window is taken out of it. @param {boolean} [isDone] @returns {boolean} whether it was given a part of the desk */
  end(isDone = false) {
    const { windows, window, part, before } = this;
    this.isOver = true;
    windows.desk.document.removeEventListener('keydown', this.key, true);
    this.show(null);
    if (isDone && part) lay(windows, window, part, before ?? window.frame.place);
    return Boolean(isDone && part);
  }
}
