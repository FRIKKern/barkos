/** Faults in the table of markets. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const table = (plant) => [
  ...plant('table-numbers', 'store/pace.js', [
    ['the old number comes back after Enter', 'written ? new Map() : this.goals()', 'this.goals()'],
    ['Switzerland is a little short on its way out of customs', 'if (from && doc[field] && from', 'if (doc[field] && from'],
    ['Switzerland is a little short on its way back to customs', 'if (from && doc[field] && from', 'if (from && from'],
  ]),
  ...plant('table', 'apps/shared/stock.js', [['Switzerland has no gap', "const ready = standing({ stock, orders }) === 'ready';", "const ready = standing({ stock, orders }) !== 'short';"]]),
  ...plant('table', 'launch/markets.js', [
    ['what Germany has over helps the United Kingdom', 'covered: orders - gap', 'covered: Math.min(orders, add((market) => market.stock))'],
    ['what waits at customs is counted as missing', 'missing: gap - customs', 'missing: gap'],
    ['the table says two markets where the page says one', "const short = those(markets, 'short').length;", 'const short = waiting(markets).length;'],
  ]),
  ...plant('table', 'apps/sheets/sheet.js', [['a press somewhere else loses the number you wrote', '&& this.finish(true);', '&& this.finish(false);']]),
  ...plant('table-numbers', 'apps/sheets/sheet.js', [
    ['what waits at customs is never told', "'papers', ", ''],
  ]),
  ...plant('table-numbers', 'apps/sheets/number.js', [['a number you wrote counts up to itself', ', { written: true });', ');']]),
];
