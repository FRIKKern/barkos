// What the tests of a store share: the content they begin with, what people do to it, and eyes to see it with.

import assert from 'node:assert/strict';

/** What a market can't be shown without. */
const MARKET = { type: 'market', orders: 5000, owner: 'nora', days: [1, 2, 3] };
/** The content every world begins with. No document's stock may go below zero. */
export const START = [
  { ...MARKET, id: 'GB', title: 'United Kingdom', order: 2, stock: 6200, week: 4, note: 'Short' },
  { ...MARKET, id: 'DE', title: 'Germany', order: 1, stock: 9800, week: 3, note: '' },
  { ...MARKET, id: 'ES', title: 'Spain', order: 3, stock: 2300, week: 4, note: '' },
];

const PATIENCE = 4000;

/** Moves units from one market to another: one change, two documents. */
export const move = (from, to, units) => ({
  label: `Move ${units} units`,
  edits: [{ type: 'market', id: from, add: { stock: -units } }, { type: 'market', id: to, add: { stock: units } }],
});
/** Puts values in a market, on top of what the store shows of it. @param {any} store */
export function put(store, id, fields, label = 'Change it') {
  let rev;
  store.watch({ type: 'market', id }, ({ value }) => (rev ??= value?.rev))();
  return store.commit({ label, edits: [{ type: 'market', id, rev, set: fields }] });
}
export const write = (store, id, note) => put(store, id, { note }, 'Write a note');

/** Watches a store and remembers everything it was told. */
export function look(store, query = { type: 'market' }) {
  const seen = [];
  const stop = store.watch(query, (news) => seen.push(structuredClone(news)));
  return { seen, stop, get news() { return seen.at(-1); }, get value() { return seen.at(-1)?.value; } };
}
export const market = (screen, id) => screen.value?.find((doc) => doc.id === id);
export const stock = (screen, id) => market(screen, id)?.stock;

/** Waits until something is true, and says what never came if it isn't. */
export async function until(check, what) {
  const end = Date.now() + PATIENCE;
  while (!check()) {
    if (Date.now() > end) assert.fail(`Waited ${PATIENCE / 1000} s, and never saw: ${what}`);
    await new Promise((go) => setTimeout(go, 5));
  }
}
/** Long enough for something that shouldn't come to come. */
export const quiet = () => new Promise((go) => setTimeout(go, 120));

/** The refusal of a commit, or a failed test if it was let through. */
export async function refusal(commit) {
  const no = await commit.done.then(() => null, (error) => error);
  assert.ok(no, 'the change was let through');
  assert.match(no.say, /^[A-ZÆØÅ].{8,}[.?]$/, `not a sentence for a person: ${no.say}`);
  assert.doesNotMatch(no.say, /\b(rev|40\d|412|422|null|undefined|conflict|precondition)\b/i);
  return no;
}
