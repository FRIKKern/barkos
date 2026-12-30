import { all, carrying, focus, onBar, onPress, point, say } from '../../desk/dom.js';
import { isWriting } from '../../desk/editing.js';
import { draw, fill, html } from '../../html.js';
import { keys } from '../../keyboard.js';
import { headline, waiting } from '../../launch/markets.js';
import { number } from '../../launch/words.js';
import { onTopOf, sameContent } from '../../store/edits.js';
import { followStock, turning, wordsOf } from '../shared/stock.js';
import { emptyHtml, FIRST, headHtml, inOrder, restHtml, rowHtml, sortBy, summary, summaryHtml, visitorHtml } from './table.js';

const AIR = 6; // px under a row that is seen whole

/** Those that belong here, each where it stands already, and new ones where they belong. @param {string[]} ids @param {string[]} right */
function standing(ids, right) {
  const all = ids.filter((id) => right.includes(id));
  for (const id of right.filter((one) => !ids.includes(one))) {
    const next = all.findIndex((one) => right.indexOf(one) > right.indexOf(id));
    all.splice(next < 0 ? all.length : next, 0, id);
  }
  return all;
}

/**
 * One table of markets. It holds what is chosen, how it is sorted and filtered, and which cell is being written in; every
 * number comes from the store, at the pace of the eye.
 *
 * @typedef {import('./table.js').Market} Market
 */
export class Sheet {
  /** @param {any} host */
  constructor(host) {
    this.host = host;
    /** @type {Market[]} */
    this.markets = [];
    this.chosen = 'GB';
    /** Somebody has gone to it. Until then a narrow table has all its height for the markets. */
    this.isMet = false;
    this.only = 'all';
    this.sort = FIRST;
    /** The number an answer led you to, until you choose another market. @type {{ id: string, field: string } | null} */
    this.cited = null;
    /** @type {(string | undefined)[]} of the last two presses, the market whose number was pressed */
    this.presses = [];
    if (host.like) ({ sort: this.sort, only: this.only, chosen: this.chosen, isMet: this.isMet, cited: this.cited } = host.like); // the past has the order you have now
    /** The markets that are shown, in their order. They stand still until somebody asks for another order. @type {string[]} */
    this.ids = [];
    /** They were picked while a number was on its way, and it may change which they are, or their order. */
    this.isEarly = false;
    /** @type {string | null} the market whose stock is being written */
    this.editing = null;
    /** @type {Market | null} that market as it was when the writing began */
    this.began = null;

    const { element, document } = host;
    fill(element, html`<div class="sum"></div><div class="row thead"></div><div class="hr"></div><div class="rows" tabindex="0" role="grid" data-scrolls></div><div class="rest"></div>`);
    [this.sum, this.head, , this.rows, this.rest] = /** @type {HTMLElement[]} */ ([...element.children]);
    this.rows.setAttribute('aria-label', host.file.title);
    this.filter = draw(document, html`<div class="seg" role="group" aria-label="Which markets"><button data-only="all">All<span class="n"></span></button><button data-only="late">Not ready<span class="n"></span></button></div>`);
    host.bar(this.filter);

    this.filter.addEventListener('click', (event) => this.click(event));
    element.addEventListener('click', (event) => this.click(event));
    onPress(element, (event) => this.touch(event));
    element.addEventListener('dblclick', (event) => this.twice(event.target));
    element.addEventListener('keydown', (event) => this.key(event));
    // Done on a phone leaves the keys with nobody. Let a new field or a redrawn row take them first.
    element.addEventListener('focusout', ({ target, relatedTarget }) => {
      if (relatedTarget || target !== this.field()) return;
      queueMicrotask(() => {
        if (document.hidden || document.hasFocus?.() === false) return;
        if (document.activeElement === document.body && target === this.field()) this.finish(true);
      });
    });
    this.elsewhere = (event) => !onBar(event) && !event.target.closest('.cell input') && !host.keepsField(event) && this.finish(true);
    host.watch({ type: 'market' }, (seen) => this.see(seen));
    const deaf = host.here.listen(() => this.showVisitors());
    const { ResizeObserver } = host.like ? {} : host.writing.window;
    const watcher = ResizeObserver && new ResizeObserver(() => this.fit());
    watcher?.observe(this.rows);
    this.stop = () => (deaf(), watcher?.disconnect());
  }

  // ---------- drawing ----------

  /** @param {import('../../store/pace.js').Seen} seen */
  see({ value, truth, moment }) {
    const { moves } = this.host;
    const before = new Map(this.markets.map((market) => [market.id, market]));
    this.markets = value;
    if (moment === 'start') return this.draw();
    if (moment === 'land' && this.editing && !value.some(({ id }) => id === this.editing)) this.giveUp();
    if (moment === 'near') {
      const rows = turning(value, truth).map((market) => this.row(market.id)).filter(Boolean);
      return moves.near([...rows.flatMap(wordsOf), headline(value) === headline(truth) ? null : this.sum.querySelector('.say')]);
    }
    if (moment === 'land') this.putRight();
    for (const market of this.markets) {
      if (before.get(market.id) === market || this.editing === market.id) continue;
      const row = this.row(market.id);
      if (row) followStock(row, market, moves);
    }
    this.drawRest();
    this.drawSums();
  }

  draw() {
    fill(this.head, headHtml(this.sort));
    fill(this.sum, summaryHtml(summary(this.markets)));
    this.pick();
    this.drawRows();
    this.drawSums();
  }

  drawSums() {
    const { figure, words, more, papers, covered, share } = summary(this.markets);
    say(this.sum.querySelector('[data-figure]'), figure);
    const sentence = /** @type {HTMLElement} */ (this.sum.querySelector('.say'));
    sentence.dataset.more = more;
    if (say(sentence, words)) this.host.moves.turned([sentence]);
    say(this.sum.querySelector('[data-papers]'), papers);
    say(this.sum.querySelector('[data-covered]'), covered);
    say(this.sum.querySelector('[data-share]'), share);
    for (const button of all(this.filter, 'button')) {
      const on = button.dataset.only === this.only;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
      say(button.querySelector('.n'), String(button.dataset.only === 'all' ? this.markets.length : waiting(this.markets).length));
    }
  }

  /** The markets that belong here by these numbers, in their order. @param {Market[]} markets */
  wanted(markets) {
    const names = (id) => this.host.person(id).short;
    return inOrder(this.only === 'all' ? markets : waiting(markets), this.sort, names).map(({ id }) => id);
  }

  drawRows() {
    const row = (market) =>
      rowHtml(market, {
        chosen: market.id === this.chosen,
        editing: market.id === this.editing,
        owner: this.host.person(market.owner).short,
        here: this.visitor(market.id),
      });
    const shown = this.ids.map((id) => this.markets.find((market) => market.id === id)).filter(Boolean);
    const half = this.field();
    fill(this.rows, shown.length ? html`${shown.map(row)}` : emptyHtml(this.markets));
    this.point();
    this.drawRest();
    const field = this.field();
    if (!half || !field) return;
    field.value = half.value; // somebody else has changed the table, and what is half written stays as it is
    field.focus();
    field.setSelectionRange(half.selectionStart, half.selectionEnd);
  }

  /** Where some of the columns have no room, the market you have gone to has the rest of them under the table. */
  drawRest() {
    const market = this.isMet && this.ids.includes(this.chosen) && this.markets.find(({ id }) => id === this.chosen);
    fill(this.rest, market ? restHtml(market, this.host.person(market.owner).short) : html``);
  }

  /** Whoever is in a row. In the one where you write a number, nobody else's colour is in your way. The others stay where they are. @param {string} id */
  visitor(id) {
    return this.editing === id ? undefined : this.host.here.inFile(this.host.file).find(({ at }) => at.row === id);
  }

  showVisitors() {
    for (const row of all(this.rows, '.tr')) {
      const cell = row.querySelector('.cell');
      const [old, somebody] = [cell.querySelector('.who'), this.visitor(row.dataset.market)];
      if (old?.dataset.person === somebody?.id) continue;
      old?.remove();
      if (!somebody) continue;
      const fresh = draw(this.host.document, visitorHtml(somebody));
      cell.insertBefore(fresh, cell.firstChild);
      this.host.moves.fade(fresh, 0, 1, this.host.moves.T.light.come);
    }
  }

  /** Where a number is being written. */
  field() {
    return /** @type {HTMLInputElement | null} */ (this.rows.querySelector('input'));
  }

  /** @param {string} id */
  row(id) {
    return carrying(this.rows, 'market', id);
  }

  // ---------- choosing, sorting, filtering ----------

  /** @param {string} id @param {boolean} [stepped] with the arrows: the ring shows where you are */
  choose(id, stepped = false) {
    const to = this.row(id);
    this.chosen = id;
    this.isMet = true;
    this.drawRest(); // first, for it takes some of the height the row is to be seen in
    if (this.cited?.id !== id) this.point(null);
    this.host.at(id);
    this.rows.classList.toggle('quiet', !stepped);
    for (const row of all(this.rows, '.tr')) {
      row.classList.toggle('on', row === to);
      if (row === to) row.setAttribute('aria-selected', 'true');
      else row.removeAttribute('aria-selected');
    }
    focus(this.rows);
    to?.scrollIntoView({ block: 'nearest' });
  }

  /** @param {{ id: string, field: string } | null} [cited] */
  point(cited = this.cited) {
    this.cited = cited;
    for (const row of all(this.rows, '.tr')) for (const one of all(row, '[data-field]')) point(one, row.dataset.market === cited?.id && one.dataset.field === cited.field);
  }

  /**
   * The row an answer led you to is seen whole, also when the window has been made lower. Whoever has rolled away from it is left
   * in peace. @param {number} [was] px, how high the rows were when it was seen
   */
  fit(was = this.high) {
    const { rows } = this;
    const { clientHeight: high, scrollTop } = rows;
    if (!high) return; // nobody sees them
    this.high = high;
    const row = this.cited && this.row(this.cited.id);
    if (!row) return;
    const [top, end] = [row.offsetTop - scrollTop, row.offsetTop + row.offsetHeight - scrollTop];
    if (top >= 0 && end <= was && end + AIR > high) rows.scrollTop += end + AIR - high;
  }

  /** By the numbers that can be seen. The past has each row where it stands now. */
  pick() {
    const right = this.wanted(this.markets);
    this.ids = this.host.like ? standing(this.host.like.ids, right) : right;
    this.isEarly = this.isBehind();
  }

  /** Whether other markets belong here, or in another order, by what is true than by what can be seen yet. */
  isBehind() {
    return !sameContent(this.wanted(this.markets), this.wanted(this.host.content.all('market')));
  }

  /** Somebody has asked for other rows, or for another order. @param {string} name */
  arrange(name) {
    this.pick();
    this.rearrange(name);
    this.rows.classList.add('quiet');
    focus(this.rows);
  }

  /**
   * The numbers have landed, and the rows are looked at once more. Those that don't belong here any more go, and new ones come in
   * where they belong. The others keep their places, unless they got them while a number was on its way. While a number is being
   * written, only a market that is gone goes. Wherever the keys are, they stay.
   */
  putRight() {
    const right = this.wanted(this.markets);
    let ids = standing(this.ids, this.editing ? right.filter((id) => this.ids.includes(id)) : right);
    if (this.isEarly && !this.editing && !this.isBehind()) {
      ids = right;
      this.isEarly = false;
    }
    if (sameContent(ids, this.ids)) return;
    this.ids = ids;
    this.rearrange('gone');
  }

  /** Rows that stay close up; new ones come when there is room. @param {string} name */
  rearrange(name) {
    const { ids } = this;
    if (ids.length && !ids.includes(this.chosen)) this.chosen = ids[0];
    const key = (row) => row.dataset.market ?? 'empty';
    const list = { box: this.rows, rows: '.tr, .empty', key };
    this.host.moves.rows.change(list, (row) => !ids.includes(key(row)), () => this.drawRows(), { name });
  }

  /** @param {string} which */
  show(which) {
    if (this.only === which) return;
    this.finish(true); // a press in a menu hasn't saved the number, and neither have the keys
    this.only = which;
    this.drawSums();
    this.arrange('filter');
  }

  /** Every market in sight, and this one chosen. @param {string} id @param {string} [field] the number an answer led to */
  goTo(id, field) {
    this.finish(true);
    if (this.only !== 'all') this.show('all');
    this.choose(id);
    if (!field) return;
    this.point({ id, field });
    this.fit(Infinity);
  }

  click(event) {
    const button = event.target.closest('button');
    if (!button || !this.host.press.counts(event, button)) return;
    if (button.dataset.only) this.show(button.dataset.only);
    if (button.dataset.sort) {
      this.finish(true);
      this.sort = sortBy(this.sort, button.dataset.sort);
      fill(this.head, headHtml(this.sort));
      this.arrange('sort');
    }
  }

  /** The first of the two may have brought what stands under the table, and then the second lands there. It is about the chosen one. @param {HTMLElement} target */
  twice(target) {
    const isUnder = target.closest('.rest') && this.presses[0] === this.chosen;
    const id = target.closest('[data-stock]') ? target.closest('.tr').dataset.market : isUnder && this.chosen;
    if (id) this.edit(id);
  }

  touch(event) {
    const row = event.target.closest('.tr');
    this.presses = [this.presses.at(-1), event.target.closest('[data-stock]') ? row.dataset.market : undefined];
    if (event.button || !this.ids.includes(row?.dataset.market) || event.target.closest('input')) return; // a row on its way out isn't there
    this.host.motion.pressed(`row ${row.dataset.market}`);
    this.choose(row.dataset.market);
  }

  key(event) {
    if (!keys(event).plain) return;
    if (this.editing) {
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      return this.finish(event.key === 'Enter');
    }
    if (event.key === 'Tab') return void this.rows.classList.remove('quiet');
    if (!event.target.closest('.rows')) return;
    const { ids } = this;
    const at = ids.indexOf(this.chosen);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: ids.length - 1 }[event.key];
    if (event.key === 'Enter') this.edit(this.chosen);
    else if (to === undefined || !ids.length) return;
    event.preventDefault();
    const next = ids[Math.max(0, Math.min(ids.length - 1, to ?? at))];
    if (next === this.chosen || event.key === 'Enter') return;
    this.host.motion.pressed(event.key);
    this.choose(next, true);
  }

  // ---------- writing a number ----------

  /** @param {string} id */
  edit(id) {
    if (id === this.editing) return; // a double-click in the field selects the number
    this.goTo(id);
    this.began = this.host.content.one('market', id);
    if (!this.began) return;
    this.editing = id;
    this.drawRows();
    const field = this.field();
    field.focus();
    field.select();
    // a press elsewhere in the work saves it before that press does what it was meant for
    this.stopHearing = onPress(this.host.document, this.elsewhere, true);
  }

  /** Somebody has deleted the market while a number was being written in it. */
  giveUp() {
    const { title } = this.began;
    this.finish(false);
    this.host.note(`${title} is gone, so your number was not saved`);
  }

  /** @param {boolean} save @param {boolean} [stay] save from the keys without leaving the number */
  finish(save, stay = false) {
    if (!this.editing) return;
    const digits = this.field().value.replace(/[０-９]/g, (digit) => digit.normalize('NFKC'));
    const written = parseInt(digits.replace(/[^\d]/g, ''), 10);
    if (!stay) {
      const isElsewhere = isWriting(this.host.document.activeElement) && this.host.document.activeElement !== this.field();
      this.editing = null;
      this.stopHearing();
      this.drawRows();
      this.putRight(); // what waited while it was being written
      if (!isElsewhere) focus(this.rows);
    }
    const market = this.began;
    const stock = Math.min(99999, written);
    if (!save || Number.isNaN(written) || stock === market.stock) return;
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
