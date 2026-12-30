import { onTopOf } from '../../src/store/edits.js';

/** The table of markets, and what somebody does in it. */

export const codes = (b) => b.all('.tr').map((row) => row.dataset.market).join(' ');
export const row = (b, id) => b.one(`.tr[data-market="${id}"]`);
export const cell = (b, id = 'GB') => row(b, id).querySelector('[data-stock]');
export const chosen = (b) => b.all('.tr.on').map((one) => one.dataset.market).join();
export const writes = (b, id, number) => {
  b.double(cell(b, id));
  b.write('.rows input', number);
};
export const change = (b, id, number, key = 'Enter') => {
  writes(b, id, number);
  b.key(key);
};
/** From the keyboard, and nothing has moved yet. */
export const press = (b, words) => b.fire(b.button(words, '.seg button, .th'), 'click', { detail: 0 });
/** Somebody else changes a number, and it is on its way here. */
export const starts = (b, id, stock) => {
  b.store.commit({ label: 'Theirs', edits: [onTopOf(b.desk.content.one('market', id), { stock })] });
  b.run(60);
};
/** And it lands. */
export const comes = (b, id, stock) => {
  starts(b, id, stock);
  b.settle();
};
export const stocks = (b) => codes(b).split(' ').map((id) => b.desk.content.one('market', id).stock);
