import { draw, html } from '../html.js';
import { asStyle, isLow } from './density.js';
import { dragWindow, resizeWindow, TOP } from './drag.js';
import { Frame } from './frame.js';
import { LIGHTS } from './lights.js';
import { discs, followPeople } from './people.js';

/**
 * The windows on the desk: which there are, who is in front, and the way each of them comes and goes.
 *
 * @typedef {object} Open a window that is open; `id` is the file it shows
 * @property {string} id
 * @property {any} app
 * @property {Frame} frame
 * @property {number} z
 * @property {boolean} away in the Dock
 * @property {number} put when it was put there, counted: the last one comes back first
 * @property {boolean} hidden with its whole app, and only that: a window that is away stays in the Dock
 * @property {import('./frame.js').Place | null} before where it was before it filled the desk
 * @property {any} work what the app gave back when it was mounted
 * @property {string} [row] where in the file you are
 */

const DOCK = 76; // px at the bottom that the Dock wants for itself
const EDGES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'].map((edge) => html`<span class="h ${edge}" data-edge="${edge}"></span>`);

export class Windows {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    /** @type {Open[]} */
    this.list = [];
    this.puts = 0;
    /** @type {Open | undefined} */
    this.was = undefined;
    /** Whether what is pressed leaves the front window, and the keys, where they are. */
    this.isAside = false;
    desk.pace.watch({ type: 'file' }, ({ moment }) => moment === 'land' && this.showPeople());
    desk.element.addEventListener('pointerdown', (event) => this.touch(event));
    desk.element.addEventListener('mousedown', (event) => this.isAside && event.preventDefault()); // or the browser would take the caret away
    desk.element.addEventListener('dblclick', (event) => {
      if (event.target.closest('[data-drag]') && !event.target.closest('button')) this.fill(this.at(event.target).id);
    });
  }

  /** @param {string} id */
  get(id) {
    return this.list.find((window) => window.id === id);
  }

  /** The window something lies in. @param {Element} element */
  at(element) {
    return this.get(element.closest('.win:not(.gone)')?.dataset.file);
  }

  front() {
    return this.list.filter((window) => !window.away && !window.hidden).sort((a, b) => b.z - a.z)[0];
  }

  /** @param {string} id @param {{ place?: import('./frame.js').Place, behind?: number, density?: import('./density.js').Density, instantly?: boolean }} [how] */
  open(id, how = {}) {
    const window = this.get(id);
    if (!window) return this.make(id, how);
    this.unhide((other) => other.app === window.app);
    if (window.away) this.bringBack(window);
    else this.raise(window);
    window.work.focus?.();
    return window;
  }

  make(id, { place, behind, density, instantly }) {
    const { desk } = this;
    const file = desk.content.one('file', id);
    const app = desk.appFor(file.kind);
    this.uncover((window) => window.app === app); // if it was hidden, it is there again with all it had
    const low = isLow(desk.size.h);
    const element = draw(desk.document, this.html(file, app, density ?? (low ? 28 : 36), behind));
    desk.element.insertBefore(element, desk.bar.element);
    const frame = new Frame(element, place ?? this.freePlace(app.size(low)), desk.moves);
    const window = { id, app, frame, z: this.highest() + 1, away: false, put: 0, hidden: false, before: null, work: null };
    this.list.push(window);
    window.work = app.mount(desk.host(window));
    this.order();
    if (!instantly) {
      desk.dock.bounce(app.id, 1);
      desk.motion.begin('open');
      frame.arrive(() => desk.motion.end('open'));
      window.work.focus?.();
    }
    return window;
  }

  html(file, app, density, behind) {
    const people = this.desk.here.inWindow(file);
    const share = app.shares && html`<button class="bt" data-window-act="share">Share</button>`;
    const style = asStyle(density) + (behind ? `;--bm:${behind}px` : '');
    return html`<section class="win ${app.id}${behind && ' back'}" data-file="${file.id}" role="dialog" aria-label="${file.title}" style="${style}">
      <i class="dn"></i><i class="up"></i>
      <div class="clip"><header class="tb" data-drag>${LIGHTS}<span class="title">${file.title}</span><span class="sub"></span><span class="slot"></span><span class="grow"></span>${discs(people)}${share}</header><div class="app"></div></div>
      ${EDGES}</section>`;
  }

  /** Whoever comes to a window comes up in its title bar. */
  showPeople() {
    const { content, here, moves } = this.desk;
    for (const { id, frame } of this.list) {
      const file = content.one('file', id);
      if (file) followPeople(frame.part('.pp'), here.inWindow(file), moves);
    }
  }

  /** In the middle, a step aside for each that is there already. @param {[number, number]} size */
  freePlace([w, h]) {
    const { size } = this.desk;
    const n = this.list.length;
    const wide = Math.min(w, size.w - 48);
    const high = Math.min(h, size.h - TOP - DOCK - 32);
    return { x: Math.round((size.w - wide) / 2) + n * 24, y: TOP + Math.round((size.h - TOP - DOCK - high) / 2) + n * 12, w: wide, h: high };
  }

  highest() {
    return Math.max(0, ...this.list.map((window) => window.z));
  }

  /** Who is in front, and how the others lie behind. */
  order() {
    const front = this.front();
    for (const window of this.list) {
      window.frame.element.style.zIndex = String(window.z);
      window.frame.setFront(window === front);
      if (front !== this.was && window !== front && window.frame.element.contains(this.desk.document.activeElement)) this.letGo(window);
    }
    this.was = front;
    this.desk.changedFront(front);
  }

  /** @param {Open} window */
  raise(window) {
    if (window.away || window.hidden || this.front() === window) return;
    window.z = this.highest() + 1;
    this.order();
  }

  /** An app comes forward with all its windows, in the order they had. If all are in the Dock, the last one put there comes back. @param {any} app */
  forward(app) {
    const mine = this.list.filter((window) => window.app === app);
    if (this.front()?.app === app && !mine.some(({ hidden }) => hidden)) return;
    this.uncover((window) => window.app === app);
    const lying = mine.filter((window) => !window.away).sort((a, b) => a.z - b.z);
    for (const window of lying) window.z = this.highest() + 1;
    if (lying.length) this.order();
    else {
      this.desk.dock.bounce(app.id, 0.6);
      this.bringBack(mine.sort((a, b) => b.put - a.put)[0]);
    }
    this.front().work.focus?.();
  }

  /** @param {string} id */
  minimise(id) {
    const window = this.get(id);
    const { dock, motion } = this.desk;
    const hadKeys = this.letGo(window);
    window.away = true;
    window.put = ++this.puts;
    this.order();
    if (hadKeys) this.front()?.work.focus?.();
    motion.begin('minimise');
    window.frame.intoDock(dock.spot(window.app.id), {
      near: () => dock.bounce(window.app.id, 0.5),
      done: () => {
        if (!window.away) return;
        Object.assign(window.frame.element.style, { display: 'none', opacity: '' });
        motion.end('minimise');
      },
    });
  }

  bringBack(window) {
    const { element } = window.frame;
    const wasHidden = element.style.display === 'none';
    if (wasHidden) window.work.reopen?.();
    window.away = false;
    window.z = this.highest() + 1;
    element.style.display = '';
    this.order();
    this.outOfDock(window, wasHidden);
  }

  outOfDock(window, fresh) {
    const { dock, motion } = this.desk;
    motion.begin('restore');
    window.frame.outOfDock(dock.spot(window.app.id), fresh, () => motion.end('restore'));
  }

  /** @param {string} id */
  close(id) {
    const window = this.get(id);
    if (!window) return;
    const hadKeys = this.letGo(window);
    this.list = this.list.filter((other) => other !== window);
    this.order();
    if (hadKeys) this.front()?.work.focus?.();
    window.frame.leave(() => {
      window.work.unmount?.();
      window.frame.element.remove();
    });
  }

  /** What is half written in it is saved, and the keys don't go on in something that isn't in front. @param {Open} window @returns {boolean} whether they were there */
  letGo({ frame, work }) {
    work.save?.();
    const { activeElement } = this.desk.document;
    const hadKeys = frame.element.contains(activeElement);
    if (hadKeys) /** @type {HTMLElement} */ (activeElement).blur();
    return hadKeys;
  }

  /** Gone from the desk at once, as on a Mac, and nothing is closed. @param {(window: Open) => boolean} which */
  hide(which) {
    for (const window of this.list.filter((one) => !one.away && !one.hidden && which(one))) {
      this.letGo(window);
      window.hidden = true;
      window.frame.element.style.display = 'none';
    }
    this.order();
  }

  /** @param {(window: Open) => boolean} which */
  unhide(which) {
    this.uncover(which);
    this.order();
  }

  /** @param {(window: Open) => boolean} which */
  uncover(which) {
    for (const window of this.list.filter((one) => one.hidden && which(one))) {
      window.work.reopen?.();
      window.hidden = false;
      window.frame.element.style.display = '';
    }
  }

  /** Everything that was hidden is there again, behind the one you are in. */
  showAll() {
    const front = this.front();
    if (front) front.z = this.highest() + 1;
    this.unhide(() => true);
  }

  /** @param {any} app */
  quit(app) {
    for (const { id } of this.list.filter((window) => window.app === app)) this.close(id);
  }

  /** Fills the desk, or goes back to the size it had. @param {string} id */
  fill(id) {
    const window = this.get(id);
    const { size, motion } = this.desk;
    const whole = { x: 12, y: TOP + 4, w: size.w - 24, h: size.h - 138 };
    const place = window.before ?? whole;
    window.before = window.before ? null : window.frame.place;
    motion.begin('fill');
    window.frame.becomes(place, () => motion.end('fill'));
  }

  /** A window behind comes to the front, unless it is only its lights you want, or it is moved with ⌘ where it lies. */
  touch(event) {
    this.isAside = false;
    const element = event.target.closest('.win');
    if (event.button || !element || element.classList.contains('gone')) return;
    const window = this.at(element);
    if (!window) return;
    const edge = event.target.closest('[data-edge]');
    const bar = !edge && event.target.closest('[data-drag]') && !event.target.closest('button');
    this.isAside = Boolean(event.target.closest('.ctl') || (bar && event.metaKey));
    if (!this.isAside) this.raise(window);
    if (!edge && !bar) return;
    event.preventDefault();
    this.desk.motion.pressed(edge ? 'edge' : 'title bar');
    const moved = () => (window.before = null);
    if (edge) resizeWindow(event, window.frame, window.app.least ?? { w: 420, h: 240 }, moved);
    else dragWindow(event, window.frame, this.desk.size, moved);
  }

  /** @param {string} act @param {Element} button */
  act(act, button) {
    const { id } = this.at(button);
    if (act === 'close') this.close(id);
    if (act === 'away') this.minimise(id);
    if (act === 'fill') this.fill(id);
    if (act === 'share') this.desk.palette.share(id);
  }

  /** The screen has another size: nothing may be out of reach, nor go back to where it would be. */
  fit() {
    const { size } = this.desk;
    const inReach = ({ x, y, w, h }) => ({ x: Math.max(80 - w, Math.min(x, size.w - 80)), y: Math.max(TOP, Math.min(y, size.h - 48)), w, h });
    for (const window of this.list) {
      window.frame.place = inReach(window.frame.place);
      window.frame.put();
      if (window.before) window.before = inReach(window.before);
    }
  }
}
