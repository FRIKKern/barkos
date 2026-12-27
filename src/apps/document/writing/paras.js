import { changes } from './merge.js';
import { between, FIXED, inOrder } from './places.js';

/**
 * What a page says: its paragraphs in their order, and what a person can do to them. Beside its words each remembers `base`,
 * the words from the store that they come from. What differs has not been saved.
 *
 * Some sentences are written from the content and follow it, until somebody writes in one. Then a document stands over it, and
 * its `from` says which it is. If what they wrote is taken back, the sentence is given back: the document says `gone`, and
 * `from` nothing. The content's own words are never saved by anybody, or two desks that only follow along would seem to
 * disagree.
 *
 * What a person does in one stroke is saved in one go or not at all. A line joined to the one above is two paragraphs: one gets
 * the words, and the other goes. If only one of the two were saved, the words would stand twice, or nowhere. So paragraphs that
 * changed in a stroke that took something away are tied, for as long as there is something unsaved in them. The tie lies in the
 * draft with the rest. Lines that are only put in between them hold nothing that stood here, and each is saved when it can be.
 *
 * @typedef {{ text: string, gone: boolean, place: number, rev: string, isGivenBack?: boolean }} Base
 * @typedef {object} Para
 * @property {string} id
 * @property {string} type 'passage', or 'page' for a field of the page itself
 * @property {string} field
 * @property {'p' | 'h2' | 'h1'} kind
 * @property {string} from the sentence of the content it is written over, or ''
 * @property {number} place
 * @property {string} text
 * @property {boolean} gone
 * @property {string} [into] the field of the page its words went into, when somebody chose them over what stood there. The others are told
 * @property {string} [tie] the same for all it belongs together with, or ''
 * @property {Base} base
 */

/** The version of something nobody has saved yet. Whoever comes second is refused, and sees what the first one wrote. */
export const NEW = '0';

/** The page's own fields, by what they are called here. */
const OWN = { title: 'title', lead: 'lead', headline: 'stand' };
/** A passage can be called one of those too, and then it needs another name here. @param {string} id */
export const nameHere = (id) => (Object.hasOwn(OWN, id) ? `passage ${id}` : id);
/** @param {string} name */
export const idThere = (name) => Object.keys(OWN).find((id) => nameHere(id) === name) ?? name;

export class Paras {
  /** @param {string} page its id */
  constructor(page) {
    this.page = page;
    /** @type {Map<string, Para>} */
    this.paras = new Map();
    /** What the content last said in each of its sentences. @type {Map<string, string>} */
    this.content = new Map();
    for (const [id, field] of Object.entries(OWN)) {
      const gone = id !== 'title';
      this.add({ id, type: 'page', field, kind: gone ? (id === 'lead' ? 'p' : 'h2') : 'h1', place: FIXED[id], gone, base: { text: '', gone, place: FIXED[id], rev: NEW } });
    }
  }

  /** Called when something has been done to it. */
  changed() {}
  /** Whether a paragraph is being saved right now. @param {string} _id */
  isOnItsWay(_id) {
    return false;
  }

  unsaved() {
    return [...this.paras.values()].filter(isChanged);
  }

  // ---------- what belongs together ----------

  /**
   * These are saved in one go from now on, and so is all that any of them was tied to before. That goes on for as long as something
   * is unsaved in it, also when the one between them has nothing unsaved any more: words can go through a line and leave it as it was.
   * @param {Para[]} paras @param {string} [tie] what others are, or will be, tied with already
   */
  tie(paras, tie = crypto.randomUUID()) {
    const old = new Set(paras.map((para) => para.tie).filter(Boolean));
    for (const para of this.paras.values()) if (paras.includes(para) || old.has(para.tie)) para.tie = tie;
  }

  /** This one and all it is tied to, as far as it is unsaved. Nothing waits for one that is saved. @param {Para | undefined} para */
  tiedTo(para) {
    return bundlesOf(this.unsaved()).find((bundle) => bundle.includes(para)) ?? [];
  }

  /** What has nothing unsaved is on its own again. But not while it is on its way: what has been taken back meanwhile is unsaved when it lands. */
  loosen() {
    for (const para of this.paras.values()) if (para.tie && !isChanged(para) && !this.isOnItsWay(para.id)) para.tie = '';
  }

  // ---------- what it says ----------

  /** @param {Partial<Para> & { id: string, place: number }} para @returns {Para} */
  add({ base, ...para }) {
    const full = /** @type {Para} */ ({ type: 'passage', field: 'text', kind: 'p', from: '', text: '', gone: false, ...para });
    full.base = base ?? { text: full.text, gone: false, place: full.place, rev: NEW };
    this.paras.set(full.id, full);
    return full;
  }

  /**
   * A sentence that is written from the content. It follows the content until somebody writes in it, and again if what they
   * wrote is taken back.
   * @param {string} name @param {string} text @param {'p' | 'h2'} kind @returns {Para}
   */
  sentence(name, text, kind) {
    const id = `${this.page}-${name}`;
    const old = this.paras.get(id);
    if (old && !this.isTheContents(old)) return old; // taken back, it says what it said then, and follows from there
    const para = old ?? this.add({ id, kind, from: name, place: FIXED[name], text });
    this.content.set(id, text);
    if (para.text === text) return para;
    this.history?.theirs(para, changes(para.text, text));
    para.text = text;
    if (para.base.rev === NEW || para.base.isGivenBack) para.base.text = text;
    return para;
  }

  /**
   * Whether it says what the content last said, and nobody's words stand over it. What somebody has saved is theirs, also when
   * it happens to say the same. Known by its id: what a document claims to stand over may not exist.
   * @param {Para} para
   */
  isTheContents({ id, text, gone, base }) {
    const isFree = base.rev === NEW || base.isGivenBack || text !== base.text; // the last: I have just taken back what stood here
    return !gone && isFree && this.content.has(id) && text === this.content.get(id);
  }

  /** Everything that can be written in, in its order. */
  shown() {
    return [...this.paras.values()].filter((para) => !para.gone).sort(inOrder);
  }

  // ---------- what the person does ----------

  /** The words of one paragraph are now these. @param {Para} para @param {string} text */
  write(para, text) {
    if (para.text === text) return;
    para.text = text;
    this.changed();
  }

  /**
   * Takes away what is between two places, and puts lines there: writing over a selection, a new line, a line joined to the
   * one before, something pasted.
   * @param {{ para: Para, offset: number }} start @param {{ para: Para, offset: number }} end @param {string[]} lines
   * @returns {{ para: Para, offset: number, put?: string[] }} where the caret is, and the lines that are only put in
   */
  replace(start, end, lines) {
    const [first, last] = [lines[0], lines.at(-1)];
    const head = start.para.text.slice(0, start.offset);
    const tail = end.para.text.slice(end.offset);
    const isOne = start.para === end.para;
    if (isOne && lines.length === 2 && !head && tail && !first && !last && start.para.type === 'passage') {
      this.insert(start.para, [''], 'p', -1); // a new line above: the words keep their paragraph
      start.para.text = tail;
      return this.done({ para: start.para, offset: 0 });
    }
    const crossed = Object.values(FIXED).some((place) => (place === FIXED.live || place === FIXED.decide) && start.para.place < place && place < end.para.place);
    for (const para of this.shown()) if (inOrder(start.para, para) < 0 && inOrder(para, end.para) < 0) this.remove(para);

    if (isOne || !crossed) {
      if (lines.length === 1) {
        start.para.text = head + first + tail;
        if (!isOne) this.remove(end.para);
        return this.done({ para: start.para, offset: head.length + first.length });
      }
      start.para.text = head + first;
      if (!isOne) {
        const put = this.insert(start.para, lines.slice(1, -1), 'p');
        end.para.text = last + tail;
        return this.done({ para: end.para, offset: last.length }, put);
      }
      const kind = tail && start.para.kind === 'h2' ? 'h2' : 'p';
      const added = this.insert(start.para, [...lines.slice(1, -1), last + tail], kind);
      return this.done({ para: added.at(-1), offset: last.length }, added.slice(0, -1)); // in the last one stands the rest of the line
    }
    // the block of markets, or the decision, stands between: each side keeps its own
    start.para.text = head + first;
    const added = this.insert(start.para, lines.slice(1), 'p');
    end.para.text = tail;
    return this.done(added.length ? { para: added.at(-1), offset: last.length } : { para: start.para, offset: head.length + first.length }, added);
  }

  /** @param {{ para: Para, offset: number }} caret @param {Para[]} [put] */
  done(caret, put = []) {
    this.changed();
    return { ...caret, put: put.map(({ id }) => id) };
  }

  /**
   * The person has chosen between two versions, or whether what they took away shall stay away.
   * @param {'both' | 'mine' | 'theirs'} keep @param {Para | undefined} mine @param {Para} theirs @returns {Para | null} what is left to go on with
   */
  settle(keep, mine, theirs) {
    if (keep === 'both') return mine ?? theirs;
    const isOne = mine && theirs.type === 'page'; // a title is one, so mine goes back into it
    if (keep === 'mine' && isOne) theirs.text = mine.text;
    const [left, gone] = keep === 'theirs' || isOne ? [theirs, mine] : [mine, theirs];
    this.remove(gone);
    if (keep === 'mine' && isOne) mine.into = theirs.id;
    if (left && gone) this.tie([left, gone]); // what goes had words in it that stand only in the other one now
    this.changed();
    return left ?? null;
  }

  /** @param {Para} para */
  remove(para) {
    if (para.type === 'page') para.text = ''; // a field of the page can only be emptied
    para.gone = para.id !== 'title'; // the page always has a title, if only an empty one
    para.into = '';
  }

  /** The lead or the headline, emptied and left. While somebody is in it, it stands there as an empty line. @param {Para | null | undefined} here where the person is @returns {boolean} whether something has gone */
  dropEmptied(here) {
    const left = this.shown().filter((para) => para.type === 'page' && para.id !== 'title' && !para.text && para !== here);
    for (const para of left) {
      para.gone = true;
      if (!para.base.text) para.base.gone = true; // the others know it already
    }
    return left.length > 0;
  }

  /** New paragraphs right after one, or right before. @param {Para} beside @param {string[]} texts @param {'p' | 'h2'} kind of the last @param {1 | -1} [side] */
  insert(beside, texts, kind, side = 1) {
    if (!texts.length) return [];
    const places = this.room(beside, texts.length, side) ?? (this.spread(beside), this.room(beside, texts.length, side));
    return texts.map((text, i) => {
      const place = places[i];
      return this.add({ id: crypto.randomUUID(), kind: i === texts.length - 1 ? kind : 'p', place, text, base: { text: '', gone: true, place, rev: NEW } });
    });
  }

  room(beside, n, side) {
    const all = [...new Set([...Object.values(FIXED), ...[...this.paras.values()].map((para) => para.place)])].sort((a, b) => a - b);
    const at = all.indexOf(beside.place);
    if (side > 0) return between(beside.place, all[at + 1] ?? beside.place + 1e6, n);
    return between(all[at - 1] ?? beside.place - 1e6, beside.place, n, Infinity);
  }

  /** No room is left beside this one. Its neighbours, as far as the next thing that can't move, are set apart again. @param {Para} para */
  spread(para) {
    const fixed = Object.values(FIXED);
    const low = Math.max(...fixed.filter((place) => place <= para.place));
    const high = Math.min(...fixed.filter((place) => place > para.place));
    const movable = [...this.paras.values()].filter(({ place }) => place > low && place < high).sort(inOrder);
    const places = between(low, high, movable.length, Infinity);
    movable.forEach((one, i) => (one.place = places[i]));
  }
}

/** What is saved in one go: those that are tied, and each of the others by itself. @template {{ id: string, tie?: string }} T @param {T[]} paras @returns {T[][]} */
export const bundlesOf = (paras) => [...Map.groupBy(paras, ({ id, tie }) => tie || id).values()];

/** Whether it differs from what is saved. @param {Para} para */
export function isChanged({ text, gone, into, place, base }) {
  // it is away for everybody, whatever it says here, or was before anybody saw it and has nothing to tell them
  if (base.gone && gone && (base.rev !== NEW || !into)) return false;
  return text !== base.text || gone !== base.gone || place !== base.place;
}
