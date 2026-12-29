import { draw, html, icon } from '../html.js';
import { keys } from '../keyboard.js';

/**
 * Every control answers the finger in the same way: down on touch, done on release inside, and nothing if it is let go
 * somewhere else. The keyboard has the same picture.
 *
 * A button that can't be used now carries aria-disabled, and shakes its head. `data-press` says how much a button gives:
 * `none`, `dock`, or nothing for the usual.
 */
export class Press {
  /** @param {HTMLElement} desk @param {import('./moves.js').Moves} moves */
  constructor(desk, moves) {
    this.desk = desk;
    this.moves = moves;
    this.motion = moves.motion;
    this.T = moves.T;
    /** @type {{ button: HTMLButtonElement, pointer: number, box: DOMRect, inside: boolean } | null} */
    this.under = null;
    /** What the last press came to, for the click that follows it. */
    this.verdict = null;
    /** @type {HTMLButtonElement | null} */
    this.keyed = null;
    // A tap may end with a click that says nothing about the finger. Hear the next key before a menu or an app does.
    this.byFinger = false;
    desk.ownerDocument.addEventListener('keydown', () => (this.byFinger = false), true);
    // also when it is lifted: another finger or the mouse may have come between, and the click is this one's. Before anybody
    // inside hears it: search goes as the finger comes down beside it, and must know what it was
    for (const name of ['pointerdown', 'pointerup']) desk.addEventListener(name, ({ pointerType }) => (this.byFinger = pointerType === 'touch'), true);
    desk.addEventListener('pointerdown', (event) => this.touch(event));
    desk.addEventListener('pointermove', (event) => this.drag(event));
    desk.addEventListener('pointerup', (event) => this.lift(event, true));
    desk.addEventListener('pointercancel', (event) => this.lift(event, false));
    desk.ownerDocument.addEventListener('keydown', (event) => this.key(event));
    desk.ownerDocument.addEventListener('keyup', () => this.keyUp());
  }

  touch(event) {
    this.verdict = null;
    const button = event.target.closest('button');
    if (event.button || !button || button.disabled) return;
    if (isRefusing(button)) {
      this.verdict = { button, done: false };
      return this.refuse(button);
    }
    this.under = { button, pointer: event.pointerId, box: button.getBoundingClientRect(), inside: true };
    // the menus are left free, so one stroke can open one and choose in it, or begin on one line and end on another
    if (!button.dataset.menu && !button.dataset.line) button.setPointerCapture?.(event.pointerId);
    this.down(button);
  }

  drag(event) {
    const { under } = this;
    if (!under || event.pointerId !== under.pointer) return;
    const inside = isIn(under.box, event);
    if (inside === under.inside) return;
    under.inside = inside;
    if (inside) this.down(under.button);
    else this.up(under.button);
  }

  lift(event, done) {
    const { under } = this;
    if (!under || event.pointerId !== under.pointer) return;
    this.up(under.button);
    // where the finger lets go is what counts, also when no move came before it
    this.verdict = { button: under.button, done: done && isIn(under.box, event) };
    this.under = null;
  }

  /** @param {HTMLElement} button */
  isOn(button) {
    return this.under?.button === button && this.under.inside;
  }

  /** The press has become something else, and the click that follows it is none. */
  callOff() {
    if (this.under) this.up(this.under.button);
    this.under = null;
    this.verdict = { button: null, done: false };
  }

  /** Whether a click is a real one. A click without a finger, from a keyboard or a screen reader, always is. */
  counts(event, button) {
    const { verdict } = this;
    this.verdict = null;
    return !event.detail || !verdict || (verdict.done && verdict.button === button);
  }

  key(event) {
    if (event.repeat || !keys(event).plain || (event.key !== 'Enter' && event.key !== ' ')) return;
    const button = event.target.closest?.('button');
    if (!button || button.disabled || !this.desk.contains(button)) return;
    if (isRefusing(button)) {
      event.preventDefault();
      return this.refuse(button);
    }
    this.keyed = button;
    this.down(button);
  }

  keyUp() {
    if (this.keyed) this.up(this.keyed);
    this.keyed = null;
  }

  /** @param {HTMLElement} button */
  down(button) {
    button.classList.add('press');
    const size = this.motion.calm ? 1 : this.size(button);
    if (size !== 1) this.moves.value(button, 's').to(size, { rest: this.T.rest.down });
    this.motion.pressed(nameOf(button));
  }

  /** @param {HTMLElement} button */
  up(button) {
    button.classList.remove('press');
    this.moves.held(button).s?.to(1, { rest: this.T.rest.freed });
  }

  size(button) {
    const { small, wide, dock } = this.T.press;
    if (button.dataset.press === 'none') return 1;
    if (button.dataset.press === 'dock') return dock;
    return button.offsetWidth > 120 ? wide : small;
  }

  /** The same picture for a key that presses it from afar. @param {HTMLElement} button */
  tap(button) {
    this.down(button);
    this.motion.after(this.T.rest.down, () => this.up(button));
  }

  /** @param {HTMLElement} button */
  refuse(button) {
    this.motion.pressed(nameOf(button));
    this.moves.value(button, 'x').to(0, { rest: this.T.rest.freed, speed: this.T.refuse });
  }

  /**
   * The button says what it did: the word is there at once, in full light, and then the tick is drawn. It stands until
   * what it did can be seen; whoever drew the button draws it anew then.
   * @param {HTMLElement | null | undefined} button @param {string} word
   */
  says(button, word) {
    if (!button?.isConnected) return;
    button.querySelector('.said')?.remove();
    const said = draw(button.ownerDocument, html`<span class="said"><span class="wipe"><span>${icon('check')}</span></span>${word}</span>`);
    button.classList.add('did');
    button.appendChild(said);
    const window = said.firstElementChild;
    const tick = window.firstElementChild;
    const show = (part) => {
      window.style.transform = part === 1 ? '' : `translateX(${((part - 1) * 16).toFixed(2)}px)`;
      tick.style.transform = part === 1 ? '' : `translateX(${((1 - part) * 16).toFixed(2)}px)`;
    };
    this.motion.value(0, show, 0.01).set(0).to(1, { rest: this.T.tick });
  }
}

const isRefusing = (button) => button.getAttribute('aria-disabled') === 'true';
const isIn = (box, { clientX: x, clientY: y }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
const nameOf = (button) => button.dataset.name || button.dataset.do || button.getAttribute('aria-label') || button.textContent;
