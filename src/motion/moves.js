import { Rows } from './rows.js';

/**
 * The movements everything shares. Each works on what stands on the screen right now, so it can begin again in the middle
 * of itself. Only transform and opacity change while something moves.
 *
 * One thing can be moved by several values at once: `y` closing up, `x` a shake of the head, `s` the size under the
 * finger, `o` its light. They are kept here, by element, and written together.
 *
 * @typedef {'x' | 'y' | 's' | 'o'} Way
 * @typedef {{ x?: import('./value.js').Value, y?: import('./value.js').Value, s?: import('./value.js').Value, o?: import('./value.js').Value, hints: Set<string> }} Held
 */

export const px = (n) => Math.round(n * 100) / 100;
const CLOSE = { x: 0.05, y: 0.1, s: 0.0004, o: 0.002 };

export class Moves {
  /** @param {import('./motion.js').Motion} motion */
  constructor(motion) {
    this.motion = motion;
    this.T = motion.T;
    /** @type {WeakMap<Element, Held>} */
    this.all = new WeakMap();
    /** @type {Set<HTMLElement>} what has stepped back, and hasn't turned yet */
    this.turning = new Set();
    this.rows = new Rows(this);
  }

  /** @param {Element} element @returns {Held} */
  held(element) {
    if (!this.all.has(element)) this.all.set(element, { hints: new Set() });
    return this.all.get(element);
  }

  /** @param {HTMLElement} element @param {Way} way @param {number} [at] where it stands if it has never moved */
  value(element, way, at = way === 's' || way === 'o' ? 1 : 0) {
    const held = this.held(element);
    held[way] ??= this.motion.value(at, () => (way === 'o' ? this.light(element) : this.place(element)), CLOSE[way]);
    return held[way];
  }

  /** @param {HTMLElement} element */
  place(element) {
    const { x, y, s } = this.held(element);
    const [across, down, size] = [x?.now ?? 0, y?.now ?? 0, s?.now ?? 1];
    const moved = across || down ? [`translate3d(${px(across)}px,${px(down)}px,0)`] : [];
    if (size !== 1) moved.push(`scale(${size.toFixed(4)})`);
    element.style.transform = moved.join(' ');
    this.hint(element, 'transform', moved.length > 0);
  }

  /** @param {HTMLElement} element */
  light(element) {
    const { now } = this.held(element).o;
    element.style.opacity = now === 1 ? '' : now.toFixed(3);
    this.hint(element, 'opacity', now !== 1);
  }

  /**
   * Told in advance, the browser moves a finished picture instead of drawing it again. Told only while it moves, the
   * words are sharp at rest.
   * @param {HTMLElement} element @param {string} what @param {boolean} on
   */
  hint(element, what, on) {
    const { hints } = this.held(element);
    if (hints.has(what) === on) return;
    if (on) hints.add(what);
    else hints.delete(what);
    element.style.willChange = [...hints].join(',');
  }

  /**
   * Light on one thing; whatever it was on its way to is forgotten.
   * @param {HTMLElement} element
   * @param {number | null} from null: from where it is
   * @param {number} to
   * @param {number} ms
   * @param {() => void} [done]
   */
  fade(element, from, to, ms, done) {
    const light = this.value(element, 'o', from ?? 1);
    if (from !== null && !light.live) light.set(from);
    return light.to(to, { light: ms, done });
  }

  /** The first half of a longer text giving way to another: it sinks, and can still be read. @param {HTMLElement} element */
  dip(element) {
    const { out, low } = this.T.word;
    this.value(element, 'o').to(low, { light: out, full: 1 - low });
  }

  /** The second half: the new text comes up to full light. @param {HTMLElement} element */
  rise(element) {
    const { in: ms, up } = this.T.word;
    const light = this.value(element, 'o', up);
    if (!light.live) light.set(up);
    light.to(1, { light: ms, full: 1 - up });
  }

  /** These are about to turn, because an amount is about to land. @param {(HTMLElement | null)[]} elements @param {number} [low] */
  near(elements, low = this.T.land.low) {
    for (const element of elements) {
      if (!element) continue;
      this.turning.add(element);
      this.value(element, 'o').to(low, { light: this.T.land.out, full: 1 - low, start: 0.5 });
    }
  }

  /** These have turned, and come up from wherever they are. @param {Iterable<HTMLElement>} elements */
  turned(elements) {
    const { in: ms, low } = this.T.land;
    for (const element of [...elements]) {
      const light = this.value(element, 'o');
      if (!this.turning.delete(element)) light.set(low); // nobody saw it coming: it was taken back, or done just now
      light.to(1, { light: ms, full: 1 - low });
    }
  }

  /** Everything has landed. What stepped back and didn't turn after all, because it was undone, comes up as it was. */
  landed() {
    this.turned(this.turning);
  }

  /** It takes its new place at once and is seen to come from the old one. @param {HTMLElement} element @param {number} from px @param {{ rest?: number, speed?: number, done?: () => void }} way */
  comeDown(element, from, way) {
    this.value(element, 'y').set(from).to(0, way);
  }

  /** Everything inside is put down where it belongs: before it is kept, or taken away. @param {Element} box */
  settle(box) {
    for (const element of box.querySelectorAll('*')) {
      const held = this.all.get(element);
      if (!held) continue;
      this.rows.forget(element);
      held.x?.set(0);
      held.y?.set(0);
      held.s?.set(1);
      held.o?.set(1);
      if (!element.getAttribute('style')) element.removeAttribute('style');
    }
  }
}
