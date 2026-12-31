import { focus, onPress } from '../../desk/dom.js';
import { isWriting } from '../../desk/editing.js';
import { number } from '../../launch/words.js';
import { onTopOf } from '../../store/edits.js';
import { asStock } from './half.js';

/**
 * The one number in a table that is being written, from the press that opens its field until it is saved or let go. The table
 * (sheet.js) builds on this. What is half written is kept in half.js.
 *
 * @typedef {import('./table.js').Market} Market
 */
export class NumberField {
  /** @param {any} host */
  constructor(host) {
    this.host = host;
    /** @type {string | null} the market whose stock is being written */
    this.editing = null;
    /** @type {Market | null} that market as it was when the writing began */
    this.began = null;
    /** Somebody has decided something about what stands in the field, and it isn't only as it was left. */
    this.isTouched = false;
  }

  /** Where a number is being written. */
  field() {
    return /** @type {HTMLInputElement | null} */ (this.rows.querySelector('input'));
  }

  /** @param {string} id */
  edit(id) {
    if (id === this.editing) return this.field().focus(); // a double-click in the field selects the number
    this.goTo(id);
    if (!this.openField(id)) return;
    const field = this.field();
    field.focus();
    if (this.halves.of(id)) this.goOn();
    else field.select();
  }

  /** What a page that is gone had left here. The keys stay where they are. */
  takeUp() {
    const id = this.halves.left();
    if (!id || this.editing || !this.ids.includes(id)) return this.drawRest();
    this.chosen = id;
    this.openField(id);
    this.row(id).scrollIntoView({ block: 'nearest' });
  }

  /** @param {string} id @returns {boolean} whether there is such a market */
  openField(id) {
    this.began = this.host.content.one('market', id);
    if (!this.began) return false;
    this.editing = id;
    this.isTouched = false;
    this.drawRows();
    // a press elsewhere in the work saves it before that press does what it was meant for
    this.stopHearing = onPress(this.host.document, this.elsewhere, true);
    return true;
  }

  /** Every digit is kept as it comes. */
  note() {
    this.isTouched = true;
    this.halves.note(this.seen, this.field().value);
  }

  /** The market as they see it: what it was when the writing began, or what the line under the table says is there now. */
  get seen() {
    return (this.halves.of(this.editing)?.isLeft && this.host.content.one('market', this.editing)) || this.began;
  }

  /** The keys have come to a field that opened by itself, and go on where it ended. */
  goOn() {
    const field = this.field();
    if (field && !this.isTouched && this.halves.of(this.editing)) field.setSelectionRange(field.value.length, field.value.length);
  }

  /** What was left half written is used, or let go, from the line under the table. @param {DOMStringMap} button */
  settle({ half, id }) {
    const { words } = this.halves.of(id);
    this.isTouched = true;
    if (this.editing === id) return this.finish(half === 'use');
    this.halves.drop(id);
    if (half === 'use') this.put(this.host.content.one('market', id), asStock(words));
  }

  /** Somebody has deleted the market while a number was being written in it. */
  giveUp() {
    const { title } = this.began;
    this.isTouched = true;
    this.finish(false);
    this.host.note(`${title} is gone, so your number was not saved`);
  }

  /** What was left by a page that is gone, and nobody has touched since, stays half written, also when the caret stands in it. @param {boolean} save @param {boolean} [stay] save from the keys without leaving the number */
  finish(save, stay = false) {
    const { editing: id, seen: market } = this;
    if (!id) return;
    const isOpenOnly = this.halves.of(id)?.isLeft && !this.isTouched;
    const stock = asStock(this.field().value);
    if (!stay) {
      const isElsewhere = isWriting(this.host.document.activeElement) && this.host.document.activeElement !== this.field();
      this.editing = null;
      this.stopHearing();
      this.drawRows();
      this.putRight(); // what waited while it was being written
      if (!isElsewhere) focus(this.rows);
    }
    if (isOpenOnly) return;
    this.halves.drop(id);
    if (save && !Number.isNaN(stock) && stock !== market.stock) this.put(market, stock, stay);
  }

  /** @param {Market} market as they saw it @param {number} stock @param {boolean} [stay] */
  put(market, stock, stay = false) {
    const made = this.host.commit({ label: `Change stock in ${market.title}`, edits: [onTopOf(market, { stock })] }, { written: true });
    if (stay) this.followSave(market, stock, made.done);
    this.host.note(`${market.title} changed from ${number(market.stock)} to ${number(stock)}`, { text: 'Undo', undo: true, run: () => this.host.undo() });
  }

  /** A second Save starts where the first left off. A late reply belongs only to that edit. */
  followSave(market, stock, done) {
    const sent = { ...market, stock };
    this.began = sent;
    done.then(() => {
      const now = this.host.content.one('market', market.id);
      if (this.began === sent && now?.stock === stock) this.began = now;
    }, (no) => {
      if (this.began === sent && no.code !== 'clash') this.began = market;
    });
  }
}
