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
    const { window, notes } = this.desk;
    this.waiting = changes.filter((change) => change.at === null).length;
    if (state !== this.state) {
      this.state = state;
      window.clearTimeout(this.timer);
      if (state === 'offline') this.timer = window.setTimeout(() => this.show(), SOON);
      else this.show();
      if (state === 'stuck') notes.say(`Your sign-in has ended. ${this.desk.keeps() ? 'What you have done is kept.' : 'What isn’t saved is only on this screen, and goes when you sign in again.'}`, { text: 'Sign in again', run: () => this.desk.signInAgain() });
    } else if (this.element && state === 'offline') this.show(); // only there it says how many wait. A button that is drawn anew under a press never hears of it
  }

  html() {
    if (this.state === 'stuck') return html`<button class="net" data-do="sign-in">Signed out<span class="dim">Sign in again</span></button>`;
    if (this.state !== 'offline') return null;
    const { waiting } = this;
    const isMany = waiting > 1;
    const what = waiting ? `${waiting} ${isMany ? 'changes' : 'change'}` : 'what you do';
    const isKept = waiting ? (isMany ? 'wait' : 'waits') : 'is kept';
    const how = this.desk.keeps() ? isKept : `${isMany ? 'are' : 'is'} only on this screen`;
    return html`<span class="net" role="status">Offline<span class="dim">${what} ${how}</span></span>`;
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
