import { draw, html, icon } from '../html.js';
import { all } from './dom.js';

/**
 * What just happened, and the way back, in the gap between the windows and the Dock. Said only where the way back can't be
 * seen from where you are, and gone when you do something else.
 *
 * A question has that gap for itself, and stays until it is answered: somebody else changed the same thing, and you choose.
 * A window that reaches down into the gap goes in under it, and then the lowest row there can be covered. What stood in the gap
 * gives way to the question, and what is said meanwhile stands above it. Neither moves once it is there. Several questions come
 * one at a time, and the first says how many are left.
 *
 * @typedef {{ text: string, run?: () => void, undo?: boolean }} Button
 * @typedef {{ key: string, ask: () => { says: string, choices: Button[] }, answered: () => void }} Question
 */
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
    this.element.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button && !button.closest('.leaving') && this.desk.press.counts(event, button)) this.acts.get(button)?.();
    });
  }

  /** @param {string} look @param {string} text @param {Button[]} buttons @param {string} [aside] */
  draw(look, text, buttons, aside) {
    const key = html`<span class="k">${icon('command', 12)}Z</span>`;
    const inside = buttons.map((button) => html`<button class="bt" data-name="note">${button.text}${button.undo && key}</button>`);
    const note = draw(this.desk.document, html`<div class="${look}"><span>${text}</span>${aside && html`<span class="dim">${aside}</span>`}${inside}</div>`);
    note.querySelectorAll('button').forEach((button, i) => this.acts.set(button, () => buttons[i].run?.()));
    return note;
  }

  /** Nothing else stands in its place, not even on its way out. @param {HTMLElement} note */
  fadeIn(note) {
    const isAbove = (one) => one.classList.contains('above');
    for (const old of all(this.element, '.note')) if (isAbove(old) === isAbove(note)) old.remove();
    this.element.append(note);
    this.desk.moves.fade(note, 0, 1, this.desk.moves.T.light.come);
    return note;
  }

  /** @param {HTMLElement | null} note */
  fadeOut(note) {
    note?.classList.add('leaving');
    if (note) this.desk.moves.fade(note, null, 0, this.desk.moves.T.light.shut, () => note.remove());
  }

  // ---------- what just happened ----------

  /** @param {string} text @param {Button} [button] */
  say(text, button) {
    this.note?.remove();
    this.note = this.fadeIn(this.draw(this.questions.length ? 'note above' : 'note', text, button ? [button] : []));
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
    if (this.questions[0]?.key === key) return this.answer();
    this.questions = this.questions.filter((one) => one.key !== key);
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
    if (!this.question) this.question = this.fadeIn(fresh);
    else if (this.question.textContent === fresh.textContent) this.takeOver(fresh);
    else {
      this.question.replaceWith(fresh);
      this.question = fresh;
    }
  }

  /** The words are the same, but what the buttons do is made for what can be seen now. @param {HTMLElement} fresh */
  takeOver(fresh) {
    const [old, now] = [this.question, fresh].map((note) => [...note.querySelectorAll('button')]);
    old.forEach((button, i) => this.acts.set(button, this.acts.get(now[i])));
  }
}
