import { missing, missingText, standing, standingWord } from '../../launch/markets.js';
import { number, percent } from '../../launch/words.js';
import { all, become, say } from '../../desk/dom.js';
import { draw, html } from '../../html.js';

/**
 * How it stands with a market, drawn in one way everywhere: in the table, on the page and in ⌘K.
 *
 * The 100 % line: a bar of what there is, and a hairline at what is ordered. The hairline is lighter than the bar, so the
 * gap is what you see. Bar and gap are drawn at full length and scaled, so they can move without anything being laid out
 * again.
 *
 * @typedef {import('../../launch/markets.js').Market} Market
 */

/** The bar may go a little past the line. */
const FULL = 1.07;

const short = (n) => n.toFixed(4).replace(/\.?0+$/, '');
const length = (have, orders) => Math.max(0, Math.min(FULL, have / orders));
const px = (n) => `${n.toFixed(1)}px`;

/**
 * @param {Market} market
 * @param {number} width px from the start to the 100 % line
 * @param {{ plus?: number, waits?: boolean }} [more] units that could come in; `waits`: shown only when the button is rested on
 */
export function stockLine({ stock, orders }, width, { plus = 0, waits = false } = {}) {
  const ready = standing({ stock, orders }) === 'ready';
  const have = length(stock, orders);
  const gap = !ready && html`<span class="gap" style="width:${width}px;transform:scaleX(${short(Math.max(0, 1 - have))})"></span>`;
  const bar = html`<span class="b${!ready && ' low'}" style="width:${px(width * FULL)};transform:scaleX(${short(have / FULL)})"></span>`;
  const coming = plus > 0 && html`<span class="b plus${waits && ' waits'}" style="left:${px(have * width)};width:${px((length(stock + plus, orders) - have) * width)}"></span>`;
  return html`<span class="tk" style="width:${Math.ceil(width * FULL)}px" data-line="${width}">${gap}${bar}${coming}<span class="m" style="left:${width}px"></span></span>`;
}

/** The line and its percent. @param {Market} market @param {number} width */
export const cover = (market, width) => html`<span class="cv">${stockLine(market, width)}<span class="n" data-percent>${percent(market.stock / market.orders)}</span></span>`;

/** @param {Market} market */
export const status = (market) => html`<span class="st ${standing(market)}"><u></u>${standingWord(standing(market))}</span>`;

/** Fourteen days of orders. @param {Market} market @param {number} height */
export function fortnight({ days }, height) {
  const most = Math.max(...days);
  const day = (orders, i) => html`<i${i === days.length - 1 && html` class="z"`} style="height:${Math.max(1, Math.round((orders / most) * height * 2) / 2)}px"></i>`;
  return html`<span class="sp" data-spark>${days.map(day)}</span>`;
}

/** The markets that stand in another way when the amounts have landed. @param {Market[]} seen @param {Market[]} truth */
export const turning = (seen, truth) => {
  const now = new Map(truth.map((market) => [market.id, standing(market)]));
  return seen.filter(({ id, ...market }) => now.has(id) && now.get(id) !== standing(market));
};

/** Every word in a row that says how its market stands. @param {HTMLElement} row */
export const wordsOf = (row) => all(row, '.co, [data-percent], [data-missing], .st');

/**
 * Lets a row follow its market. Everything that says how it stands turns in the same frame.
 * @param {HTMLElement} row @param {Market} market @param {import('../../motion/moves.js').Moves} moves
 */
export function followStock(row, market, moves) {
  const { stock, orders } = market;
  const state = standing(market);
  const bar = /** @type {HTMLElement} */ (row.querySelector('.b'));
  const waits = state !== 'ready';
  bar.style.transform = `scaleX(${short(length(stock, orders) / FULL)})`;
  if (bar.classList.contains('low') !== waits) bar.classList.add('turns');
  bar.classList.toggle('low', waits);
  row.classList.toggle('hot', waits);
  let gap = /** @type {HTMLElement | null} */ (row.querySelector('.gap'));
  if (gap && !waits) gap.remove();
  if (waits) {
    if (!gap) {
      gap = row.ownerDocument.createElement('span');
      gap.className = 'gap';
      gap.style.width = `${row.querySelector('.tk').getAttribute('data-line')}px`;
      bar.parentNode.insertBefore(gap, bar);
    }
    gap.style.transform = `scaleX(${short(missing(market) / orders)})`;
  }
  say(row.querySelector('[data-percent]'), percent(stock / orders));
  say(row.querySelector('[data-stock-now]'), number(stock));
  say(row.querySelector('[data-missing]'), missingText(market));
  const word = /** @type {HTMLElement} */ (row.querySelector('.st'));
  if (word.classList.contains(state)) return;
  become(word, draw(row.ownerDocument, status(market)));
  moves.turned(wordsOf(row));
}
