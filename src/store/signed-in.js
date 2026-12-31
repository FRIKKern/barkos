import { isHalf } from './drafts.js';

/**
 * One account in one browser is signed in once, however many tabs it has and wherever they signed in. The first tab leaves a mark in the
 * browser, and the others find it there. Whoever signs out takes it away, together with everything the account has lying here: then every
 * tab that still has the old mark is signed out too, also one that was asleep.
 *
 * A tab without its mark writes nothing here. So what has been deleted can't be put back by a tab that hasn't heard of it,
 * or by the last thing a page does as it goes. A sign-in that ends by itself leaves the mark, and everything else.
 *
 * A tab that came in while the browser was full has no mark, and would never hear of it. It keeps nothing here at all, and says so.
 */

const mark = (person) => `barkos signed in ${person}`;
/** What is here of what they have done, and hasn't been saved. */
const UNSAVED = ['draft', 'waiting'];

export class SignedIn {
  /** @param {{ storage: Storage, person: string, tab: string, mark?: string | null }} options `mark`: what this tab had before it was loaded again */
  constructor({ storage, person, tab, mark: had }) {
    Object.assign(this, { storage, person, tab });
    this.name = mark(person);
    if (had === undefined) this.leaveMark();
    /** Null where the browser had no room for one, and that lasts for as long as the tab does: room later on doesn't tell what happened meanwhile. */
    this.mark = had === undefined ? storage.getItem(this.name) : had;
    /** This tab knows that it is signed out, whatever the mark says. */
    this.isOver = false;
    /** Writing that the browser had no room for. @type {Set<string>} */
    this.loose = new Set();
  }

  leaveMark() {
    if (this.storage.getItem(this.name)) return;
    try {
      this.storage.setItem(this.name, crypto.randomUUID());
    } catch {}
  }

  get isOn() {
    return !this.isOver && (this.mark === null || this.storage.getItem(this.name) === this.mark);
  }

  /** Whether this tab keeps anything of theirs in the browser. */
  get keeps() {
    return this.isOn && this.mark !== null;
  }

  /** The browser, as this tab may use it. Without a mark it stays as full as it was. @returns {Storage} */
  get room() {
    const { storage } = this;
    if (this.mark !== null) return storage;
    const setItem = () => {
      throw new Error('There is no room');
    };
    return new Proxy(storage, {
      get(_, name) {
        if (name === 'setItem') return setItem;
        const one = storage[name];
        return typeof one === 'function' ? one.bind(storage) : one;
      },
    });
  }

  /** Drafts that say when the browser has no room for them. @param {string} page @param {import('./drafts.js').Drafts} drafts @returns {import('./drafts.js').Drafts} */
  watched(page, drafts) {
    const write = (draft) => {
      const isKept = drafts.write(draft);
      this.loose[draft && !isKept ? 'add' : 'delete'](page);
      return isKept;
    };
    return { ...drafts, write };
  }

  /** @param {string[]} kinds */
  names(kinds) {
    return Object.keys(this.storage).filter((name) => kinds.some((kind) => name.startsWith(`barkos ${kind} ${this.person} `)));
  }

  /**
   * What isn't saved, in any tab. `any`: something isn't. `isMoving`: some of it may be on its way, and not only half written.
   * @returns {{ any: boolean, isMoving: boolean }}
   */
  unsaved() {
    const names = this.names(UNSAVED);
    const start = `barkos draft ${this.person} `;
    const isStill = (name) => name.startsWith(start) && isHalf(name.slice(start.length));
    return { any: names.length + this.loose.size > 0, isMoving: !names.every(isStill) || this.loose.size > 0 };
  }

  /** Signed out: nothing of theirs is left here. */
  end() {
    this.storage.removeItem(this.name);
    this.sweep();
  }

  /** Another tab did it. If somebody has signed in again since, only what this tab had is swept away. */
  sweep() {
    this.isOver = true;
    const { storage, name, person, tab } = this;
    const isGone = storage.getItem(name) === null;
    for (const one of this.names(UNSAVED)) if (isGone || one.endsWith(` ${tab}`)) storage.removeItem(one);
    if (isGone) storage.removeItem(`barkos told ${person}`);
  }
}
