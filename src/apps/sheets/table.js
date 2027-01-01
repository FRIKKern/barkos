import { hue } from '../../desk/people.js';
import { html, icon } from '../../html.js';
import { headline, standing, standingWord, sums, waiting } from '../../launch/markets.js';
import { count, number, percent } from '../../launch/words.js';
import { cover, fortnight, status } from '../shared/stock.js';

/** The markup of the table, and the order of its rows. */

const LINE = 168; // px to the 100 % line

/** @typedef {import('../../launch/markets.js').Market & { order: number }} Market */
/** @typedef {{ by: string, down: boolean }} Sort */

const COLUMNS = [
  { id: 'country', name: 'Market', of: (market) => market.title, words: true },
  { id: 'days', name: '14 days', of: (market) => market.days.at(-1) / market.orders },
  { id: 'orders', name: 'Pre-orders', of: (market) => market.orders, right: true },
  { id: 'stock', name: 'In stock', of: (market) => market.stock, right: true },
  { id: 'cover', name: 'Cover', of: (market) => market.stock / market.orders },
  { id: 'week', name: 'Ships', of: (market) => market.week, words: true },
  { id: 'owner', name: 'Owner', of: (market, names) => names(market.owner), words: true },
  { id: 'status', name: 'Status', of: (market) => ['ready', 'short', 'customs'].indexOf(standing(market)) },
];

/** @type {Sort} */
export const FIRST = { by: 'orders', down: true };

/** Pressed again, a column turns round. Words begin at the start of the alphabet, and numbers with the largest. @param {Sort} sort @param {string} by @returns {Sort} */
export function sortBy(sort, by) {
  if (sort.by === by) return { by, down: !sort.down };
  return { by, down: !COLUMNS.find((column) => column.id === by).words };
}

/** @param {Market[]} markets @param {Sort} sort @param {(id: string) => string} names */
export function inOrder(markets, { by, down }, names) {
  const { of } = COLUMNS.find((column) => column.id === by);
  const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [...markets].sort((a, b) => compare(of(a, names), of(b, names)) * (down ? -1 : 1) || a.order - b.order);
}

/** @param {Sort} sort */
export const headHtml = (sort) => {
  const heads = COLUMNS.map(({ id, name, right }) => {
    const on = sort.by === id;
    const arrow = on && icon(sort.down ? 'sort-down' : 'sort-up', 12);
    const line = id === 'cover' && html`<span class="hun n">100%</span>`;
    return html`<button class="th${right && ' r'}${on && ' on'}" data-press="none" data-sort="${id}">${right && arrow}${name}${line}${!right && arrow}</button>`;
  });
  return html`${heads}`;
};

/** Somebody has their cursor in this cell. @param {{ id: string, title: string } | undefined} somebody */
export const visitorHtml = (somebody) => (somebody ? html`<span class="who" data-person="${somebody.id}" style="--c:${hue(somebody.id)}"><b>${somebody.title[0]}</b></span>` : '');

/**
 * @param {Market} market
 * @param {{ chosen: boolean, editing: boolean, half?: string, owner: string, here?: { id: string, title: string } }} how `half`: what is half written in it. `here`: somebody has their cursor in this cell
 */
export function rowHtml(market, { chosen, editing, half, owner, here }) {
  const hot = standing(market) !== 'ready' && ' hot';
  const stock = editing
    ? html`<input inputmode="numeric" value="${half || market.stock}" aria-label="In stock, ${market.title}">`
    : html`<span data-stock-now data-field="stock">${number(market.stock)}</span>`;
  return html`<div class="row tr${hot}${chosen && ' on'}" role="row" data-market="${market.id}"${chosen && html` aria-selected="true"`}>
    <span class="co"><span class="code">${market.id}</span>${market.title}</span>${fortnight(market, 16)}<span class="n r" data-field="orders">${number(market.orders)}</span>
    <span class="n r cell" data-stock>${visitorHtml(here)}${stock}</span>${cover(market, LINE)}
    <span class="n q">Week ${market.week}</span><span class="q">${owner}</span>${status(market)}</div>`;
}

/** What a narrow table has no columns for, said about one market. Each stands here from the width where its column goes (apps.css). @param {Market} market @param {string} owner */
export const restHtml = (market, owner) => html`<p><b>${market.title}</b><span data-rest="status">${standingWord(standing(market))}</span><span>14 days</span>${fortnight(market, 16)}</p>
  <p><span data-rest="cover">Cover <b class="n">${percent(market.orders ? market.stock / market.orders : 0)}</b></span><span data-rest="week">Ships <b class="n">Week ${market.week}</b></span><span>Owner <b>${owner}</b></span></p>`;

/** @param {Market[]} markets none of which is shown */
export const emptyHtml = (markets) => html`<div class="empty">${markets.length ? 'Every market has the stock it needs' : 'There are no markets here'}</div>`;

/** The one thing the eye meets first: what is missing where a market is short. What stands at customs is said for itself. @param {Market[]} markets */
export function summary(markets) {
  const { orders, covered, missing, customs, spare } = sums(markets);
  const figure = missing || (waiting(markets).length ? customs : spare);
  const papers = missing && customs ? `${number(customs)} wait for customs · ` : '';
  const late = markets.filter((market) => standing(market) === 'customs').length;
  const more = papers && `, ${count(late)} more at customs`; // where there is no room for how many they wait for (apps.css)
  return { figure: number(figure), words: headline(markets), more, papers, covered: number(covered), orders: number(orders), share: percent(orders ? covered / orders : 0) };
}

export const summaryHtml = ({ figure, words, more, papers, covered, orders, share }) =>
  html`<span class="fig" data-figure>${figure}</span><span class="say" data-more="${more}">${words}</span><span class="grow"></span><span class="tot"><span data-papers>${papers}</span><b data-covered>${covered}</b> of ${orders} orders covered · <b data-share>${share}</b></span>`;
