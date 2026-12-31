/**
 * What each kind of thing must have before anybody can use it. Any member can write here with other tools than the desk,
 * and one thing that lacks something must not keep everybody's desk from opening.
 *
 * What can be shown without is given an empty value. A thing that lacks what makes it one, such as a market without orders,
 * is left out: a number of our own making would look like a true one.
 *
 * @typedef {import('../contract.js').Doc} Doc
 * @typedef {(value: any, doc: Doc) => any} Mend gives the value, another in its place, or NONE when nothing can stand there
 */

const NONE = Symbol('nothing can stand here');

const isText = (value) => typeof value === 'string';
const isNumber = (value) => Number.isFinite(value);
const isSaid = (value) => isText(value) && value.trim() !== '';

/** @returns {Mend} */
const or = (is, other) => (value) => (is(value) ? value : other);
const text = or(isText, '');
const name = or(isSaid, 'Without a name');
const no = or((value) => value === true, false);
const ids = (value) => (Array.isArray(value) ? value.filter(isSaid) : []);
const oneOf = (...words) => or((value) => words.includes(value), words[0]);
/** Not there at all, unless it is right. */
const maybe = (is) => or(is, undefined);

/** Without it, the thing is left out. */
const must = (is) => or(is, NONE);
const who = must(isSaid);
const which = must(isSaid);
const orders = must((value) => isNumber(value) && value > 0);
const days = must((value) => Array.isArray(value) && value.every((day) => isNumber(day) && day >= 0) && value.some(Boolean));

const place = maybe((at) => isSaid(at?.file) && [undefined, null].concat(isText(at.row) ? at.row : []).includes(at.row));
/** A decision that is made has the moment it was made. */
const decided = (state, { at }) => (['moved', 'told'].includes(state) && isSaid(at) ? state : 'open');

/** @type {Record<string, Record<string, Mend>>} */
export const NEEDS = {
  workspace: { title: name, date: text, time: text, here: ids, viewAs: ids },
  market: { order: maybe(isNumber), title: name, article: text, orders, stock: must(isNumber), price: text, week: or(isNumber, 0), owner: who, days, words: text },
  file: { order: maybe(isNumber), kind: must((kind) => ['sheet', 'page', 'picture', 'tasks'].includes(kind)), title: name, people: ids, about: maybe(isText), empty: maybe((value) => value === true), words: maybe(isText), saved: text, status: text },
  person: { order: maybe(isNumber), title: name, short: (value, { title }) => (isSaid(value) ? value : name(title).split(' ')[0]), role: text, doing: maybe(isText), at: place, words: maybe(isText), agent: maybe((value) => value === true), checked: or(isNumber, 0), user: maybe(isText) },
  task: { order: maybe(isNumber), title: name, who, state: oneOf('open', 'done', 'running') },
  decision: { units: or(isNumber, 0), market: text, task: text, state: decided, at: or(isSaid, null) },
  picture: { photo: text, approver: text, task: text, reminded: or(isSaid, null) },
  page: { title: text, lead: text, stand: text, heading: text, what: text, why: text },
  passage: { page: text, place: or(isNumber, 0), kind: oneOf('p', 'h2', 'h1'), from: text, text, gone: no },
  drawing: { order: maybe(isNumber), title: name },
  stroke: { drawing: which, place: or(isNumber, 0), by: text, ink: text, width: or(isNumber, 1), points: which, gone: no },
};

/** Some have no name, and Barkpark says that in more than one way. @param {Doc} doc */
const isNameless = ({ type, title }) => NEEDS[type] && !NEEDS[type].title && !title;

/**
 * A task somebody wrote and took back. Barkpark empties every field but the title, which it never lets go of once it has one, so
 * here the title goes with the rest. Then everybody sees that it is gone, and it can be had back: each field says that there is nothing in it,
 * for that is what whoever took it back left there. One that another tool made with only a title looks the same, and has never been shown: it is nobody’s.
 * @param {Doc} doc @returns {Doc | null} null when it is still there
 */
export function takenBack({ type, id, rev, who, state, order }) {
  return type === 'task' && [who, state, order].every((value) => value === null || value === undefined) ? { type, id, rev, title: null, who: null, state: null, order: null } : null;
}

/** @param {Doc} doc @returns {Doc | null} the thing as it can be shown, or null when it can't */
export function usable(doc) {
  const empty = takenBack(doc);
  if (empty) return empty;
  const fields = Object.entries(NEEDS[doc.type] ?? {}).map(([field, mend]) => [field, mend(doc[field], doc)]);
  if (fields.some(([, value]) => value === NONE)) return null;
  const mended = { ...doc, ...Object.fromEntries(fields) };
  for (const [field, value] of fields) if (value === undefined) delete mended[field];
  if (isNameless(mended)) delete mended.title;
  return mended;
}
