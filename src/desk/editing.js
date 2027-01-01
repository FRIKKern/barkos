import { prefix } from '../keyboard.js';
import { lastStanding, madeFile } from './done.js';

/**
 * Undo, Redo, Cut, Copy, Paste and Select All, for whatever the person is in: words on a page have a way of their own, a
 * field has the browser's, and everywhere else ⌘Z belongs to the desk.
 *
 * @typedef {object} Hand what can be done where the person is. Without `cut`, `paste` or `all`, that can't be done there
 * @property {() => boolean} isHere still there, a moment later
 * @property {boolean} canUndo
 * @property {boolean} canRedo
 * @property {() => void} undo
 * @property {() => void} redo
 * @property {boolean} hasChosen some words are chosen
 * @property {() => boolean} [cut] whether it could
 * @property {(words: string) => void} [paste]
 * @property {() => void} [all]
 */

/** The field the keys belong to, if they belong to one. @param {Element | null} element */
export const fieldOf = (element) => /** @type {HTMLInputElement | null} */ (element?.closest?.('input, textarea') ?? null);

/** Whether the keys belong to words, and not to the desk. @param {Element | null} element */
export const isWriting = (element) => Boolean(fieldOf(element)) || element?.closest?.('[contenteditable]')?.getAttribute('contenteditable') === 'true';

export class Editing {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    // The browser asks where the last words were written, even when another page has the keys.
    desk.document.addEventListener('beforeinput', (event) => {
      if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return;
      const here = desk.document.activeElement;
      if (!here || here === event.target) return;
      const writing = desk.windows.at(here)?.work.writing;
      if (!writing?.isHere()) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.inputType === 'historyUndo') writing.undo();
      else writing.redo();
    }, true);
  }

  /** @returns {Hand} */
  hand() {
    const { document, windows } = this.desk;
    const field = fieldOf(document.activeElement);
    if (field) return this.inField(field);
    const written = windows.at(document.activeElement)?.work.writing;
    return written?.isHere() ? written : this.onDesk();
  }

  /** @returns {Hand} */
  onDesk() {
    const { desk } = this;
    const chosen = desk.window.getSelection();
    const last = lastStanding(desk.mine(true));
    const made = last && last.id !== this.explained && madeFile(last);
    const file = made && desk.content.one('file', made.id);
    return {
      isHere: () => true,
      canUndo: Boolean(file || desk.lastDone()),
      canRedo: Boolean(desk.lastUndone()),
      undo: () => {
        if (!file) return desk.undo();
        this.explained = last.id;
        desk.notes.say('The page you made stays. Pages can’t be deleted yet');
      },
      redo: () => desk.redo(),
      hasChosen: Boolean(chosen?.rangeCount) && !chosen.isCollapsed,
    };
  }

  /**
   * A field for writing one thing after another (`data-lets-go`) is empty as soon as something has been saved from it, and when its
   * letters are taken back. Then there is nothing more of its own to take back, and ⌘Z is for what was saved before. ⇧⌘Z goes the same way
   * back: first what ⌘Z took from the desk, and then the letters.
   * @param {HTMLInputElement | null} field @param {'undo' | 'redo'} what
   */
  letsGo(field, what) {
    const { desk } = this;
    const { fields } = desk;
    if (field?.dataset.letsGo === undefined || field.value || fields.can(field, 'undo')) return false;
    return what === 'undo' || !fields.can(field, 'redo') || Boolean(fields.at.beyond && desk.lastUndone());
  }

  /** ⌘Z and ⇧⌘Z on the desk, from a field that lets go: it is counted how far beyond its own letters the person has gone. @returns {Hand} */
  beyond() {
    const { desk } = this;
    const { at } = desk.fields;
    const hand = this.onDesk();
    return {
      ...hand,
      undo: () => {
        const last = desk.lastDone()?.id;
        hand.undo();
        if (desk.lastDone()?.id !== last) at.beyond += 1;
      },
      redo: () => {
        at.beyond = Math.max(0, at.beyond - 1);
        hand.redo();
      },
    };
  }

  /** The browser remembers what was written in a field, so it is asked to do all of it, but not to take back more than that (fields.js). @param {HTMLInputElement} field @returns {Hand} */
  inField(field) {
    const { document, fields } = this.desk;
    const does = (command, words) => document.execCommand(command, false, words);
    const own = {
      canUndo: fields.can(field, 'undo'),
      canRedo: fields.can(field, 'redo'),
      undo: () => fields.turn(field, 'undo'),
      redo: () => fields.turn(field, 'redo'),
    };
    const { canUndo, undo } = this.letsGo(field, 'undo') ? this.beyond() : own;
    const { canRedo, redo } = this.letsGo(field, 'redo') ? this.beyond() : own;
    return {
      isHere: () => document.activeElement === field,
      canUndo, canRedo, undo, redo,
      hasChosen: field.selectionStart !== field.selectionEnd,
      cut: () => does('cut'),
      paste: (words) => does('insertText', words),
      all: () => field.select(),
    };
  }

  copy() {
    if (!this.desk.document.execCommand('copy')) this.refused('copy', 'C');
  }

  cut() {
    if (!this.hand().cut?.()) this.refused('cut', 'X');
  }

  /** The browser may ask the person first, and what was in front of them can be gone by then. */
  async paste() {
    const { notes, window } = this.desk;
    const hand = this.hand();
    let words = '';
    try {
      words = await window.navigator.clipboard.readText();
    } catch {
      return this.refused('paste', 'V');
    }
    if (!words) return notes.say('There are no words to paste');
    if (hand.isHere()) hand.paste?.(words);
    else notes.say('Nothing was pasted: you are not where you were');
  }

  /** @param {string} what @param {string} key */
  refused(what, key) {
    this.desk.notes.say(`The browser doesn’t let the menu ${what}. ${prefix(this.desk.document)}${key} does it`);
  }
}
