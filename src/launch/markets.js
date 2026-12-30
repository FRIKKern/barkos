import { capital, count, list, number } from './words.js';

/**
 * What the markets of a launch say. Pure functions of the numbers, so a sentence never says something the table has
 * stopped saying.
 *
 * @typedef {object} Market
 * @property {string} id
 * @property {string} title the country
 * @property {string} [article] "the", where the language wants it
 * @property {number} orders
 * @property {number} stock
 * @property {number} week
 * @property {string} price
 * @property {string} owner
 * @property {number[]} days
 * @typedef {'ready' | 'short' | 'customs'} Standing
 */

const WORD = { ready: 'Ready', short: 'Short', customs: 'Customs' };

/** @param {Pick<Market, 'stock' | 'orders'>} market @returns {Standing} */
export function standing({ stock, orders }) {
  if (stock === 0) return 'customs';
  return stock < orders ? 'short' : 'ready';
}

/** @param {Standing} state */
export const standingWord = (state) => WORD[state];

/** @param {Market[]} markets @param {Standing} state */
const those = (markets, state) => markets.filter((market) => standing(market) === state);

/** @param {Market[]} markets */
export const waiting = (markets) => markets.filter((market) => standing(market) !== 'ready');

/** @param {Market} market */
export const missing = ({ orders, stock }) => Math.max(0, orders - stock);

/** "493 units", or nothing when nothing is missing: "0 units" is never said. @param {Market} market */
export const missingText = (market) => (standing(market) === 'ready' ? '' : `${number(missing(market))} units`);

/** @param {Market} market */
export const inText = ({ article, title }) => (article ? `${article} ${title}` : title);

/**
 * Covered: orders that have a unit in their own market. What Germany has over does not help the United Kingdom.
 * The rest are missing a unit, or wait for one that stands at customs. The three are all the orders there are.
 * @param {Market[]} markets
 */
export function sums(markets) {
  const add = (of, some = markets) => some.reduce((sum, market) => sum + of(market), 0);
  const orders = add((market) => market.orders);
  const gap = add(missing);
  const customs = add(missing, those(markets, 'customs'));
  return { orders, covered: orders - gap, missing: gap - customs, customs, spare: Math.max(0, add((market) => market.stock) - orders) };
}

/** What stands beside the one large figure. @param {Market[]} markets */
export function headline(markets) {
  if (!markets.length) return 'markets';
  const short = those(markets, 'short').length;
  if (short) return `units missing in ${count(short)} ${short > 1 ? 'markets' : 'market'}`;
  return waiting(markets).length ? 'orders wait for customs papers' : 'units to spare, every market is ready';
}

/** @param {Market[]} markets */
export const notReady = (markets) => (waiting(markets).length ? `${waiting(markets).length} not ready` : markets.length ? 'All ready' : 'No markets');

/** "Eleven of fourteen markets have the stock they need. …" @param {Market[]} markets */
export function howItStands(markets) {
  if (!markets.length) return 'There are no markets here.';
  const sentence = (state, end) => {
    const names = those(markets, state).map(inText);
    return names.length ? [`${list(names)} ${names.length > 1 ? 'are' : 'is'} ${end}`] : [];
  };
  const rest = [...sentence('short', 'short'), ...sentence('customs', 'waiting for customs papers')];
  if (!rest.length) return `All ${count(markets.length)} markets have the stock they need.`;
  const ready = markets.length - waiting(markets).length;
  const have = ready === 1 ? 'has the stock it needs' : 'have the stock they need';
  return `${capital(count(ready))} of ${count(markets.length)} markets ${have}. ${capital(rest.join(', and '))}.`;
}
