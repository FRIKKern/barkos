import { px } from '../motion/moves.js';
import { all, say } from './dom.js';

/**
 * One window as it is seen. It *is* where `place` says; its picture may stand off from there by x, y and a scale, and
 * those fall back to nothing. So a window can be caught, turned round or moved again in the middle of any
 * movement, and never jumps.
 *
 * A window's ways are measured by the clock and not by the spring: they are over when their time is, to the last pixel.
 *
 * @typedef {{ x: number, y: number, w: number, h: number }} Place
 * @typedef {{ x: number, y: number }} Spot
 */

const OFF = ['x', 'y', 'wide', 'high'];
/** A window in the Dock is as large as its icon. */
const IN_DOCK = { w: 44, h: 40 };
/** On its way in it is solid until this much of the way is behind it, when all but its top edge is behind the tray. */
const SOLID = { until: 0.95, gone: 0.99 };

export class Frame {
  /** @param {HTMLElement} element @param {Place} place @param {import('../motion/moves.js').Moves} moves */
  constructor(element, place, moves) {
    this.element = element;
    this.moves = moves;
    this.motion = moves.motion;
    this.T = moves.T;
    this.place = place;
    const show = () => this.show();
    const { value } = this.motion;
    this.x = value(0, show, 0.1);
    this.y = value(0, show, 0.1);
    this.wide = value(1, show, 0.0005);
    this.high = value(1, show, 0.0005);
    /** Set while it is on its way into or out of the Dock: its scale there. */
    this.small = 0;
    /** Set while its size changes in the hand: how many px from its left side it is held when it has come to rest. That place stands still. */
    this.lean = 0;
    this.old = null;
    this.put();
  }

  /** @param {string} name */
  part(name) {
    return /** @type {HTMLElement} */ (this.element.querySelector(name));
  }

  /** What stands beside the title about how safe the content is. @param {string} words */
  saved(words) {
    say(this.part('.sub'), words);
  }

  put() {
    const { x, y, w, h } = this.place;
    Object.assign(this.element.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    this.element.style.setProperty('--end', `${x + w}px`);
  }

  /** It has another size, so the room a page got at its end for the size it was opened in is no longer needed: see `bring` in start.js. */
  dropExtraRoom() {
    for (const box of all(this.element, '[data-scrolls]')) box.style.setProperty('--more', '');
  }

  show() {
    const { style } = this.element;
    const [x, y, wide, high] = [this.across, this.y.now, this.wide.now, this.high.now];
    const scaled = wide !== 1 || high !== 1;
    const moved = Boolean(x || y || scaled);
    style.transform = moved ? `translate3d(${px(x)}px,${px(y)}px,0)${scaled ? ` scale(${wide.toFixed(4)},${high.toFixed(4)})` : ''}` : '';
    this.moves.hint(this.element, 'transform', moved);
    if (this.small) style.opacity = this.lightOnTheWay(wide).toFixed(3);
    this.old?.follow();
  }

  /** It goes into the Dock; it does not dissolve above it. @param {number} wide */
  lightOnTheWay(wide) {
    const gone = (1 - wide) / (1 - this.small);
    return Math.max(0, Math.min(1, (SOLID.gone - gone) / (SOLID.gone - SOLID.until)));
  }

  /** @param {boolean} on */
  setFront(on) {
    this.element.classList.toggle('on', on);
  }

  /** How far to the side of its place it is seen. */
  get across() {
    return this.x.now + this.lean * (1 - this.wide.now);
  }

  /** What is seen right now. @returns {Place} */
  seen() {
    const { x, y, w, h } = this.place;
    return { x: x + this.across, y: y + this.y.now, w: w * this.wide.now, h: h * this.high.now };
  }

  /** It is held no more, and nothing is seen of that. */
  free() {
    const { across } = this;
    this.lean = 0;
    if (across !== this.x.now) this.x.set(across);
  }

  /** It belongs somewhere else from now on; nothing is seen to move yet. @param {Place} place */
  moveTo(place) {
    const { x, y, w, h } = this.seen();
    this.lean = 0;
    this.place = place;
    this.put();
    this.x.set(x - place.x);
    this.y.set(y - place.y);
    this.wide.set(w / place.w);
    this.high.set(h / place.h);
  }

  /** Caught by an edge: from now on it is this, on whole pixels and in its own size, and nothing in it is on its way any more. @param {Place} place */
  holdAt(place) {
    this.lean = 0;
    this.place = place;
    this.put();
    this.x.set(0);
    this.y.set(0);
    this.wide.set(1);
    this.high.set(1);
    this.home(1);
  }

  /** The picture comes home to where the window is. @param {number} ms @param {() => void} [done] */
  home(ms, done) {
    const goal = (name) => (name === 'x' || name === 'y' ? 0 : 1);
    const home = () => {
      if (this.small) this.element.style.opacity = '';
      this.small = this.lean = 0;
      done?.();
    };
    if (this.motion.calm) {
      for (const name of OFF) this[name].set(goal(name));
      return home();
    }
    let left = OFF.length;
    for (const name of OFF) this.send(name, goal(name), { light: ms, done: () => --left || home() });
  }

  /** All four take the same time, however far each has to go. @param {string} name @param {number} goal @param {import('../motion/value.js').Way} way */
  send(name, goal, way) {
    const value = this[name];
    value.to(goal, { ...way, full: Math.abs(goal - value.at()) || 1 });
  }

  /** It is new, and comes up where it shall stand. @param {() => void} done */
  arrive(done) {
    const { arrive, light } = this.T;
    if (!this.motion.calm) {
      const { w, h } = this.place;
      this.wide.set(arrive);
      this.high.set(arrive);
      this.x.set((w * (1 - arrive)) / 2);
      this.y.set((h * (1 - arrive)) / 2);
      this.home(light.arrive);
    }
    this.moves.fade(this.element, 0, 1, this.motion.calm ? light.come : light.arrive, done);
  }

  /** The hand let go: it stands there, on whole pixels. If its size was still changing, that goes on where it stands. */
  stay() {
    const size = this.wide.live ? this.wide : this.high;
    const left = size.live ? size.until - this.motion.now() : 1;
    const { x, y } = this.place;
    this.place = { ...this.place, x: Math.round(x + this.x.now), y: Math.round(y + this.y.now) };
    this.put();
    this.x.set(0);
    this.y.set(0);
    this.home(left);
  }

  /** Where it stands off to when it is in the Dock. @param {Spot} spot the middle of its icon */
  inDock({ x, y }) {
    const { place } = this;
    return { x: x - IN_DOCK.w / 2 - place.x, y: y - IN_DOCK.h / 2 - place.y, wide: IN_DOCK.w / place.w, high: IN_DOCK.h / place.h };
  }

  /** @param {Spot} spot @param {() => void} done */
  intoDock(spot, done) {
    this.free();
    this.element.style.pointerEvents = 'none';
    if (this.motion.calm) return this.moves.fade(this.element, null, 0, this.T.light.shut, () => (done(), this.moves.fade(this.element, null, 1, 1)));
    const to = this.inDock(spot);
    this.small = to.wide;
    let left = OFF.length;
    for (const name of OFF) this.send(name, to[name], { light: this.T.light.dock, start: 0.5, done: () => --left || done() });
  }

  /** Turned round on its way in, it comes back from where it is. @param {Spot} spot @param {boolean} fresh whether it was put away @param {() => void} done */
  outOfDock(spot, fresh, done) {
    this.element.style.pointerEvents = '';
    if (this.motion.calm) {
      this.home(0);
      return this.moves.fade(this.element, fresh ? 0 : null, 1, this.T.light.come, done);
    }
    const from = this.inDock(spot);
    if (fresh) for (const name of OFF) this[name].set(from[name]);
    this.small = from.wide;
    this.show();
    const share = Math.min(1, (1 - this.wide.now) / (1 - from.wide)); // a shorter way takes less time
    this.home(Math.max(1, this.T.light.dock * share), done);
  }

  /** @param {() => void} done */
  leave(done) {
    this.free();
    const { w, h } = this.place;
    const size = 0.985;
    const way = { light: this.T.light.shut };
    this.element.classList.add('gone');
    this.element.style.pointerEvents = 'none';
    this.small = 0;
    if (this.wide.now !== 1) for (const name of OFF) this[name].stop(); // on its way: it goes from where it is
    else if (!this.motion.calm) {
      this.send('wide', size, way);
      this.send('high', size, way);
      this.send('x', (w * (1 - size)) / 2, way);
      this.send('y', (h * (1 - size)) / 2, way);
    }
    this.moves.fade(this.element, null, 0, this.T.light.shut, done);
  }

  /**
   * From one real rectangle to another. The old picture rides along on top and lets go of its light, and then the new
   * words come: no word is seen stretched for long.
   * @param {Place} place @param {() => void} done
   */
  becomes(place, done) {
    this.home(this.turnTo(place), done);
  }

  /** The same while a hand has it: from now on the hand says where it is, and it takes its new size round the place it is held by. @param {Place} place @param {number} share how far to the right in it that is, 0 to 1 */
  inHand(place, share) {
    const ms = this.turnTo(place);
    this.lean = share * place.w;
    this.x.set(0);
    this.y.set(0);
    this.home(ms);
  }

  /** It is the other rectangle, with its words on their way, and is still seen as the old one. @param {Place} place @returns {number} ms to get there */
  turnTo(place) {
    const ms = this.timeTo(place);
    const out = Math.min(this.T.light.gone, ms * 0.4);
    this.old?.remove();
    this.old = new OldPicture(this, out);
    this.moveTo(place);
    const words = this.part('.clip');
    this.moves.fade(words, 0, 0, 1);
    this.moves.rows.wait(words, out, () => this.moves.fade(words, null, 1, Math.min(this.T.light.come, ms - out)));
    return ms;
  }

  /** How long the way there is, from what is seen now. @param {Place} place */
  timeTo({ x, y, w, h }) {
    const now = this.seen();
    const { px: each, ms, least, most } = this.T.grow;
    const farthest = Math.max(...[now.x - x, now.y - y, now.x + now.w - x - w, now.y + now.h - y - h].map(Math.abs));
    return Math.max(least, Math.min(most, (farthest / each) * ms));
  }
}

/** A window's last picture before it changed size. */
class OldPicture {
  /** @param {Frame} frame @param {number} ms */
  constructor(frame, ms) {
    this.frame = frame;
    this.place = frame.place;
    const { element } = frame;
    this.element = /** @type {HTMLElement} */ (element.cloneNode(true));
    this.element.classList.add('gone');
    this.element.setAttribute('aria-hidden', 'true');
    this.element.style.pointerEvents = 'none';
    element.parentNode.insertBefore(this.element, element.nextSibling);
    const scrolled = all(element, '[data-scrolls]');
    all(this.element, '[data-scrolls]').forEach((box, i) => (box.scrollTop = scrolled[i].scrollTop));
    frame.moves.fade(this.element, 1, 0, ms, () => this.remove());
  }

  follow() {
    const now = this.frame.seen();
    const { x, y, w, h } = this.place;
    this.element.style.transform = `translate3d(${px(now.x - x)}px,${px(now.y - y)}px,0) scale(${(now.w / w).toFixed(4)},${(now.h / h).toFixed(4)})`;
  }

  remove() {
    this.element.remove();
    if (this.frame.old === this) this.frame.old = null;
  }
}
