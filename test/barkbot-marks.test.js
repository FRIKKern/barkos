import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WIN, ask, cites, go, restock, sit, stock } from './help/barkbot.js';

/** The figure that led to a file: marked in the answer, and where it stands. */

const PANE = `${WIN} .pane`;
const places = async () => {
  const b = await sit({ address: '#desk' });
  for (const id of ['markets', 'launch', 'tasks']) b.desk.windows.close(id);
  await b.rest();
  return b;
};

test('the number you press is marked in the answer and where it stands, also when the row is drawn again, until you go to another', async () => {
  const b = await places();
  const [orders, inStock] = ['orders', 'stock'].map((field) => cites(b, 'market').find(({ dataset }) => dataset.id === 'GB' && dataset.field === field));
  const inAnswer = (box = b.one(WIN)) => box.querySelectorAll('.cite').filter((one) => one.getAttribute('aria-current') === 'true');
  const inFile = (box = b.one(PANE)) => box.querySelectorAll('[data-field]').filter((one) => one.closest('.tr') && one.getAttribute('aria-current') === 'true').map((one) => `${one.closest('.tr').dataset.market} ${one.dataset.field}`);
  b.click(orders);
  assert.deepEqual([inAnswer().length, inAnswer()[0] === orders, inFile()], [1, true, ['GB orders']]);
  b.click(inStock);
  assert.deepEqual([inAnswer().length, inAnswer()[0] === inStock, inFile()], [1, true, ['GB stock']], 'one at a time');
  b.click(`${PANE} [data-sort="country"]`);
  restock(b, 7000);
  await b.rest();
  assert.deepEqual([inAnswer().length, inAnswer()[0] === inStock, inFile()], [1, true, ['GB stock']], 'in another order, and with another number');
  b.double(`${PANE} .tr[data-market="GB"] [data-stock]`);
  b.write(`${PANE} .cell input`, '7100');
  b.press('Enter');
  assert.deepEqual(inFile(), ['GB stock'], 'and when it has been written in');
  b.draw(24);
  assert.deepEqual([inAnswer(b.was('barkbot')).length, inFile(b.was('barkbot'))], [1, ['GB stock']], 'looking back');
  b.letGo();
  go(b, 'left');
  assert.equal(inAnswer().length, 0, 'it is of this conversation');
  go(b, 'unblock');
  assert.deepEqual(inAnswer().map(({ dataset }) => `${dataset.id} ${dataset.field}`), ['GB stock']);
  b.desk.windows.get('barkbot').work.tabs.work.sheet.choose('DE');
  assert.deepEqual(inFile(), []);
});

test('what Follow chat shows is marked in the same way, also in a conversation you have left', async () => {
  const b = await places();
  b.click(stock(b));
  b.click(`${WIN} .follow`);
  ask(b, 'What blocks the launch?');
  await b.rest();
  const marked = () => b.all(`${WIN} .cite`).filter((one) => one.getAttribute('aria-current') === 'true');
  const last = () => b.all(`${WIN} .barkbot`).at(-1);
  assert.deepEqual([marked().length, last().contains(marked()[0]), b.all(`${PANE} .tr [aria-current]`).length], [1, true, 1]);
  ask(b, 'What blocks the launch?');
  go(b, 'left');
  await b.rest();
  assert.equal(marked().length, 0);
  go(b, 'unblock');
  assert.deepEqual([marked().length, last().contains(marked()[0])], [1, true]);
});
