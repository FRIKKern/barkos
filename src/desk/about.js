import { draw, html, icon } from '../html.js';
import { focus } from './dom.js';
import { dogHtml } from './menubar.js';

/** What this is, and who you are here. It says nothing that isn't so. */
export class About {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    /** @type {HTMLElement | null} */
    this.element = null;
    /** @type {any} where the keys were */
    this.before = null;
    desk.element.addEventListener('pointerdown', (event) => !event.target.closest('.about') && this.hide());
  }

  html() {
    const { here, store, workspace } = this.desk;
    const who = here.areOthers ? html`You are signed in as ${store.me.name}.` : 'Nobody is signed in. What you do stays in this browser, and the people and the numbers are invented.';
    return html`<section class="about" role="dialog" aria-label="About BarkOS">
      <button class="ib" data-do="close-about" title="Close" aria-label="Close">${icon('close', 14)}</button>
      ${dogHtml()}<h2>BarkOS</h2><p>A desk where people work on the same things at the same time.</p><p class="dim">${workspace.title}. ${who}</p></section>`;
  }

  show() {
    if (this.element) return;
    const { document, element, moves } = this.desk;
    this.before = document.activeElement;
    this.element = draw(document, this.html());
    element.appendChild(this.element);
    moves.fade(this.element, 0, 1, moves.T.light.gone);
    focus(/** @type {HTMLElement} */ (this.element.querySelector('button')));
  }

  hide() {
    const { element, before } = this;
    if (!element) return;
    const { moves } = this.desk;
    this.element = this.before = null;
    if (before?.isConnected) focus(before);
    element.classList.add('leaving');
    moves.fade(element, null, 0, moves.T.light.shut, () => element.remove());
  }

  /** @param {KeyboardEvent} event @returns {boolean} whether the key was for this */
  key(event) {
    if (!this.element || event.key !== 'Escape') return false;
    event.preventDefault();
    this.hide();
    return true;
  }
}
