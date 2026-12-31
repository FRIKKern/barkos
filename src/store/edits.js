import { keyOf } from './contract.js';

/**
 * Values put on top of what the person had in front of them when they began. If somebody else has changed the same since,
 * the store says no and shows both, so nobody's work is written over in silence.
 *
 * `saw` is what stood there. If exactly that stands there when the store says no, nobody else has been there: it was the
 * person's own change of a moment ago, which has got its version since. The desk keeps it for itself (see desk/clash.js).
 * @param {Doc} doc as they saw it @param {Record<string, any>} set @returns {Edit & { saw: Record<string, any> }}
 */
export const onTopOf = (doc, set) => ({ type: doc.type, id: doc.id, rev: doc.rev, set, saw: Object.fromEntries(Object.keys(set).map((field) => [field, doc[field] ?? null])) });

/**
 * What an edit does to the things it touches. The place and the screen use the same arithmetic, so what a person sees at
 * once is what will be saved.
 *
 * @typedef {import('./contract.js').Doc} Doc
 * @typedef {import('./contract.js').Edit} Edit
 */

/**
 * @param {Map<string, Doc>} docs is changed: the touched things become new objects
 * @param {Edit[]} edits
 * @returns {Edit[]} what would put them back
 */
export function applyEdits(docs, edits) {
  const back = [];
  for (const { type, id, set = {}, add = {} } of edits) {
    const key = keyOf({ type, id });
    const doc = docs.get(key) ?? { type, id };
    const counted = Object.fromEntries(Object.entries(add).map(([field, more]) => [field, (doc[field] ?? 0) + more]));
    const before = Object.fromEntries(Object.keys(set).map((field) => [field, doc[field] ?? null]));
    const less = Object.fromEntries(Object.entries(add).map(([field, more]) => [field, -more]));
    docs.set(key, { ...doc, ...set, ...counted });
    back.unshift({ type, id, set: before, add: less });
  }
  return back;
}

/**
 * What somebody made and then took back. Nothing is ever deleted, so it is still there, with nothing in it: whoever took it back can
 * have it again, and nobody else sees it.
 * @param {Doc} doc
 */
export function isNothing({ type, id, rev, ...fields }) {
  const values = Object.values(fields);
  return values.length > 0 && values.every((value) => value === null);
}

/**
 * The answer to a question, from everything there is.
 * @param {Map<string, Doc>} docs @param {import('./contract.js').Query} query
 */
export function answer(docs, { type, id }) {
  const isThere = (doc) => doc && !isNothing(doc);
  if (id !== undefined) return [docs.get(keyOf({ type, id }))].find(isThere) ?? null;
  return [...docs.values()].filter((doc) => doc.type === type && isThere(doc)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Whether a person would see any difference. The version is the store's own business. @param {any} a @param {any} b */
export function sameContent(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((one, i) => sameContent(one, b[i]));
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const fields = new Set([...Object.keys(a), ...Object.keys(b)]);
  fields.delete('rev');
  return [...fields].every((field) => sameContent(a[field], b[field]));
}
