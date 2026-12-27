import { draw, html } from '../html.js';

/**
 * Says so when the desk is on its own: one word in the menu bar, for as long as it is so. What is done meanwhile is kept
 * and sent when the line is back, so nothing is stopped and there is nothing to do about it. Only a sign-in that has ended
 * needs a hand.
 */

/** ms. A line that breaks and is back within this is nobody's business. */
const SOON = 700;

export class Connection {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    /** What the menu bar says now. @type {import('../store/contract.js').State} */
    this.state = 'live';
    this.waiting = 0;
    /** @type {HTMLElement | null} */
    this.element = null;
    desk.store.watch({ type: 'change' }, ({ value, state }) => this.see(value ?? [], state));
  }

  /** @param {any[]} changes @param {import('../store/contract.js').State} state */
  see(changes, state) {
    const { window, notes, leave } = this.desk;
    this.waiting = changes.filter((change) => change.at === null).length;
    if (state !== this.state) {
      this.state = state;
      window.clearTimeout(this.timer);
      if (state === 'offline') this.timer = window.setTimeout(() => this.show(), SOON);
      else this.show();
      if (state === 'stuck') notes.say('Your sign-in has ended. What you have done is kept.', { text: 'Sign in again', run: () => leave?.() });
    } else if (this.element) this.show();
  }

  html() {
    if (this.state === 'stuck') return html`<button class="net" data-do="sign-in">Signed out<span class="dim">Sign in again</span></button>`;
    if (this.state !== 'offline') return null;
    const kept = this.waiting ? `${this.waiting} ${this.waiting > 1 ? 'changes wait' : 'change waits'}` : 'what you do is kept';
    return html`<span class="net" role="status">Offline<span class="dim">${kept}</span></span>`;
  }

  /** It stands farthest to the left of what is at the right, so nothing else in the bar has to move for it. */
  show() {
    const { bar, document, moves } = this.desk;
    const old = this.element;
    const word = this.html();
    this.element = word && draw(document, word);
    if (!this.element) return old && moves.fade(old, null, 0, moves.T.light.shut, () => old.remove());
    if (old) return old.replaceWith(this.element);
    bar.part('.grow').after(this.element);
    moves.fade(this.element, 0, 1, moves.T.light.come);
  }
}
