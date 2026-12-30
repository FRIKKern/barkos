import { say } from '../desk/dom.js';
import { isDoing } from '../desk/done.js';
import { isWriting } from '../desk/editing.js';
import { draw, html } from '../html.js';
import { keys } from '../keyboard.js';
import { capital } from '../launch/words.js';
import { breakOf, pastOf } from './past.js';
import { WindowsThen } from './windows.js';

/**
 * Take the clock and draw it to the left: every open window shows what it held then, together. Let go, and it is now. There
 * is a stop for each thing somebody did, so empty hours take no room, and the first comes when the hand has moved. With the
 * keys on the clock ← and → go one stop, Home to the beginning, Esc and End to now.
 *
 * All of it is heard before anybody else hears it: a press on the clock is no press in the work, where it would save a number
 * that is half written, and no key does anything to a desk that is out of sight.
 */
const STEP = 24; // px from one stop to the next, when they have room
const EDGE = 16; // px left of the first one
const WAYS = { ArrowLeft: 1, ArrowRight: -1, Home: Infinity, End: -Infinity };
const HEARS = { pointerdown: 'press', pointermove: 'drag', pointerup: 'letGo', pointercancel: 'letGo', lostpointercapture: 'letGo', keydown: 'key' };
const SLIDER = { tabindex: '0', role: 'slider', 'aria-label': 'Look back', 'aria-valuemin': '0', 'aria-valuemax': '0', 'aria-valuenow': '0', 'aria-valuetext': 'Now' };
const swallow = (event) => (event.preventDefault(), event.stopPropagation());

export class Then {
  /** Only where the store can say how it `began`: before the first change, or as the day did when it is asked to `begin`. @param {import('../desk/desk.js').Desk} desk @param {string[]} types */
  constructor(desk, types) {
    Object.assign(this, { desk, types, isLooking: false, grip: null });
    this.clock = desk.bar.part('.clock');
    this.chip = draw(desk.document, html`<div class="when"></div>`);
    this.line = draw(desk.document, html`<div class="marks"><i></i></div>`);
    const { style } = /** @type {HTMLElement} */ (this.line.firstElementChild);
    /** px back from now. The windows go by the hand, and only the mark goes home by itself. */
    this.pull = desk.motion.value(0, (px) => (style.transform = `translateX(${-px.toFixed(1)}px)`), 0.5);
    desk.time.eachDay(() => this.offer(true)); // a day that couldn't be proved is over
    this.offer(true);
    for (const [type, name] of Object.entries(HEARS)) desk.window.addEventListener(type, (event) => this[name](event), true);
    for (const type of ['blur', 'resize']) desk.window.addEventListener(type, () => this.home());
    this.clock.addEventListener('focusout', () => this.home());
    for (const type of ['pointerenter', 'focusin']) this.clock.addEventListener(type, () => this.ask());
  }

  /** Something to take hold of, or just a clock. @param {boolean} isHandle */
  offer(isHandle) {
    for (const [name, value] of Object.entries(SLIDER)) isHandle ? this.clock.setAttribute(name, value) : this.clock.removeAttribute(name);
  }

  /** How the day began, or how it stood after another tool. The hand may have stood here since yesterday, so it is asked as the hand comes, and as it takes hold. */
  ask() {
    const { store, time } = this.desk;
    store.begin?.(time.morning(), time.now(), ({ began, since }) => breakOf(began, store.said, { since, mend: store.mend }));
  }

  /** The past is worked out here, once, so nothing others do moves the line under the hand. @param {number} x where now is @returns {boolean} */
  take(x) {
    if (!this.pull.live && !this.isLooking) {
      this.ask();
      const { began, said, since, mend } = /** @type {any} */ (this.desk.store);
      if (!began) return false; // there is no answer yet
      this.past = pastOf(began, said, { since, mend });
      this.offer(Boolean(this.past));
      if (!this.past) return false; // it can't be proved, and the clock is just a clock
      this.late = since && Date.parse(since) > this.desk.time.morning().getTime() ? this.desk.time.said(since) : ''; // when it begins, if not as the day did
      this.stops = this.past.changes.length ? this.past.stops : [];
      this.step = Math.min(STEP, (x - EDGE) / Math.max(1, this.stops.length));
      this.long = this.step * this.stops.length;
      this.x = x;
      this.line.style.cssText = `left:${x - this.long}px;width:${this.long}px;--step:${this.step}px`;
    }
    this.pull.stop();
    this.desk.element.append(this.line, this.chip);
    return (this.isLooking = true);
  }

  press(event) {
    const { menus, palette, size } = this.desk;
    const isOurs = this.clock.contains(event.target);
    const isBeside = this.isLooking && (this.grip || !isOurs);
    if (isBeside) return this.home(), (menus.wasBeside = true), swallow(event); // as beside an open menu, it only brings you home
    if (!isOurs || event.button || menus.open || palette.isOpen || size.phone || !this.take(event.clientX)) return;
    event.stopPropagation();
    this.clock.setPointerCapture(event.pointerId);
    this.grip = { pointer: event.pointerId, x: event.clientX + this.pull.now };
    this.look();
  }

  drag({ pointerId, clientX, buttons }) {
    if (this.grip?.pointer !== pointerId) return;
    if (!(buttons & 1)) return this.home(); // let go while another button was down, and nobody says so but this
    if (!this.grip.isMoved) this.desk.motion.clock.drawn(() => this.grip && ((this.grip.isMoved = false), this.look())); // once for each picture, where the hand is by then
    this.grip.isMoved = true;
    this.pull.set(Math.max(0, Math.min(this.long, this.grip.x - clientX)));
  }

  letGo({ pointerId }) {
    if (this.grip?.pointer === pointerId) this.home();
  }

  key(event) {
    const { plain, command, composing } = keys(event);
    const way = event.target === this.clock && !this.grip && !this.desk.menus.open && plain && WAYS[event.key];
    if (way) {
      swallow(event);
      if (!this.isLooking && (way < 0 || !this.take(this.clock.getBoundingClientRect().right))) return;
      this.pull.set(Math.max(0, Math.min(this.long, this.pull.now + way * this.step)));
      return way > 0 || this.pull.now ? this.look() : this.home();
    }
    if (!this.isLooking || /^(Shift|Control|Alt|AltGraph|Meta|CapsLock)$/.test(event.key)) return;
    this.home();
    const isLetter = composing || event.key === 'Dead' || (event.key?.length === 1 && !command);
    if (!isLetter || !isWriting(event.target)) swallow(event); // nothing is undone that nobody could see, and a letter is written where you were
  }

  /** The whole desk, as many stops back as the hand has drawn it. */
  look(back = this.long && Math.round(this.pull.now / this.step)) {
    const { chip, clock, desk, past, stops } = this;
    const point = back ? stops.at(-back) : -1;
    const change = past.changes[Math.max(point, 1) - 1];
    const time = back ? Object.assign(Object.create(desk.time), { now: () => new desk.window.Date(change.at) }) : desk.time;
    if (back) (this.windows ??= new WindowsThen(desk, this.types, past)).show(point, time);
    desk.element.classList.toggle('past', back > 0);
    Object.assign(desk.bar, { time }).showTime();
    say(chip, this.words(point, change));
    const half = chip.offsetWidth / 2;
    chip.style.transform = `translateX(${Math.round(Math.max(8, Math.min(desk.size.w - 8 - 2 * half, this.x - this.pull.now - half)))}px)`;
    for (const [name, value] of [['max', stops.length], ['now', stops.length - back], ['text', chip.textContent]]) clock.setAttribute(`aria-value${name}`, String(value));
  }

  /** What is done meanwhile, or is still on its way to be saved, is in now, and nowhere on the line. */
  words(point, change) {
    const { desk, past: { changes, before } } = this;
    const isToday = Boolean(desk.store.since);
    const since = desk.content.all('change').length - before.length - changes.length;
    if (point < 0) return since ? `Now · ${since} since` : changes.length ? 'Now' : `Nothing has been done ${this.late ? `since ${this.late}` : isToday ? 'today' : 'yet'}`;
    const what = isDoing([...before, ...changes], change) ? change.label : `Take back “${change.label}”`;
    return point ? [capital(desk.whoDid(change)), what, desk.time.said(change.at)].join(' · ') : this.late ? `As it was at ${this.late}` : isToday ? 'As the day began' : 'Before the first change';
  }

  /** Now, in the same picture. */
  home() {
    if (!this.isLooking) return;
    this.look(0);
    for (const one of [this.windows?.element, this.chip]) one?.remove();
    Object.assign(this, { isLooking: false, grip: null, windows: undefined });
    this.pull.to(0, { rest: this.desk.motion.T.rest.short, done: () => this.line.remove() });
  }
}
