import { keys } from '../keyboard.js';
import { fieldOf, isWriting } from './editing.js';

/**
 * What can be taken back in a field. The browser remembers it, but in one list for the whole page: when nothing is left of
 * what was written in the field, the next one takes words from the page behind. So we stop when an undo has brought back what
 * the field held when the person came to it. If they emptied it themselves, it looks the same, but then the last in the list
 * is what they did here, and it can be taken back. To do something again is only asked for when the person has written here:
 * whatever is written empties the browser's list of what can be done again.
 *
 * What comes into a field in another way, as when the browser fills it in or we empty it, isn't in that list. Then the
 * person begins from what stands there now.
 */

const WAYS = { historyUndo: 'undo', historyRedo: 'redo' };

export class Fields {
  /** @param {Document} document */
  constructor(document) {
    this.document = document;
    /** The field the person is in, what it held then, what it holds now, what was last done in it, and the changes ⌘Z has taken back beyond it (editing.js). @type {{ field: HTMLInputElement, was: string, is: string, last: 'write' | 'undo' | 'redo' | null, beyond: Set<string | null | undefined> } | null} */
    this.at = null;
    const on = (name, listen) => document.addEventListener(name, (event) => listen(event, fieldOf(event.target)), true);
    on('focusin', (_, field) => field && this.see(field));
    // Another window of the Mac doesn't take the person away. Neither does a list that is drawn anew around the field: the browser says that it
    // is left for nothing else, and it has the keys again before anything happens.
    const leave = () => document.activeElement !== this.at?.field && (this.at = null);
    on('focusout', ({ relatedTarget }) => (relatedTarget ? leave() : queueMicrotask(leave)));
    on('beforeinput', (event, field) => {
      const what = WAYS[event.inputType];
      if (!what) return field && this.see(field);
      const mine = fieldOf(document.activeElement);
      if (mine && mine !== field) this.stop(event);
      else if (field) this.guard(event, field, what);
    });
    on('input', (event, field) => field && event.inputType !== undefined && this.did(field, WAYS[event.inputType] ?? 'write'));
    on('keydown', (event, field) => {
      const { z, redo, old, composing } = keys(event);
      if (old && !field && !isWriting(event.target)) return event.preventDefault();
      if (!z && !redo) return;
      if (composing) event.preventDefault();
      else if (field) this.guard(event, field, redo ? 'redo' : 'undo');
      else if (!isWriting(event.target)) event.preventDefault(); // nobody is writing, so no field changes
    });
  }

  /** @param {HTMLInputElement} field */
  see(field) {
    const { value } = field;
    if (this.at?.field !== field || this.at.is !== value) this.at = { field, was: value, is: value, last: null, beyond: new Set() };
    return this.at;
  }

  /** @param {HTMLInputElement} field @param {'write' | 'undo' | 'redo'} last */
  did(field, last) {
    const at = this.at?.field === field ? this.at : this.see(field);
    Object.assign(at, { is: field.value, last, ...(last === 'write' && { beyond: new Set() }) });
  }

  /** @param {HTMLInputElement} field @param {'undo' | 'redo'} what */
  can(field, what) {
    const { was, is, last } = this.see(field);
    const isMine = what === 'undo' ? is !== was || (last && last !== 'undo') : last;
    return Boolean(isMine) && this.document.queryCommandEnabled(what);
  }

  /** From a menu. @param {HTMLInputElement} field @param {'undo' | 'redo'} what */
  turn(field, what) {
    if (this.can(field, what)) this.document.execCommand(what);
  }

  /** The browser's own menu asks where the last words were written, and not where the caret is: on the page behind, say, which must not hear of it. @param {any} event */
  stop(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  /** From the keys, or from the browser's own menu. @param {any} event @param {HTMLInputElement} field @param {'undo' | 'redo'} what */
  guard(event, field, what) {
    if (event.isComposing || !this.can(field, what)) event.preventDefault();
  }
}
