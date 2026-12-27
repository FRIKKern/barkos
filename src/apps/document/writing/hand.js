import { all, carrying, focus } from '../../../desk/dom.js';
import { Caret } from './caret.js';
import { textOf } from './letters.js';
import { apply, bring } from './merge.js';

/**
 * The hand on the page. The browser writes the letters itself, since it knows every keyboard, accent and language, and they
 * are read afterwards. Only what makes, joins or removes paragraphs is done here, before the browser can do it in its own way.
 *
 * A letter that is put together from several keys (´ and then e, or a word in Japanese) belongs to the browser until it is
 * finished. Until then nothing is changed in that paragraph, and what is chosen is not touched.
 *
 * @typedef {import('./caret.js').Spot} Spot
 * @typedef {import('./caret.js').Range} Range
 */

export class Hand {
  /**
   * @param {object} given
   * @param {Window} given.window
   * @param {HTMLElement} given.box what is written in
   * @param {HTMLElement} given.column where the paragraphs stand
   * @param {import('./paper.js').Paper} given.paper
   * @param {import('./history.js').History} given.history
   * @param {() => void} given.redraw paragraphs have come or gone by this hand
   */
  constructor({ window, box, column, paper, history, redraw }) {
    Object.assign(this, { window, box, column, paper, history, redraw });
    this.caret = new Caret(this);
    /** What was last put on the page, by paragraph. One that is missing there has been taken away by the browser. @type {Map<string, string>} */
    this.drawn = new Map();
    /** What has been read since all was last gathered, as it was before that. A whole letter of several keys can lie between. @type {Map<string, { text: string, gone: boolean }>} */
    this.begun = new Map();
    const on = (name, listen) => box.addEventListener(name, listen);
    on('beforeinput', (event) => this.before(event));
    on('input', (event) => this.after(event));
    on('compositionstart', () => this.begins());
    on('compositionend', () => this.composed());
    on('paste', (event) => this.bringIn(event, event.clipboardData));
    on('drop', (event) => this.drop(event));
    on('dragstart', (event) => this.blockOf(event.target) && event.preventDefault()); // moving words takes two steps, one of them the browser's own, and half done they stand twice. ⌘X and ⌘V are one each
    on('keydown', (event) => this.key(event));
    on('focusout', ({ target }) => target === box && !this.isWriting && this.caret.leave()); // another window of the Mac doesn't take the person away
    on('focusin', ({ target }) => target === box && this.caret.comeBack());
    on('focusout', () => paper.save(true));
  }

  /** Whether the person is writing here right now. */
  get isWriting() {
    return this.window.document.activeElement === this.box;
  }

  /** The keys come back to whoever has been writing here. Nobody else is put among the words: others have the same page. */
  goOn() {
    if (this.caret.left) focus(this.box);
  }

  /** @param {Node} node @returns {HTMLElement | null} the paragraph it lies in */
  blockOf(node) {
    if (!this.column.contains(node)) return null;
    const element = /** @type {Element | null} */ (node.nodeType === 1 ? node : node.parentElement);
    return /** @type {HTMLElement | null} */ (element?.closest('[data-para]') ?? null);
  }

  /** @param {string} id */
  elementOf(id) {
    return carrying(this.column, 'para', id);
  }

  // ---------- what is about to be written ----------

  /** @param {InputEvent} event */
  before(event) {
    const { inputType: what } = event;
    if (event.isComposing || what === 'insertCompositionText') return;
    if (what === 'historyUndo' || what === 'historyRedo') return this.turn(event, what === 'historyUndo');
    const [given] = event.getTargetRanges?.() ?? [];
    const range = (given && this.caret.rangeOf(given)) ?? this.caret.chosen();
    if (!range || what.startsWith('format')) return event.preventDefault(); // plain text has no looks of its own
    if (what === 'insertParagraph' || what === 'insertLineBreak') return this.replace(event, this.caret.chosen() ?? range, ['', '']);
    if (what.startsWith('delete') && this.isAtEdge(event, what)) return;
    if (range.start.para === range.end.para && this.isInOne(given)) return; // inside one paragraph the browser does it best
    const words = what.startsWith('insert') ? (event.data ?? event.dataTransfer?.getData('text/plain') ?? '') : '';
    this.replace(event, range, [words], what === 'insertText');
  }

  /** Whether the browser, too, means to stay inside one paragraph. @param {StaticRange | undefined} given */
  isInOne(given) {
    const { startContainer: from, endContainer: to } = given ?? this.window.getSelection().getRangeAt(0);
    const block = this.blockOf(from);
    return Boolean(block) && block === this.blockOf(to);
  }

  /** Backspace at the beginning of a paragraph joins it to the one before, and Delete at its end the one after. @param {InputEvent} event @param {string} what @returns {boolean} */
  isAtEdge(event, what) {
    const chosen = this.caret.chosen();
    if (!chosen || chosen.start.para !== chosen.end.para || chosen.start.offset !== chosen.end.offset) return false;
    const { para, offset } = chosen.start;
    const isBack = /Backward$/.test(what);
    if (isBack ? offset > 0 : !/Forward$/.test(what) || offset < para.text.length) return false;
    event.preventDefault();
    const shown = this.paper.shown();
    const other = shown[shown.indexOf(para) + (isBack ? -1 : 1)];
    if (!other) return true;
    const [first, second] = isBack ? [other, para] : [para, other];
    const isApart = this.elementOf(first.id)?.nextElementSibling !== this.elementOf(second.id);
    if (!isApart) this.replace(event, { start: { para: first, offset: first.text.length }, end: { para: second, offset: 0 } }, ['']);
    else if (!para.text && para.type === 'passage') this.does(() => (this.paper.remove(para), this.paper.changed(), { para: other, offset: isBack ? other.text.length : 0 }));
    return true;
  }

  /** @param {Event | null} event @param {Range} range @param {string[]} lines @param {boolean} [isTyping] */
  replace(event, range, lines, isTyping = false) {
    event?.preventDefault();
    this.does(() => this.paper.replace(range.start, range.end, lines), isTyping);
  }

  /** Something that changes which paragraphs there are, as one step. @param {() => Spot | null} run where the caret is afterwards @param {boolean} [isTyping] the letters that follow belong to it */
  does(run, isTyping = false) {
    this.paper.view.explain(null);
    this.goTo(this.history.step(isTyping, run));
  }

  /** @param {Spot | null} spot */
  goTo(spot) {
    this.redraw();
    if (!this.isWriting) focus(this.box);
    this.caret.place(spot);
    this.caret.inSight(spot);
  }

  // ---------- what has been written ----------

  /** @param {InputEvent} event */
  after(event) {
    const block = this.blockOf(this.window.getSelection()?.focusNode ?? this.box);
    if (block) this.read(block);
    if (!event.isComposing) this.gather();
  }

  /**
   * What the person has written is what differs from what was last drawn. The paper may know more than that already: words
   * from others that couldn't be drawn yet. Those are never taken for something the person has removed.
   * @param {HTMLElement} block
   */
  read(block) {
    const para = this.paper.paras.get(block.dataset.para);
    const text = textOf(block);
    const was = para && (this.drawn.get(para.id) ?? para.text);
    if (!para || text === was) return;
    this.drawn.set(para.id, text);
    if (!this.begun.has(para.id)) this.begun.set(para.id, { text: para.text, gone: para.gone });
    this.paper.view.explain(null);
    const { clash, hunks } = bring(was, para.text, text);
    const caret = this.isWriting && !hunks.length ? this.caret.ends()[1] : null;
    this.history.step(true, () => void (clash ? this.paper.insert(para, [text], 'p', -1) : this.paper.write(para, apply(text, hunks))), caret);
    if (clash) this.paper.changed();
  }

  /**
   * Whatever a browser, a dictionary or a helper has done in a way nobody foresaw: words that stand on the page belong to
   * it, wherever they were put. It is one stroke with the letters before it: a browser that joins two lines by itself has changed
   * the one, and maybe in the middle of a letter, and taken away the other.
   */
  gather() {
    const before = new Map([...this.history.states(), ...this.begun]);
    this.collect();
    this.begun.clear();
    this.history.since(before);
  }

  collect() {
    let last = this.paper.shown()[0];
    let isStrange = false;
    const seen = new Set();
    for (const node of [...this.column.childNodes]) {
      const block = /** @type {HTMLElement} */ (node);
      const id = block.dataset?.para;
      if (id && this.paper.paras.has(id) && !seen.has(id)) {
        seen.add(id);
        last = this.paper.paras.get(id);
        this.read(block);
      } else if (block.nodeType === 3 ? /\S/.test(node.textContent) : block.getAttribute('contenteditable') !== 'false') {
        const text = block.nodeType === 3 ? node.textContent.trim() : textOf(block);
        [last] = this.history.step(false, () => this.paper.insert(last, [text], 'p'));
        this.paper.changed();
        node.remove();
        isStrange = true;
      }
    }
    const lost = this.paper.shown().filter(({ id }) => this.drawn.has(id) && !seen.has(id));
    const isUnseen = ({ id, text }) => text !== this.drawn.get(id); // somebody has written in it, and this person hasn't seen it
    const isLeft = !this.paper.composing && this.paper.dropEmptied(this.isWriting ? this.caret.chosen()?.end.para : null);
    if (isLeft && !isStrange && !lost.length) return this.redraw();
    if (!isStrange && !lost.length) return;
    this.history.step(false, () => lost.filter((para) => !isUnseen(para)).forEach((para) => this.paper.remove(para)));
    lost.filter(isUnseen).forEach((para) => this.paper.view.cameBack(para));
    this.paper.changed();
    if (isStrange) this.goTo({ para: last, offset: last.text.length });
    else this.redraw();
  }

  /**
   * A letter of several keys is begun, and what is chosen gives way to it. The browser does that itself and can't be stopped. Across
   * paragraphs it would take the block of markets along, so then it is done here first, and the browser finds nothing chosen.
   */
  begins() {
    this.history.letter = null;
    const chosen = this.caret.chosen();
    if (chosen && chosen.start.para !== chosen.end.para) this.replace(null, chosen, [''], true);
    this.paper.composing = this.caret.chosen()?.start.para.id ?? null;
  }

  composed() {
    this.gather();
    this.paper.composing = null;
    this.paper.see(); // what others did in the meantime
    this.paper.changed();
    this.redraw();
  }

  // ---------- what comes from elsewhere ----------

  /** Only the words, a paragraph for each line. @param {Event} event @param {DataTransfer | null} from @param {Range | null} [range] what they take the place of */
  bringIn(event, from, range = this.caret.chosen()) {
    event.preventDefault();
    const text = from?.getData('text/plain') ?? '';
    if (range && text) this.replace(null, range, text.split(/[\r\n\u2028\u2029]+/));
  }

  /** Where they are let go of, and never over what is chosen. Browsers have two ways to say where that is. @param {DragEvent} event */
  drop(event) {
    const { document } = /** @type {any} */ (this.window);
    const { clientX: x, clientY: y } = event;
    const at = document.caretPositionFromPoint?.(x, y) ?? document.caretRangeFromPoint?.(x, y);
    const spot = at ? this.caret.spotOf(at.offsetNode ?? at.startContainer, at.offset ?? at.startOffset, false) : null;
    this.bringIn(event, event.dataTransfer, spot && { start: spot, end: spot });
  }

  // ---------- taking back ----------

  /** On a button in the page, ⌘Z belongs to the desk. */
  key(event) {
    if (event.target !== this.box || !(event.metaKey || event.ctrlKey) || event.altKey) return;
    if (event.key.toLowerCase() === 'z') this.turn(event, !event.shiftKey);
  }

  /** Whether there is something to take back, or to do again. @param {boolean} isBack */
  canTurn(isBack) {
    const { done, undone } = this.history;
    return !this.paper.composing && (isBack ? done : undone).length > 0;
  }

  /** @param {Event | null} event none from a menu @param {boolean} isBack */
  turn(event, isBack) {
    event?.preventDefault();
    if (this.paper.composing) return;
    const { spot, why } = isBack ? this.history.undo() : this.history.redo();
    if (spot) this.goTo(spot);
    else this.redraw();
    this.paper.view.explain(why ?? null);
  }

  /** Every paragraph on the page, by its id. */
  standing() {
    return new Map(all(this.column, '[data-para]').map((element) => [element.dataset.para, element]));
  }
}
