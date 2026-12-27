import { hue } from '../../../desk/people.js';
import { draw, html } from '../../../html.js';
import { bring, carry } from './merge.js';

/**
 * Where the others are on the page. Their cursors lie in a layer over the words and never among them, so no word makes room
 * for one, and nothing of it can be written in, chosen or saved.
 *
 * What is told is a place and never a text: a paragraph by its id, how many letters stand before the caret, and how many the
 * paragraph has in all as it is saved. The last number says whether we both mean the same words. If we don't yet, theirs are
 * still on their way, and the cursor waits for them.
 *
 * @typedef {{ id: string, offset: number, long: number }} Told
 * @typedef {object} Cursor
 * @property {HTMLElement} element
 * @property {import('../../../motion/value.js').Value} x
 * @property {import('../../../motion/value.js').Value} y
 * @property {string} heard what was last told
 * @property {Told | null} waits told, and not yet understood
 * @property {{ id: string, offset: number, text: string, base: string } | null} spot where it stands, and in which words
 * @property {import('../../../motion/clock.js').Due} [naming]
 */

/** ms. What we tell shares its room with what we save, so it is told seldom. While they write, their words carry the cursor along. */
const SELDOM = 1000;
const TALLEST = 40; // px

/** @param {Told} told */
const inWords = ({ id, offset, long }) => `${id} ${offset} ${long}`;
/** @param {string | undefined} row @returns {Told | null} */
function understood(row) {
  const [, id, offset, long] = /^(\S+) (\d+) (\d+)$/.exec(row ?? '') ?? [];
  return id ? { id, offset: Number(offset), long: Number(long) } : null;
}

/**
 * " warmly" put in before " moving" is the same change as "warmly " put in one space later, and nobody can see which it was.
 * But whoever wrote it was at their cursor, so if it could have been there, it was.
 * @param {number} offset @param {import('./merge.js').Hunk} hunk @param {string} from
 */
function broughtTo(offset, { at, end, text }, from) {
  let slid = { at, end, text };
  if (at !== end) return slid;
  while (slid.at > offset && from[slid.at - 1] === slid.text.at(-1)) slid = { at: slid.at - 1, end: slid.at - 1, text: from[slid.at - 1] + slid.text.slice(0, -1) };
  return slid.at === offset ? slid : { at, end, text };
}

export class Cursors {
  /** @param {{ host: any, column: HTMLElement, paper: import('./paper.js').Paper, hand: import('./hand.js').Hand, isShown: () => boolean }} given `isShown`: this page is the one the person writes on */
  constructor({ host, column, paper, hand, isShown }) {
    Object.assign(this, { host, column, paper, hand, isShown });
    this.layer = draw(host.document, html`<div class="others" contenteditable="false" aria-hidden="true"></div>`);
    /** @type {Map<string, Cursor>} by the id of the person */
    this.all = new Map();
    this.toldAt = -Infinity;
    const { window } = host.writing;
    const tell = () => this.tell();
    window.document.addEventListener('selectionchange', tell);
    hand.box.addEventListener('focusout', () => host.motion.after(0, tell));
    const stops = [host.here.listen(() => this.see()), () => window.document.removeEventListener('selectionchange', tell)];
    if (window.ResizeObserver) {
      const watcher = new window.ResizeObserver(() => this.follow());
      watcher.observe(column); // the lines break in other places
      stops.push(() => watcher.disconnect());
    }
    this.stop = () => stops.forEach((stop) => stop());
  }

  // ---------- where I am ----------

  /** Not more than once in a while, and the last place is always told. */
  tell() {
    const { motion } = this.host;
    this.telling?.off();
    const left = this.toldAt + SELDOM - motion.now();
    if (left > 0) return void (this.telling = motion.after(left, () => this.tell()));
    if (!this.isShown() || this.paper.composing) return;
    const row = this.mine();
    if (row === null || row === this.told) return;
    [this.told, this.toldAt] = [row, motion.now()];
    this.host.at(row);
  }

  /** @returns {string | undefined | null} undefined when I am not on the page, and null when my words aren't saved, so nobody would know what I mean */
  mine() {
    const spot = this.hand.isWriting ? this.hand.caret.ends()[1] : null;
    if (!spot) return undefined;
    const { id, text, base } = spot.para;
    return text === base.text ? inWords({ id, offset: spot.offset, long: text.length }) : null;
  }

  // ---------- where they are ----------

  /** Somebody has come, gone, or turned to something else. */
  see() {
    const here = this.host.here.inFile(this.host.file).map((person) => ({ person, told: understood(person.at.row) }));
    const on = new Map(here.filter(({ told }) => told && this.paper.paras.has(told.id)).map(({ person, told }) => [person.id, { person, told }]));
    for (const [id, cursor] of this.all) if (!on.has(id)) this.leave(id, cursor);
    for (const [id, { person, told }] of on) {
      const cursor = this.all.get(id) ?? this.come(person);
      const heard = inWords(told);
      if (cursor.heard !== heard) Object.assign(cursor, { heard, waits: told });
    }
    this.follow();
  }

  /** @returns {Cursor} */
  come(person) {
    const element = draw(this.host.document, html`<span class="car" data-person="${person.id}" style="--c:${hue(person.id)}"><span class="tag up">${person.short}</span></span>`);
    const show = () => cursor.y && (element.style.transform = `translate3d(${cursor.x.now.toFixed(2)}px,${cursor.y.now.toFixed(2)}px,0)`);
    const { motion } = this.host;
    /** @type {Cursor} */
    const cursor = { element, x: motion.value(0, () => show(), 0.05), y: null, heard: '', waits: null, spot: null };
    cursor.y = motion.value(0, show, 0.05);
    this.all.set(person.id, cursor);
    return cursor;
  }

  leave(id, { element, x, y, naming }) {
    this.all.delete(id);
    naming?.off();
    const gone = () => {
      for (const value of [x, y]) value.set(value.now);
      element.remove();
    };
    if (element.isConnected) this.host.moves.fade(element, null, 0, this.host.moves.T.light.shut, gone);
  }

  /** The words have changed, or the page has. Each cursor stands by the same letters as before, and goes with the words its person writes. */
  follow() {
    if (this.paper.composing) return; // nothing new is drawn before the letter is finished
    for (const cursor of this.all.values()) {
      this.understand(cursor);
      const para = cursor.spot && this.paper.paras.get(cursor.spot.id);
      if (!para || para.gone) this.hide(cursor);
      else {
        this.carryAlong(cursor.spot, para);
        this.put(cursor, para);
      }
    }
  }

  /** @param {Cursor} cursor */
  understand(cursor) {
    const { waits } = cursor;
    const para = waits && this.paper.paras.get(waits.id);
    if (!para || para.base.text.length !== waits.long) return;
    const { text, base } = para;
    const offset = carry(waits.offset, bring(base.text, text, base.text).hunks);
    const isElsewhere = cursor.spot?.id !== waits.id;
    Object.assign(cursor, { waits: null, spot: { id: waits.id, offset, text, base: base.text } });
    if (isElsewhere) this.name(cursor);
  }

  /** @param {NonNullable<Cursor['spot']>} spot @param {import('./paras.js').Para} para */
  carryAlong(spot, { text, base }) {
    if (spot.text !== text) {
      const isTheirs = spot.base !== base.text;
      const { hunks } = bring(spot.text, text, spot.text);
      spot.offset = carry(spot.offset, isTheirs ? hunks.map((hunk) => broughtTo(spot.offset, hunk, spot.text)) : hunks, isTheirs);
    }
    [spot.text, spot.base] = [text, base.text];
  }

  /** @param {Cursor} cursor @param {import('./paras.js').Para} para */
  put(cursor, para) {
    const { element, x, y, spot } = cursor;
    const block = this.hand.elementOf(para.id);
    if (!block) return;
    const line = this.hand.caret.line({ para, offset: spot.offset });
    const box = block.getBoundingClientRect();
    const size = box.width / block.offsetWidth || 1; // a window on its way out of the Dock is smaller than it is
    // where the paragraph will stand, also while it is on its way there
    const place = { x: block.offsetLeft + (line.left - box.left) / size, y: block.offsetTop + (line.top - box.top) / size };
    element.style.setProperty('--tall', `${Math.min(TALLEST, (line.bottom - line.top) / size).toFixed(1)}px`);
    const { moves } = this.host;
    if (element.isConnected) {
      if (Math.abs(x.goal - place.x) > 0.5) x.to(place.x, { rest: moves.T.rest.up });
      if (Math.abs(y.goal - place.y) > 0.5) y.to(place.y, { rest: moves.T.rest.up });
      return;
    }
    x.set(place.x);
    y.set(place.y);
    this.layer.appendChild(element);
    moves.fade(element, 0, 1, moves.T.light.come);
  }

  /** @param {Cursor} cursor */
  hide(cursor) {
    cursor.spot = null;
    cursor.element.remove();
  }

  /** The name can be read for a while when they come to a new place, and then it is out of the way of the words. @param {Cursor} cursor */
  name(cursor) {
    const { moves, motion } = this.host;
    const tag = /** @type {HTMLElement} */ (cursor.element.querySelector('.tag'));
    cursor.naming?.off();
    moves.fade(tag, null, 1, moves.T.light.come);
    cursor.naming = motion.after(moves.T.named, () => moves.fade(tag, null, 0, moves.T.light.shut));
  }

  /** Brings the place of somebody else into sight. @param {string} row as they told it */
  goTo(row) {
    const told = understood(row);
    const para = told && this.paper.paras.get(told.id);
    if (para && !para.gone) this.hand.caret.inSight({ para, offset: Math.min(told.offset, para.text.length) });
  }
}
