import { capital, number } from '../../launch/words.js';
import { inText } from '../../launch/markets.js';
import { fill, html } from '../../html.js';

/**
 * Numbers that are half written. Every digit is kept in this browser as it comes, so a page that is loaded again, or closed, loses none.
 *
 * What was left like that is never put into the table by itself. The field opens with it, and a line under the table says that it isn't
 * saved and what is there now, for somebody may have changed it meanwhile. Enter or a button uses it, and Esc or the other button lets it
 * go. A press somewhere else decides nothing: the field closes, and the line stays.
 *
 * @typedef {{ words: string, title: string, at: number, was: number, isLeft?: boolean }} Half `title`: what the market is called, if it is gone when you are back. `was`: what the table said when the writing began. `isLeft`: by a page that is gone
 */

const MOST = 99999;

/** The number somebody has written, or NaN. @param {string} words */
export const asStock = (words) => Math.min(MOST, parseInt(words.replace(/[０-９]/g, (digit) => digit.normalize('NFKC')).replace(/[^\d]/g, ''), 10));

/** What outlives the window. @param {any} host */
function find(host) {
  const drafts = host.writing.half('number');
  /** @type {Map<string, Half>} */
  const all = new Map();
  const kept = { all, drafts, show() {}, save() {} };
  drafts.find(({ numbers }) => {
    for (const [id, half] of numbers) if (!(all.get(id)?.at > half.at)) all.set(id, { ...half, isLeft: true }); // two tabs were left: the last one written counts
    keep(kept);
    kept.show();
  });
  return kept;
}

/** Only what is a number, and another one than there was. */
function keep({ all, drafts }) {
  const numbers = [...all].filter(([, { words }]) => words);
  drafts.write(numbers.length ? { numbers } : null);
}

export class Halves {
  /** @param {any} host @param {HTMLElement} element where it is said what isn't saved @param {() => void} show something was left here */
  constructor(host, element, show) {
    Object.assign(this, { host, element });
    this.kept = host.lasting('half numbers', () => find(host));
    this.kept.show = show;
    this.said = '';
  }

  /** @param {string | null} id */
  of(id) {
    return this.kept.all.get(id);
  }

  /** Every digit, at once. @param {import('./table.js').Market} market @param {string} words */
  note(market, words) {
    const stock = asStock(words);
    const isAnother = !Number.isNaN(stock) && stock !== market.stock;
    this.kept.all.set(market.id, { ...this.of(market.id), words: isAnother ? words : '', title: market.title, at: Date.now(), was: this.of(market.id)?.was ?? market.stock });
    keep(this.kept);
    this.draw(market.id);
  }

  /** It is saved, or let go. @param {string} id */
  drop(id) {
    if (!this.kept.all.delete(id)) return;
    keep(this.kept);
    this.draw();
  }

  /** The last one that was left, whose market is still there. If a market is gone, that is said, and its number goes. @returns {string | undefined} */
  left() {
    const { content, note } = this.host;
    for (const [id, { title, words, isLeft }] of this.kept.all) {
      const market = content.one('market', id);
      if (!isLeft || (market && asStock(words) !== market.stock)) continue;
      this.drop(id); // or somebody has saved the same number meanwhile
      if (words && !market) note(`${title} is gone, so ${number(asStock(words))} was not saved`);
    }
    return [...this.kept.all].findLast(([, { isLeft }]) => isLeft)?.[0];
  }

  /** @param {string | null} [writing] the market whose number is being written */
  draw(writing = null) {
    const id = this.of(writing)?.isLeft ? writing : this.left();
    const market = id && this.host.content.one('market', id);
    const { words = '', was } = this.of(id) ?? {};
    const now = market && number(market.stock);
    const says = market && (was === market.stock ? `still says ${now}` : `is ${now} now`);
    const mine = words && number(asStock(words));
    const inside = market ? html`<p role="status">${words && `${mine} is not saved. `}${capital(inText(market))} ${says}.</p><button class="bt" data-half="drop" data-id="${id}">Keep ${now}</button>${words && html`<button class="bt" data-half="use" data-id="${id}">Use ${mine}</button>`}` : html``;
    if (inside.text === this.said) return; // the keys may be on a button
    this.said = inside.text;
    fill(this.element, inside);
  }
}
