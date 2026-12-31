import { breath } from './pages.js';

/** A hand on the line a new task is written on, and what the list says. */

export const TASKS = '.win[data-file="tasks"]';
export const LINE = `${TASKS} .tkn`;
export const FIELD = `${LINE} textarea`;
/** The list from the top, with the line for the next one where it stands. */
export const list = (b) => b.all(`${TASKS} [data-task]`).map((one) => (one.matches('.gl') ? `= ${one.textContent}` : one.querySelector('textarea') ? `| ${one.querySelector('textarea').value}` : one.querySelector('.tx').textContent));
export const row = (b, title) => b.all(`${TASKS} .tk1`).find((one) => one.querySelector('.tx').textContent === title);
export const owner = (b, title) => row(b, title)?.querySelector('.ow').textContent;
export const hasKeys = (b) => b.document.activeElement === b.one(FIELD);
export const write = (b, words) => {
  if (!b.has(FIELD)) b.click(LINE);
  b.document.writes(words);
};
export const add = (b, words) => (write(b, words), b.key('Enter'));
/** What has been saved. Never in the same breath as it was done, so nobody may say that nothing was before that has gone by. */
export const saved = async (place) => {
  await breath();
  return [...place.docs.values()].filter(({ type, title }) => type === 'task' && title).map(({ title }) => title).slice(7);
};
