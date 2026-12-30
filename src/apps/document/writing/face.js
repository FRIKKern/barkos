import { all, carrying } from '../../../desk/dom.js';
import { draw, html } from '../../../html.js';
import { Cursors } from './cursors.js';
import { carry } from './merge.js';
import { change, pieces, put, textOf } from './letters.js';
import { FIXED, inOrder } from './places.js';

/**
 * The paper as it is seen: an element for each paragraph, in their order, around the block of markets and the decision.
 *
 * Nothing that comes from somebody else moves your caret, what you have chosen, or the line you are on: the page is scrolled
 * by exactly as much as it grew above you. Everything else makes room, in the same way as it does for a decision.
 *
 * @typedef {import('./paras.js').Para} Para
 */

const SAYS = { saved: 'Saved', saving: 'Saving', taken: 'The page is gone. What you write is kept', kept: 'Kept here until the net is back', locked: 'Kept here until you sign in again', loose: 'Only on this screen: this browser has no room to keep it' };
const TAGS = { h1: html`<h1></h1>`, h2: html`<h2></h2>`, p: html`<p></p>` };

const BOTH = [['both', 'Keep both'], ['mine', 'Keep mine'], ['theirs', 'Keep theirs']];
const BACK = [['both', 'Keep it'], ['mine', 'Take it away']];

export class Face {
  /**
   * @param {object} given
   * @param {any} given.host @param {HTMLElement} given.box what scrolls @param {HTMLElement} given.column
   * @param {import('./paper.js').Paper} given.paper @param {import('./hand.js').Hand} given.hand
   * @param {Map<string, { who: string, mine: string | null, isMine?: boolean }>} given.choices where somebody has to choose, by the paragraph the question stands under
   * @param {(name: any, text: string) => HTMLElement} given.sentence draws a sentence the content has written
   * @param {{ live?: HTMLElement, decide?: HTMLElement }} given.blocks the markets and the decision, on a page that has them. They belong here, whatever a browser has done to the page
   * @param {() => void} given.renew lets those sentences say what is true now
   * @param {(change: () => void, moved?: (spot: import('./caret.js').Spot) => import('./caret.js').Spot) => void} given.reshape one movement for everything a change moves
   */
  constructor({ host, box, column, paper, hand, choices, sentence, blocks, renew, reshape }) {
    Object.assign(this, { host, box, column, paper, hand, choices, sentence, blocks, renew, reshape });
    this.isTouched = false;
    this.why = '';
    /** The paragraph somebody was led to. @type {string | null} */
    this.cited = null;
    /** What the number in it says, if that is what they were led to. @type {(() => string) | null} */
    this.figure = null;
    const isShown = () => paper.view === this;
    this.cursors = host.here.areOthers ? new Cursors({ host, column, paper, hand, isShown }) : null;
    paper.view = this;
  }

  // ---------- drawing ----------

  /** Everything where it belongs. What stands there already is left alone. */
  show() {
    const { paper, column, hand } = this;
    if (paper.composing) return; // it is drawn when the letter is finished
    this.renew();
    const isGone = (id) => !id || !paper.paras.has(id) || paper.paras.get(id).gone;
    for (const [id, { mine }] of this.choices) if (isGone(id) || (mine && isGone(mine))) this.choices.delete(id);
    const standing = hand.standing();
    const shown = paper.shown();
    const blocks = [
      ...shown.map((para) => ({ id: para.id, place: para.place, elements: [this.elementFor(para, standing.get(para.id)), ...this.choiceUnder(para)] })),
      { id: 'live', place: FIXED.live, elements: [this.blocks.live] },
      { id: 'decide', place: FIXED.decide, elements: [this.blocks.decide] },
    ].sort(inOrder);
    const elements = blocks.flatMap((block) => block.elements).filter(Boolean);
    if (this.cursors) elements.push(this.cursors.layer);
    const belongs = new Set(elements);
    for (const element of [...column.children]) if (!belongs.has(element)) element.remove();
    let next = column.firstElementChild;
    for (const element of elements) {
      if (element === next) next = next.nextElementSibling;
      else column.insertBefore(element, next);
    }
    hand.drawn = new Map(shown.map(({ id, text }) => [id, text]));
    this.follow();
    this.cursors?.follow();
  }

  /** @param {Para} para @param {HTMLElement | null} [old] @returns {HTMLElement} */
  elementFor(para, old = this.hand.elementOf(para.id)) {
    const element = old ?? this.make(para);
    if (!old || textOf(old) !== para.text || !old.firstChild) {
      if (this.paper.isTheContents(para)) element.replaceChildren(...this.sentence(para.from, para.text).childNodes);
      else put(element, para.text);
    }
    if (old) this.hand.drawn.set(para.id, para.text); // a new one isn't on the page yet
    if (element.classList.contains('theirs') !== this.choices.has(para.id)) element.classList.toggle('theirs');
    element.classList.toggle('cited', para.id === this.cited);
    if (para.id === this.cited) this.point(element);
    return element;
  }

  make(para) {
    const element = draw(this.host.document, TAGS[para.kind] ?? TAGS.p);
    element.dataset.para = para.id;
    if (para.id === 'lead') element.classList.add('lead');
    if (para.from) element.dataset.sentence = para.from;
    return element;
  }

  /** It is marked until whoever was led there presses or writes on the page. What others write doesn't take it away. @param {string | null} id @param {(() => string) | null} [figure] */
  cite(id, figure = null) {
    if (id === this.cited && figure === this.figure) return;
    [this.cited, this.figure] = [id, figure];
    for (const one of all(this.column, '[data-para] [aria-current]')) one.removeAttribute('aria-current');
    for (const element of all(this.column, '[data-para]')) element.classList.toggle('cited', element.dataset.para === id);
    const element = id && this.hand.elementOf(id);
    if (element) this.still(() => this.point(element));
  }

  /** What was cited can leave its sentence for another of the content's, and the mark goes with it. */
  follow() {
    const figure = this.figure?.();
    if (!figure || this.paper.paras.get(this.cited)?.text.includes(figure)) return;
    const now = this.paper.shown().find((para) => this.paper.isTheContents(para) && para.text.includes(figure));
    if (now) this.cite(now.id, this.figure);
  }

  /** The very words that were cited, among the others. @param {HTMLElement} element */
  point(element) {
    const figure = this.figure?.();
    if (!figure || element.querySelector('[aria-current]') || !textOf(element).includes(figure)) return;
    const holding = () => pieces(element).find(({ data }) => data.includes(figure));
    if (!holding()) put(element, textOf(element)); // an earlier mark has parted them
    const piece = holding();
    const at = piece.data.indexOf(figure);
    const around = [piece.data.slice(0, at), piece.data.slice(at + figure.length)].map((words) => (words ? [this.host.document.createTextNode(words)] : []));
    piece.replaceWith(...around[0], draw(this.host.document, html`<span aria-current="true">${figure}</span>`), ...around[1]);
  }

  // ---------- staying where you are ----------

  /** The line you write on, or the first one you can see if you have scrolled away from it to read. @returns {() => number | undefined} where it is, asked again and again */
  anchor() {
    const { hand, box, column } = this;
    const { top, bottom } = box.getBoundingClientRect();
    const own = () => hand.isWriting && hand.caret.line(hand.caret.ends()[1]);
    const line = own();
    if (line && line.bottom > top && line.top < bottom) return () => own()?.top;
    if (!box.scrollTop) return () => undefined;
    const first = [...column.children].find((element) => element.getBoundingClientRect().bottom > top);
    return () => (first?.isConnected ? first.getBoundingClientRect().top : undefined);
  }

  /** Whatever happens to the page, you stay where you are on it. @param {() => void} run @param {Parameters<import('./caret.js').Caret['keep']>[1]} [moved] */
  still(run, moved) {
    const where = this.anchor();
    const before = where();
    this.hand.caret.keep(run, moved);
    const after = where();
    if (before !== undefined && after !== undefined && Math.abs(after - before) > 0.5) this.box.scrollTop += after - before;
  }

  // ---------- what others do ----------

  /** @param {Para} para @param {import('./merge.js').Hunk[]} hunks */
  theirs(para, hunks) {
    if (this.paper.isTheContents(para) && !this.paper.composing) return this.redraw(); // given back, it may have something new to say
    const element = this.hand.elementOf(para.id);
    if (element) this.hand.drawn.set(para.id, para.text);
    const come = () => {
      change(element, hunks, para.text);
      if (para.id === this.cited) this.point(element);
    };
    if (element) this.reshape(come, (spot) => (spot.para === para ? { para, offset: carry(spot.offset, hunks) } : spot));
  }

  redraw() {
    this.reshape(() => this.show());
  }

  /** My words go on in the element I am writing in, and theirs come under it. @param {Para} mine @param {Para} theirs */
  parted(mine, theirs) {
    this.paper.away.parted(mine, theirs);
    const element = theirs.type === 'passage' && this.hand.elementOf(theirs.id);
    if (element) {
      element.dataset.para = mine.id;
      element.removeAttribute('data-sentence');
      this.hand.drawn.delete(theirs.id); // theirs has no element now, and that isn't because somebody has taken it away
      this.hand.drawn.set(mine.id, mine.text);
    }
    this.reshape(() => this.show(), (spot) => (spot.para === theirs ? { para: mine, offset: spot.offset } : spot));
  }

  /** @param {Para} para @param {boolean} [isMine] it is mine that came back, and theirs that went */
  cameBack(para, isMine = false) {
    this.paper.away.cameBack(para, isMine);
    if (isMine) this.redraw();
  }

  whoElse(para) {
    return this.host.whoElse({ type: para.type, id: para.type === 'page' ? this.paper.page : this.paper.idOf(para.id), field: para.field });
  }

  // ---------- choosing ----------

  /** @param {Para} para @returns {HTMLElement[]} */
  choiceUnder({ id }) {
    const choice = this.choices.get(id);
    if (!choice) return [];
    const old = carrying(this.column, 'choice', id);
    const { who, mine, isMine } = choice;
    if (old?.dataset.mine === String(mine)) return [old]; // it may have become another question
    const says = mine ? `${who} wrote this at the same time as you` : isMine ? `${who} took this away while you wrote in it` : `${who} wrote in this while you took it away`;
    const buttons = (mine ? BOTH : BACK).map(([keep, words]) => html`<button class="bt" data-keep="${keep}">${words}</button>`);
    return [draw(this.host.document, html`<div class="choice" contenteditable="false" data-choice="${id}" data-mine="${String(mine)}"><span>${says}</span>${buttons}</div>`)];
  }

  /** @param {HTMLElement} button */
  choose(button) {
    const { paper, choices } = this;
    const { choice: id } = /** @type {HTMLElement} */ (button.closest('[data-choice]')).dataset;
    const theirs = paper.paras.get(id);
    const mine = paper.paras.get(choices.get(id).mine);
    choices.delete(id);
    this.hand.does(() => {
      const left = paper.settle(/** @type {any} */ (button.dataset.keep), mine, theirs);
      return left ? { para: left, offset: left.text.length } : this.hand.caret.nearest(theirs);
    });
  }

  // ---------- how safe it is ----------

  read() {
    this.hand.gather();
  }

  /** Something has been written here. @param {{ id: string, isSame?: boolean } | null} why what of it couldn’t be taken back, and stays */
  explain(why) {
    this.cite(null);
    if (!why && !this.why) return;
    const para = why && this.paper.paras.get(why.id);
    this.why = para ? `${this.whoElse(para)} ${why.isSame ? 'wrote' : 'has changed'} this too, so it stays` : '';
    this.status();
  }

  /** Beside the title, in as few words as can be true. Nothing is said before something has been written. */
  status() {
    this.cursors?.follow();
    this.cursors?.tell();
    if (this.why) return this.host.saved(this.why);
    const { status, trouble } = this.paper;
    this.isTouched ||= status !== 'saved';
    if (this.isTouched) this.host.saved(status === 'refused' ? `Not saved. ${trouble}` : SAYS[status]);
  }
}
