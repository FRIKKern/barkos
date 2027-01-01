import { draw, html } from '../html.js';
import { keys, prefix } from '../keyboard.js';
import { all, focus } from './dom.js';

/**
 * What just happened, and the way back. Said only where the way back can't be seen from where you are, and gone when you do
 * something else. A question stays until it is answered: somebody else changed the same thing, and you choose. Several come
 * one at a time, and the first says how many are left.
 *
 * One rule says where: on free ground, never on a window and never on each other. Over the Dock, or else to the right of it,
 * or to the left. Where your windows have all of that it waits in the menu bar, where no window comes, and all of it is there
 * when you press it. It stays where it came, unless you put a window on it.
 *
 * @typedef {{ text: string, run?: () => void, undo?: boolean }} Button
 * @typedef {{ key: string, ask: () => { says: string, choices: Button[] }, answered: () => void }} Question
 */
const PLACES = ['over', 'right', 'left']; // the Dock, as the style sheet knows them
const BAR = 'bar';

export class Notes {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    this.element = draw(desk.document, html`<div class="notes" role="status"></div>`);
    /** @type {HTMLElement | null} */
    this.note = null;
    /** @type {Question[]} the first of them is the one on the screen */
    this.questions = [];
    /** @type {HTMLElement | null} */
    this.question = null;
    /** @type {WeakMap<Element, () => void>} what each button does */
    this.acts = new WeakMap();
    /** @type {WeakMap<Element, HTMLElement>} what stands in the menu bar for a note that waits there */
    this.signs = new WeakMap();
    this.element.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.closest('.leaving') || !this.desk.press.counts(event, button)) return;
      const hadKeys = button === desk.document.activeElement;
      this.acts.get(button)?.();
      if (hadKeys) desk.windows.giveKeys();
    });
    desk.element.addEventListener('pointerdown', (event) => !event.target.closest('.notes, .told') && this.fold());
    desk.document.addEventListener('keydown', (event) => !this.desk.palette.isOpen && event.key === 'Escape' && keys(event).plain && this.fold() && event.stopPropagation(), true); // or a number half written would go, too
  }

  /** @param {string} look @param {string} text @param {Button[]} buttons @param {string} [aside] */
  draw(look, text, buttons, aside) {
    const key = html`<span class="k">${prefix(this.desk.document, false, 12)}Z</span>`;
    const inside = buttons.map((button) => html`<button class="bt" data-name="note">${button.text}${button.undo && key}</button>`);
    const note = draw(this.desk.document, html`<div class="${look}"><span>${text}</span>${aside && html`<span class="dim">${aside}</span>`}${inside}</div>`);
    note.querySelectorAll('button').forEach((button, i) => this.acts.set(button, () => buttons[i].run?.()));
    return note;
  }

  /** @param {HTMLElement} note */
  fadeIn(note) {
    this.desk.moves.fade(this.signs.get(note) ?? note, 0, 1, this.desk.moves.T.light.come);
  }

  /** @param {HTMLElement | null} note */
  fadeOut(note) {
    this.signs.get(note)?.remove();
    note?.classList.add('leaving');
    if (note) this.desk.moves.fade(note, null, 0, this.desk.moves.T.light.shut, () => note.remove());
  }

  /** At once, for another takes over. @param {HTMLElement | null} note */
  drop(note) {
    this.signs.get(note)?.remove();
    note?.remove();
  }

  // ---------- where it stands ----------

  /** Whether all of it has room there. It is measured as it would stand, so no width of a screen is written anywhere. @param {HTMLElement} note @param {string} at */
  isFree(note, at) {
    const { size, windows } = this.desk;
    note.dataset.at = at;
    const { left, top, right, bottom } = note.getBoundingClientRect();
    const others = [this.question, this.note].filter((one) => one && one !== note && one.dataset.at !== BAR).map((one) => one.getBoundingClientRect());
    const isApart = (one) => one.right <= left || one.left >= right || one.bottom <= top || one.top >= bottom;
    return left >= 0 && right <= size.w && bottom <= size.h && [...windows.ground(), ...others].every(isApart);
  }

  /** @param {HTMLElement} note @param {string} [first] where it would rather stand */
  place(note, first = 'over') {
    if (!note.isConnected) this.element.append(note);
    const at = [first, ...PLACES].find((one) => one !== BAR && this.isFree(note, one));
    if (!at && !this.intoBar(note)) note.dataset.at = 'over'; // so narrow a screen has no room in its menu bar either
    for (const old of all(this.element, '.note.leaving')) if (old.dataset.at === note.dataset.at) old.remove(); // nothing else in its place, not even on its way out
  }

  /** Its first words stand there. @param {HTMLElement} note @returns {boolean} whether there was room */
  intoBar(note) {
    const { bar, document, size } = this.desk;
    const sign = draw(document, html`<button class="net told" data-do="read" aria-expanded="false"><span>${note.firstElementChild.textContent}</span></button>`);
    bar.part('.grow').after(sign);
    const hasRoom = bar.element.scrollWidth <= size.w;
    if (hasRoom) this.signs.set(note, sign);
    else sign.remove();
    note.dataset.at = BAR;
    return hasRoom;
  }

  /** You have laid a window in another way, or the screen has another size. What has got a window on it finds another place. */
  giveWay() {
    for (const note of [this.question, this.note]) {
      const at = note?.dataset.at;
      if (!at || at === BAR || this.isFree(note, at)) continue;
      this.place(note);
      if (note.dataset.at !== at) this.fadeIn(note);
    }
  }

  // ---------- what waits in the menu bar ----------

  /** All of it comes down, or goes up again. @param {Element} sign @param {boolean} byKeys */
  read(sign, byKeys) {
    const note = [this.question, this.note].find((one) => this.signs.get(one) === sign);
    const wasOpen = note.classList.contains('open');
    this.fold();
    if (!wasOpen) this.unfold(note);
    if (!wasOpen && byKeys) focus(note.querySelector('button'));
  }

  /** @param {HTMLElement} note */
  unfold(note) {
    note.classList.add('open');
    this.signs.get(note)?.setAttribute('aria-expanded', 'true');
  }

  /** @returns {boolean} whether one was open */
  fold() {
    const note = [this.question, this.note].find((one) => one?.classList.contains('open'));
    const sign = this.signs.get(note);
    if (note?.contains(this.desk.document.activeElement)) focus(sign);
    note?.classList.remove('open');
    sign?.setAttribute('aria-expanded', 'false');
    return Boolean(note);
  }

  // ---------- what just happened ----------

  /** @param {string} text @param {Button} [button] */
  say(text, button) {
    this.drop(this.note);
    this.note = this.draw('note', text, button ? [button] : []);
    this.place(this.note);
    this.fadeIn(this.note);
  }

  clear() {
    this.fadeOut(this.note);
    this.note = null;
  }

  // ---------- questions ----------

  /**
   * @param {string} key a question with the same key takes the place of the old one
   * @param {Question['ask']} ask gives the words as they are now
   * @param {() => void} [answered]
   */
  ask(key, ask, answered = () => {}) {
    const question = { key, ask, answered };
    const at = this.questions.findIndex((one) => one.key === key);
    if (at < 0) this.questions.push(question);
    else {
      this.questions[at].answered();
      this.questions[at] = question;
    }
    this.show();
  }

  /** @param {string} key it needs no answer any more */
  unask(key) {
    const at = this.questions.findIndex((one) => one.key === key);
    if (at === 0) return this.answer();
    if (at < 0) return;
    const [question] = this.questions.splice(at, 1);
    question.answered();
    this.show(); // one less waits behind the first
  }

  /** @param {string} key what it is about has changed */
  redraw(key) {
    if (this.questions[0]?.key === key) this.show();
  }

  answer(run) {
    const [question] = this.questions.splice(0, 1);
    this.fadeOut(this.question);
    this.question = null;
    question.answered();
    run?.();
    this.show();
  }

  /** The first question, with the words it has now. */
  show() {
    const [question] = this.questions;
    if (!question) return;
    const { says, choices } = question.ask();
    const more = this.questions.length - 1;
    const fresh = this.draw('note asks', says, choices.map(({ text, run }) => ({ text, run: () => this.answer(run) })), more ? `${more} more` : '');
    const old = this.question;
    if (old?.textContent === fresh.textContent) return this.takeOver(fresh);
    this.drop(old);
    this.question = fresh;
    this.place(fresh, old?.dataset.at); // other words stay where the old ones were, if they have room there
    if (!old) this.fadeIn(fresh);
    else if (old.classList.contains('open') && fresh.dataset.at === BAR) this.unfold(fresh);
  }

  /** The words are the same, but what the buttons do is made for what can be seen now. @param {HTMLElement} fresh */
  takeOver(fresh) {
    const [old, now] = [this.question, fresh].map((note) => [...note.querySelectorAll('button')]);
    old.forEach((button, i) => this.acts.set(button, this.acts.get(now[i])));
  }
}
