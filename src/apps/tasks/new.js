import { focus, onBar, onPress } from '../../desk/dom.js';
import { draw, html, icon } from '../../html.js';
import { keys } from '../../keyboard.js';

/**
 * The line a new task is written on. It says New Task until somebody presses it. Then it is a field in the same place, as tall as what is
 * written in it, and Enter makes a task of that and leaves the line empty for the next one.
 *
 * No letter goes away in silence. A press somewhere else, Tab, and a window that closes or comes behind save what is written, as they do with a
 * number in a table. Esc saves nothing: the words stay on the line, and wait there. They are kept in this browser from the first
 * letter, so they also wait there after a reload or a crash, and in the demo for as long as the tab is open. What the store refuses is asked about: see `missed` in index.js.
 */

/** Where a task has its id, this line has this. No id is only a sign. */
export const PLUS = '+';
/** Letters. Barkpark has room for no more in a title, and it is the same without one. */
export const MOST = 255;
/** Another name its words may lie under. They are found there too, and get the name above. */
const BEFORE = 'new-task';
const SHORT = 40; // letters of it that are said in a message, and beside the clock

const asTitle = (words) => words.replace(/\s+/g, ' ').trim();
export const inShort = (title) => (title.length > SHORT ? `${title.slice(0, SHORT - 1).trimEnd()}…` : title);

export class NewTask {
  /** @param {any} host @param {(title: string) => void} add makes a task of it */
  constructor(host, add) {
    this.host = host;
    this.add = add;
    /** @type {HTMLTextAreaElement | null} while somebody writes */
    this.field = null;
    this.stopHearing = () => {};
    /** What is written and is no task yet. It outlives the window. */
    this.kept = host.lasting('new task', () => this.find());
    this.kept.show = () => this.show();
    this.element = this.quiet();
  }

  /** What was left on the line by a desk that is gone. If two were left, they stand one after the other. */
  find() {
    const drafts = this.host.writing.half('task');
    const kept = { words: '', drafts, show() {}, save() {} };
    const takes = (from) => from.find(({ words }) => {
      const isKept = this.note([kept.words, words].filter(Boolean).join(' '), kept);
      if (from !== drafts && isKept) from.write(null); // it has its new name
      kept.show();
    });
    takes(drafts);
    takes(this.host.writing.drafts(BEFORE));
    return kept;
  }

  /** Every letter, at once. @param {string} words @returns {boolean} whether there was room for it */
  note(words, kept = this.kept) {
    kept.words = words;
    return kept.drafts.write(words ? { words } : null);
  }

  quiet() {
    const { words } = this.kept;
    return draw(this.host.document, html`<button class="tkn${words && ' kept'}" data-task="${PLUS}" data-name="new task"><span class="ic">${icon(words ? 'circle' : 'plus')}</span><span class="tx">${words || 'New Task'}</span></button>`);
  }

  /** It has other words now than it shows. */
  show() {
    if (this.field) this.put(this.kept.words);
    else this.turnInto(this.quiet());
  }

  /** @param {string} words */
  put(words) {
    this.field.value = words;
    this.fit();
  }

  /** The same words lie unseen behind the field and give it its height, so no line of it is hidden in any browser. */
  fit() {
    this.field.parentElement.dataset.words = this.field.value;
  }

  /** @param {HTMLElement} element */
  turnInto(element) {
    this.element.replaceWith(element);
    this.element = element;
  }

  /** The list is drawn anew around it, and the caret stays where it is. @param {() => void} change */
  keep(change) {
    const { field } = this;
    const had = /** @type {HTMLElement} */ (this.host.document.activeElement);
    const isMine = this.element.contains(had);
    const [start, end] = field ? [field.selectionStart, field.selectionEnd] : [];
    change();
    if (!isMine) return;
    focus(had);
    field?.setSelectionRange(start, end);
  }

  write() {
    if (this.field) return this.field.focus();
    const { document } = this.host;
    const { words } = this.kept;
    this.turnInto(draw(document, html`<div class="tkn" data-task="${PLUS}"><span class="ic">${icon('circle')}</span><span class="tx"><textarea rows="1" aria-label="New task" placeholder="New Task" enterkeyhint="done" data-lets-go=""></textarea></span></div>`));
    const field = (this.field = /** @type {HTMLTextAreaElement} */ (this.element.querySelector('textarea')));
    this.put(words);
    field.addEventListener('input', () => (this.fit(), this.note(field.value)));
    field.addEventListener('keydown', (event) => this.key(event));
    // some keyboards on a screen say only what Enter would have put there
    field.addEventListener('beforeinput', (event) => /^insert(LineBreak|Paragraph)$/.test(event.inputType) && (event.preventDefault(), this.finish({ byKeys: true })));
    field.addEventListener('focusout', (event) => this.left(event));
    field.focus();
    field.setSelectionRange(words.length, words.length);
    this.element.scrollIntoView({ block: 'nearest' });
    this.kept.save = () => this.finish({ stay: true }); // the page itself goes
    // A press among the tasks is heard when it is over: see click in index.js
    const elsewhere = (event) => !onBar(event) && !this.host.element.contains(event.target) && !this.host.keepsField(event) && this.finish();
    this.stopHearing = onPress(document, elsewhere, true);
  }

  key(event) {
    this.byTab = event.key === 'Tab';
    if (!keys(event).plain || !['Enter', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Enter') return this.finish({ byKeys: true });
    if (!asTitle(this.kept.words)) this.note('');
    this.close(true);
  }

  /** The keys have gone. After Tab they are on their way to the next task; with a finger they are put away by Done on the keyboard, and nobody has them. */
  left({ relatedTarget }) {
    const { document, motion, press } = this.host;
    if (!this.field) return;
    if (this.byTab) return void motion.after(0, () => this.finish());
    if (relatedTarget || press.under) return;
    queueMicrotask(() => {
      if (document.hidden || document.hasFocus?.() === false) return;
      if (document.activeElement === document.body) this.finish();
    });
  }

  /**
   * Makes a task of what is written. `byKeys`: Enter, and then the line is there for the next one, or done with if it was empty. `stay`: saved on the way.
   * @param {{ byKeys?: boolean, stay?: boolean }} [how] @returns {string} what the task is called, or nothing if none was made
   */
  finish({ byKeys = false, stay = false } = {}) {
    if (!this.field) return '';
    const title = asTitle(this.kept.words);
    const isLong = title.length > MOST;
    if (!isLong) this.note('');
    if (!stay && !(byKeys && title)) this.close(byKeys);
    else if (!isLong) this.put('');
    if (isLong) this.host.note(`A task has room for ${MOST} letters, and this is ${title.length}. It stays on its line in Tasks until it is shorter`);
    else if (title) this.add(title);
    this.field?.scrollIntoView({ block: 'nearest' });
    return isLong ? '' : title;
  }

  /** The window goes, or comes behind. What was saved then may be out of sight, so it is said. @param {{ stay?: boolean }} [how] */
  save({ stay = false } = {}) {
    const title = this.finish({ stay });
    if (title && !stay) this.host.note(`“${inShort(title)}” was added to Tasks`, { text: 'Undo', undo: true, run: () => this.host.undo() });
  }

  /** @param {boolean} byKeys and then the keys stay on the line */
  close(byKeys) {
    this.stop();
    this.turnInto(this.quiet());
    if (byKeys) focus(this.element);
  }

  stop() {
    if (!this.field) return;
    this.field = null;
    this.stopHearing();
    this.kept.save = () => {};
  }
}
