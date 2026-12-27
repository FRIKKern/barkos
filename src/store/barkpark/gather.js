import { editsOf, typeThere } from './shape.js';

const GONE = ['delete', 'unpublish', 'discardDraft'];

/**
 * Keeps a change together. One change may touch several documents, but Barkpark's stream sends them one by one and doesn't
 * say that they belong together. Shown as they come, 1,700 units would be in neither market for a moment, or in both.
 *
 * What was done is saved first in every change of ours, so it comes first in the stream too, and says which documents
 * will follow. They are let through when all of them have come.
 *
 * And a document always comes as it is now, not as it was: with a later change in it, if there is one. Then that change
 * must be waited for as well.
 *
 * @typedef {Record<string, any>} There a document as Barkpark gives it
 */
export class Gather {
  /** @param {{ through(docs: There[]): void, lost(): void, patience: number }} options `lost` when something never came, or was deleted */
  constructor({ through, lost, patience }) {
    Object.assign(this, { through, lost, patience });
    this.held = false;
    this.empty();
  }

  empty() {
    clearTimeout(this.timer);
    this.timer = undefined;
    /** @type {Map<string, There>} */
    this.docs = new Map();
    /** @type {Map<string, number>} how many times each document will still come */
    this.awaited = new Map();
    /** @type {Map<string, string>} the version whose own turn hasn't come */
    this.ahead = new Map();
  }

  /** @param {{ mutation: string, type: string, documentId: string, rev: string, result?: There }} event */
  add({ mutation, type, documentId, rev, result }) {
    if (GONE.includes(mutation) || !result?._rev) return this.giveUp();
    const key = `${type} ${documentId}`;
    if (type === typeThere('change'))
      for (const edit of editsOf(result)?.edits ?? []) this.count(`${typeThere(edit.type)} ${edit.id}`, 1);
    else this.count(key, -1);
    this.docs.set(key, result);
    if (result._rev === rev) this.ahead.delete(key);
    else this.ahead.set(key, result._rev);
    this.pass();
  }

  count(key, more) {
    const left = (this.awaited.get(key) ?? 0) + more;
    if (left > 0) this.awaited.set(key, left);
    else this.awaited.delete(key);
  }

  /** While everything is being fetched, nothing goes through. @param {boolean} held */
  hold(held) {
    this.held = held;
    if (!held) this.pass();
  }

  pass() {
    if (this.held || !this.docs.size) return;
    if (this.awaited.size || this.ahead.size) {
      this.timer ??= setTimeout(() => this.giveUp(), this.patience);
      return;
    }
    const docs = [...this.docs.values()];
    this.empty();
    this.through(docs);
  }

  giveUp() {
    this.empty();
    this.lost();
  }
}
