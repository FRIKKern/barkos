import { draw, html } from '../html.js';
import { asStyle, isLow } from './density.js';
import { onBar, onPress, say } from './dom.js';
import { dragWindow, resizeWindow, TOP } from './drag.js';
import { Frame } from './frame.js';
import { giveBack, Landing, lay, partOf } from './halves.js';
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
 * @property {import('./frame.js').Place | null} before where it was before it was given the desk, or a part of it
 * @property {import('./halves.js').Part} [part] which part, as long as there is a `before`
 * @property {Landing} [landing] while it is in the hand
 * @property {import('./frame.js').Place} [turned] where it stood before the phone turned
 * @property {{ density?: import('./density.js').Density, behind?: number, widened?: Record<'from' | 'to', import('./frame.js').Place> }} laid how its lines were laid when it was opened, and what it was before it took more room
 * @property {any} work what the app gave back when it was mounted
 * @property {string} [row] where in the file you are
 * @property {boolean} [isTapped] a finger has brought it here, and that gave it no keys
 */

const DOCK = 76; // px at the bottom that the Dock wants for itself
const LOWEST = 276; // so low a window can be made by hand: a table still shows a whole market and what stands under it
/** What a press can give the keys to: something in an app, or a field. Everything else on the desk leaves them where they are. */
const TAKES = '.app button, .app [tabindex], input, textarea, [contenteditable]';
const EDGES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'].map((edge) => html`<span class="h ${edge}" data-edge="${edge}"></span>`);

export class Windows {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    this.across = desk.size.w > desk.size.h;
    /** @type {Open[]} */
    this.list = [];
    this.puts = 0;
    /** @type {Open | undefined} */
    this.was = undefined;
    /** How a window that is closed stood: it is opened there again. @type {Map<string, any>} */
    this.stood = new Map();
    /** Who wants to know when a file gets a window of its own, and when that is closed. @type {Set<{ id: string, listen(isOwn: boolean): void }>} */
    this.asking = new Set();
    desk.pace.watch({ type: 'file' }, ({ moment }) => moment === 'land' && this.showPeople());
    desk.store.watch({ type: 'page' }, () => this.showTitles()); // somebody is writing it, so it doesn’t wait for the eye
    onPress(desk.element, (event) => this.touch(event));
    desk.element.addEventListener('mousedown', (event) => {
      const scrolls = !desk.press.byFinger && onBar(event); // this event doesn’t say that it comes from a finger
      if (scrolls || !event.target.closest(TAKES)) event.preventDefault(); // or the browser would take the caret away
    });
    desk.element.addEventListener('dblclick', (event) => {
      if (event.target.closest('[data-drag]') && !event.target.closest('button')) this.fill(this.at(event.target).id);
    });
  }

  /** @param {string} id */
  get(id) {
    return this.list.find((window) => window.id === id);
  }

  /** A file stands in one place at a time: told at once, and each time it is another. @param {string} id @param {(isOwn: boolean) => void} listen @returns {() => void} stops it */
  ownWindow(id, listen) {
    const one = { id, listen };
    this.asking.add(one);
    listen(Boolean(this.get(id)));
    return () => void this.asking.delete(one);
  }

  /** @param {string} id @param {boolean} isOwn */
  tell(id, isOwn) {
    for (const one of [...this.asking]) if (one.id === id) one.listen(isOwn);
  }

  /** The window something lies in. @param {Element} element */
  at(element) {
    return this.get(element.closest('.win:not(.gone)')?.dataset.file);
  }

  front() {
    return this.list.filter((window) => !window.away && !window.hidden).sort((a, b) => b.z - a.z)[0];
  }

  /** What the windows on the desk cover: where each of them belongs, also while it is on its way there. */
  ground() {
    const lying = this.list.filter(({ away, hidden }) => !away && !hidden);
    return lying.map(({ frame: { place: { x, y, w, h } } }) => ({ left: x, top: y, right: x + w, bottom: y + h }));
  }

  /** @param {string} id @param {{ place?: import('./frame.js').Place, behind?: number, density?: import('./density.js').Density, instantly?: boolean }} [how] */
  open(id, how = {}) {
    const window = this.get(id);
    if (!window) return this.make(id, how);
    this.unhide((other) => other.app === window.app);
    if (window.away) this.bringBack(window);
    else this.raise(window);
    this.focus(window);
    return window;
  }

  make(id, { instantly, ...how }) {
    const { desk } = this;
    const { place, before = null, part, ...laid } = { ...this.stood.get(id), ...how };
    const file = desk.content.one('file', id);
    const app = desk.appFor(file.kind);
    const isRunning = this.list.some((window) => window.app === app);
    this.uncover((window) => window.app === app); // if it was hidden, it is there again with all it had
    this.tell(id, true); // before it is mounted: whoever had it saves what is in the hand, and lets go of it
    const low = isLow(desk.size.h);
    const element = draw(desk.document, this.html(file, app, laid.density ?? (low ? 28 : 36), laid.behind));
    desk.element.insertBefore(element, desk.bar.element);
    const frame = new Frame(element, before ? partOf(this, app, part) : place ? this.inReach(place) : this.freePlace(app.size(low)), desk.moves);
    const window = { id, app, frame, z: this.highest() + 1, away: false, put: 0, hidden: false, before, part, laid, work: null };
    this.list.push(window);
    window.work = app.mount(desk.host(window));
    this.order();
    if (!instantly) {
      if (!isRunning) desk.dock.bounce(app.id);
      desk.motion.begin('open');
      frame.arrive(() => desk.motion.end('open'));
      this.focus(window);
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

  /** A window says what its file is called now. */
  showTitles() {
    for (const { id, frame } of this.list) {
      const file = this.desk.content.one('file', id);
      if (file && say(frame.part('.title'), file.title)) frame.element.setAttribute('aria-label', file.title);
    }
  }

  /** In the middle, a step aside for each that is there already. @param {[number, number]} size */
  freePlace([w, h]) {
    const { size } = this.desk;
    const n = this.list.length;
    const wide = Math.min(w, size.w - (size.w < 480 ? 16 : 48)); // on a phone it needs all there is
    const high = Math.min(h, size.h - TOP - DOCK - 32);
    const x = Math.round((size.w - wide) / 2);
    const y = TOP + Math.round((size.h - TOP - DOCK - high) / 2);
    return { x: Math.min(x + n * 24, size.w - wide - 8), y: Math.min(y + n * 12, size.h - DOCK - high), w: wide, h: high };
  }

  /** Nothing can be where no hand gets hold of it. @param {import('./frame.js').Place} place */
  inReach({ x, y, w, h }) {
    const { size } = this.desk;
    return { x: Math.max(80 - w, Math.min(x, size.w - 80)), y: Math.max(TOP, Math.min(y, size.h - 48)), w, h };
  }

  /** All there is between the menu bar and the Dock. */
  whole() {
    const { size } = this.desk;
    const x = size.phone && size.w < 375 ? 8 : 12;
    return { x, y: TOP + 4, w: size.w - 2 * x, h: size.h - 138 };
  }

  /** So small it can be made by hand. */
  leastOf({ least }) {
    return least ?? { w: Math.min(420, this.desk.size.w - 32), h: LOWEST };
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

  /** A finger brings the page back for reading. The keyboard on the screen waits for a touch on the words, and a letter from a real one is seen to in keys.js. @param {Open | undefined} window */
  focus(window) {
    if (window && !(this.desk.press.byFinger && window.work.write)) window.work.focus?.();
    else if (window) window.isTapped = true;
  }

  /** The window in front has the keys, unless somebody has taken them somewhere else: to ⌘K, or along the Dock. */
  giveKeys() {
    const { activeElement, body } = this.desk.document;
    if (activeElement === body || activeElement?.closest('.menu, .told, .note')) this.focus(this.front());
  }

  /** An app comes forward with all its windows, in the order they had. If all are in the Dock, the last one put there comes back. @param {any} app */
  forward(app) {
    const mine = this.list.filter((window) => window.app === app);
    if (this.front()?.app === app && !mine.some(({ hidden }) => hidden)) return;
    this.uncover((window) => window.app === app);
    const lying = mine.filter((window) => !window.away).sort((a, b) => a.z - b.z);
    for (const window of lying) window.z = this.highest() + 1;
    if (lying.length) this.order();
    else this.bringBack(mine.sort((a, b) => b.put - a.put)[0]);
    this.focus(this.front());
  }

  /** @param {string} id */
  minimise(id) {
    const window = this.get(id);
    const { dock, motion } = this.desk;
    this.letGo(window);
    window.away = true;
    window.put = ++this.puts;
    this.order();
    this.giveKeys();
    motion.begin('minimise');
    window.frame.intoDock(dock.spot(window.app.id), () => {
      if (!window.away) return;
      Object.assign(window.frame.element.style, { display: 'none', opacity: '' });
      motion.end('minimise');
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
    this.letGo(window);
    this.list = this.list.filter((other) => other !== window);
    this.stood.set(id, { place: window.frame.place, before: window.before, part: window.part, ...window.laid });
    this.tell(id, false);
    this.order();
    this.giveKeys();
    window.frame.leave(() => {
      window.work.unmount?.();
      window.frame.element.remove();
    });
  }

  /** What is half written in it is saved, and the keys don't go on in something that isn't in front. @param {Open} window */
  letGo({ frame, work, landing }) {
    landing?.end();
    work.save?.();
    const { activeElement } = this.desk.document;
    if (frame.element.contains(activeElement)) /** @type {HTMLElement} */ (activeElement).blur();
  }

  /** Gone from the desk at once, as on a Mac, and nothing is closed. @param {(window: Open) => boolean} which */
  hide(which) {
    for (const window of this.list.filter((one) => !one.away && !one.hidden && which(one))) {
      this.letGo(window);
      window.hidden = true;
      window.frame.element.style.display = 'none';
    }
    this.order();
    this.giveKeys();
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
    this.giveKeys();
  }

  /** @param {any} app */
  quit(app) {
    for (const { id } of this.list.filter((window) => window.app === app)) this.close(id);
  }

  /** Fills the desk, or goes back to the size it had. @param {string} id */
  fill(id) {
    const window = this.get(id);
    if (window.before) giveBack(this, window);
    else lay(this, window, 'whole');
  }

  /** A window behind comes to the front, unless it is only its lights or its scroll bar you want, or it is moved with ⌘ where it lies. */
  touch(event) {
    const element = event.target.closest('.win');
    if (event.button || this.desk.menus.stroke || !element || element.classList.contains('gone') || onBar(event)) return; // a stroke that begins in a window has opened a menu there
    const window = this.at(element);
    if (!window) return;
    const edge = event.target.closest('[data-edge]');
    const bar = !edge && event.target.closest('[data-drag]') && !event.target.closest('button');
    const isAside = event.target.closest('.ctl') || ((bar || edge) && event.metaKey);
    if (!isAside) {
      this.raise(window);
      this.giveKeys();
    }
    if (!edge && !bar) return;
    event.preventDefault();
    this.desk.motion.pressed(edge ? 'edge' : 'title bar');
    const resized = () => {
      Object.assign(window, { before: null, turned: undefined });
      window.frame.dropExtraRoom();
    };
    const laid = () => this.desk.notes.giveWay();
    if (edge) return resizeWindow(event, window.frame, this.leastOf(window.app), resized, laid);
    window.landing = new Landing(this, window);
    dragWindow(event, window.frame, this.desk.size, window.landing, laid);
  }

  /** @param {string} act @param {Element} button */
  act(act, button) {
    const { id } = this.at(button);
    if (act === 'close') this.close(id);
    if (act === 'away') this.minimise(id);
    if (act === 'fill') this.fill(id);
    if (act === 'share') this.desk.palette.share(id);
  }

  /** The screen has another size: what fills the desk or a part of it goes on doing so, and nothing else is out of reach. */
  fit() {
    this.stood.clear();
    const { w, h, phone } = this.desk.size;
    const turn = phone && this.across !== (w > h);
    this.across = w > h;
    for (const window of this.list) {
      const was = window.frame.place;
      // A temporary fit never borrows the place the green light remembers.
      if (turn && !window.before) {
        const place = window.frame.place;
        if (window.turned) {
          window.frame.place = window.turned;
          window.turned = undefined;
        } else if (place.x + place.w > w || place.y + place.h > h - DOCK) window.turned = place;
      }
      window.frame.place = window.before || window.turned ? partOf(this, window.app, window.before && window.part) : this.inReach(window.frame.place);
      window.frame.put();
      const { place } = window.frame;
      if (place.w !== was.w || (!phone && place.h !== was.h)) window.frame.dropExtraRoom(); // the keys of a phone only take some of its height
    }
  }
}
