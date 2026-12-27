import { keyOf } from '../../../store/contract.js';
import { idThere, isChanged, nameHere, NEW, Paras } from './paras.js';

/**
 * What the store has of a page, seen as paragraphs. Any tool can write there, not only a desk. So one rule holds for whatever
 * may be done to a paragraph: it is on this page, or it is not.
 *
 * What is not leaves the screens, and a sentence of the content says what the content says again. If somebody is writing in it,
 * it stays with all they have written, and is saved whole:
 *
 *   deleted, or on no page ── it takes up its old place, under its old id
 *   on another page ───────── it is somebody else's there, so here it goes on as a new one: `one`, `one--2`, `one--3` …
 *
 * Everybody comes to the same new id, so two people who were writing in it still write in one paragraph. On the desk it keeps
 * the name it had: whoever is in it notices nothing, and ⌘Z goes on where it was.
 *
 * @typedef {import('./paras.js').Base & { id: string, kind: any, from: string }} Seen
 * @typedef {import('../../../store/contract.js').Doc} Doc
 */

/** @param {string} id */
const rootOf = (id) => id.replace(/(--\d+)+$/, '');
/** The first of those with one root comes first. @param {Doc} a @param {Doc} b */
const inTurn = (a, b) => a.id.length - b.id.length || (a.id < b.id ? -1 : 1);

export class There extends Paras {
  /** @param {string} page its id @param {(type: string) => any[]} all what is true now */
  constructor(page, all) {
    super(page);
    this.all = all;
    /** What the paragraphs are called in the store. @type {Map<string, string>} */
    this.ids = new Map();
    /** The page, and the file that leads to it, once they have been seen. From then on, not there is gone, and not "the store doesn't know yet". @type {Set<string>} */
    this.known = new Set();
    this.hasStood = false;
  }

  /** @param {string} type @returns {Doc | undefined} the page itself, or its file */
  own(type) {
    return this.all(type).find(({ id }) => id === this.page);
  }

  /** Somebody has taken the page itself, or what leads to it: what is written here can't be read by anybody. */
  get isTaken() {
    return [...this.known].some((type) => !this.own(type));
  }

  /** @param {string} name of a paragraph here @returns {string} what it is called in the store, or will be */
  idOf(name) {
    const known = this.ids.get(name);
    if (known) return known;
    const own = idThere(name);
    const taken = new Set([...this.all('passage').filter(({ page }) => page && page !== this.page).map(({ id }) => id), ...this.ids.values()]);
    let id = own;
    for (let n = 2; taken.has(id); n++) id = `${rootOf(own)}--${n}`;
    return id;
  }

  /** Those that are on this page, and those that were and are on none now, by the names they have here. @returns {Map<string, Doc>} */
  named() {
    const all = [...this.all('passage')].sort(inTurn);
    const named = new Map();
    for (const doc of [...all.filter(({ page }) => page === this.page), ...all.filter(({ page }) => !page)]) {
      const root = nameHere(rootOf(doc.id));
      const name = named.has(root) ? nameHere(doc.id) : root;
      if (doc.page || (this.paras.has(name) && !named.has(name))) named.set(name, doc); // one that is on no page never takes the place of one that is on this
    }
    return named;
  }

  /** Everything there is, and everything that was and is so no more. @returns {Seen[]} */
  look() {
    for (const type of ['page', 'file']) if (this.own(type)) this.known.add(type);
    if (!this.known.has('page')) return [];
    const waiting = new Set(this.all('change').filter(({ at }) => at === null).flatMap(({ edits }) => edits.map(keyOf)));
    const version = (doc) => (waiting.has(keyOf(doc)) ? undefined : doc.rev); // what is on its way lies over it, and has none yet
    const page = this.own('page');
    this.hasStood ||= Boolean(page?.rev);
    const named = this.named();
    this.ids = new Map([...named].map(([name, { id }]) => [name, id]));
    return [
      ...(page ? this.fields(page, version(page)) : []),
      ...[...named].filter(([name]) => page || this.isMine(name)).map(([name, doc]) => this.passage(name, doc, version(doc))),
      ...this.missing(named),
    ];
  }

  /** A page that is gone stands still: nothing new comes to stand on it, but what is written there is still followed. @param {string} name */
  isMine(name) {
    const para = this.paras.get(name);
    return Boolean(para) && (para.base.rev !== NEW || isChanged(para));
  }

  /** The title, the lead and the headline. @param {Doc} page @param {string} rev @returns {Seen[]} */
  fields(page, rev) {
    const own = [...this.paras.values()].filter(({ type }) => type === 'page');
    return own.map(({ id, field, kind, place, base }) => {
      const text = page[field] ?? '';
      const gone = !text && id !== 'title' && (base.gone || base.text !== ''); // but not for whoever has emptied it, and is still in it
      return { id, kind, from: '', place, text, gone, rev };
    });
  }

  /** @param {string} id @param {Doc} doc @param {string} rev @returns {Seen} */
  passage(id, { page, kind, from, place, text, gone }, rev) {
    const isGivenBack = this.content.has(id) && (!page || (gone && !from));
    const base = isGivenBack ? { text: this.content.get(id), gone: false } : { text: text ?? '', gone: !page || Boolean(gone) };
    const was = !page && this.paras.get(id); // whoever took it off the page may have taken this too, and here it is known
    return { id, kind: was ? was.kind : kind, from: was ? was.from : (from ?? ''), place: was ? was.base.place : place, ...base, rev, isGivenBack };
  }

  /**
   * What was there and is so no more, not even as something that is taken away. A sentence of the content says what the content
   * says again. Of anything else, only what I am writing in is left, and that is saved as something new.
   * @param {Map<string, Doc>} named @returns {Seen[]}
   */
  missing(named) {
    return [...this.paras.values()].filter(({ id, type, base }) => type === 'passage' && base.rev !== NEW && !named.has(id)).map(({ id, kind, from, place, base }) => {
      const isTheContents = this.content.has(id);
      return { id, kind, from, place, text: isTheContents ? this.content.get(id) : base.text, gone: !isTheContents, rev: NEW, isGivenBack: isTheContents };
    });
  }
}
