import { draw, html } from '../html.js';
import { keys } from '../keyboard.js';
import { all, focus, say } from './dom.js';

/**
 * Sign Out. It signs you out in every tab of this browser, and nothing of yours is left in it. So if something isn't saved, here or in
 * another tab, you are asked first. Until you have answered, nothing is touched anywhere.
 *
 * What is on its way gets a moment to arrive, for then there is nothing to ask about. Something can still be saved while you read, and
 * then it says so: what has got through can't be called back, and nobody is told that it will be.
 */

const SOON = 1000; // ms that what is on its way has
const LOOKS = 100; // ms between each look

const LOST = { says: 'Some of your changes are not saved. Stay and save them, or sign out and delete them.', button: 'Sign out and delete' };
const SAVED = { says: 'Everything is saved now. Stay, or sign out.', button: 'Sign out' };

export class SignOut {
  /** @param {import('./desk.js').Desk} desk @param {{ leave(): void, unsaved?: () => { any: boolean, isMoving: boolean } }} ways */
  constructor(desk, { leave, unsaved = () => ({ any: false, isMoving: false }) }) {
    Object.assign(this, { desk, leave, unsaved });
    /** @type {HTMLElement | null} the question */
    this.element = null;
    /** @type {HTMLElement | null} all the room around it. A press there is Stay, and reaches nothing behind it */
    this.room = null;
    /** @type {any} where the keys were */
    this.before = null;
    /** What is being asked now. */
    this.asked = LOST;
    this.isLooking = false;
  }

  /** Somebody has chosen it in a menu. */
  begin() {
    if (this.element || this.isLooking) return;
    const { desk } = this;
    if (desk.store.state !== 'stuck') desk.notes.say('Signing out');
    desk.saveAll();
    this.isLooking = true;
    this.wait(desk.window.performance.now() + SOON);
  }

  /** @param {number} end */
  wait(end) {
    const { store, window } = this.desk;
    const { any, isMoving } = this.unsaved();
    const canArrive = isMoving && !['offline', 'stuck'].includes(store.state) && window.performance.now() < end;
    if (any && canArrive) return void window.setTimeout(() => this.wait(end), LOOKS);
    this.isLooking = false;
    if (any) this.ask();
    else this.leave();
  }

  ask() {
    const { document, element, moves, notes } = this.desk;
    notes.clear();
    this.asked = LOST;
    this.before = document.activeElement;
    this.room = draw(document, html`<div class="around"></div>`);
    // a finger that chose it in the menu is lifted here, and the click a browser makes of that is no answer
    let isPressed = false;
    this.room.addEventListener('pointerdown', () => (isPressed = true));
    this.room.addEventListener('click', () => isPressed && this.stay());
    this.element = draw(document, html`<section class="about leaves" role="alertdialog" aria-modal="true" aria-label="Sign Out" aria-describedby="leaves-says">
      <p id="leaves-says" aria-live="polite">${LOST.says}</p><div class="ways"><button class="bt" data-do="sign-out">${LOST.button}</button><button class="bt do" data-do="stay">Stay</button></div></section>`);
    element.append(this.room, this.element);
    moves.fade(this.element, 0, 1, moves.T.light.gone);
    focus(this.element.querySelector('[data-do="stay"]'));
    this.follow();
  }

  /** The words are true for as long as they stand there. */
  follow() {
    if (!this.element) return;
    this.tell();
    this.desk.window.setTimeout(() => this.follow(), LOOKS);
  }

  tell() {
    this.asked = this.unsaved().any ? LOST : SAVED;
    say(this.element.querySelector('p'), this.asked.says);
    say(this.element.querySelector('[data-do="sign-out"]'), this.asked.button);
  }

  /** Everything is as it was, in every tab. */
  stay() {
    const { element, before } = this;
    if (!element) return;
    this.hide();
    const { document, windows } = this.desk;
    this.holdStill();
    if (before?.isConnected && before !== document.body) focus(before);
    else windows.giveKeys();
  }

  /** The key she answered with may still be down. What it goes on saying is not for the field that has the keys now. */
  holdStill() {
    const { document } = this.desk;
    /** @param {KeyboardEvent} event */
    const still = (event) => {
      if (!event.repeat) return document.removeEventListener('keydown', still, true);
      event.preventDefault();
      event.stopPropagation();
    };
    document.addEventListener('keydown', still, true);
  }

  hide() {
    const { element, room } = this;
    const { moves } = this.desk;
    this.element = this.room = this.before = null;
    element.classList.add('leaving');
    moves.fade(element, null, 0, moves.T.light.shut, () => (element.remove(), room.remove()));
  }

  /** The button that was pressed. */
  go() {
    if (!this.element) return;
    if (this.asked === SAVED && this.unsaved().any) return this.tell(); // that isn't what they said yes to
    this.hide();
    this.desk.notes.say('Signing out');
    this.leave();
  }

  /** While it stands there, the keys are in it. @param {KeyboardEvent} event @returns {boolean} whether the key was for this */
  key(event) {
    if (!this.element) return false;
    const { document } = this.desk;
    const buttons = all(this.element, 'button');
    const at = buttons.indexOf(/** @type {any} */ (document.activeElement));
    const isAnswer = event.key === 'Escape' || (event.key === 'Enter' && at < 0);
    const isDesks = keys(event).command && ['k', 'o', 's', 'w', 'z'].includes(event.key.toLowerCase());
    if (isAnswer || isDesks || event.key === 'Tab') event.preventDefault();
    if (isAnswer) this.stay();
    if (event.key === 'Tab') focus(buttons[(at + 1) % buttons.length]);
    return true;
  }
}
