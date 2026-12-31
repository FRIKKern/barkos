import { takenBack } from './usable.js';

/**
 * What our things are called in Barkpark, and back.
 *
 * Every type gets "os" in front. Barkpark has types of its own called `task` and `page`, with rules we don't want: a
 * task there can only be closed by the one who has claimed it.
 *
 * @typedef {import('../contract.js').Doc} Doc
 * @typedef {import('../contract.js').Edit} Edit
 */

/** Names that mean something else to Barkpark: `status` there is whether a document is published. */
const AWAY = { status: 'status_' };
const HOME = Object.fromEntries(Object.entries(AWAY).map(([ours, theirs]) => [theirs, ours]));

const rename = (fields, names) => Object.fromEntries(Object.entries(fields).map(([field, value]) => [names[field] ?? field, value]));

/** @param {string} type */
export const typeThere = (type) => `os${type[0].toUpperCase()}${type.slice(1)}`;
/** @param {string} type */
export const typeHere = (type) => (/^os[A-Z]/.test(type) ? type[2].toLowerCase() + type.slice(3) : null);

/** @param {string} field */
export const fieldHere = (field) => HOME[field] ?? field;
/** @param {Record<string, any>} fields */
export const fieldsThere = (fields) => rename(fields, AWAY);

/** @param {Record<string, any>} there a document as Barkpark gives it @returns {Doc} */
export function docHere(there) {
  const fields = Object.fromEntries(Object.entries(there).filter(([field]) => !field.startsWith('_')));
  const doc = { ...rename(fields, HOME), type: typeHere(there._type), id: there._id, rev: there._rev };
  return takenBack(doc) ?? doc;
}

/**
 * What was done is a document too, saved together with what it did. That is how undo survives a reload, how the other
 * browser knows what happened, and how a change that is sent twice counts once.
 * What it did is kept as text, so Barkpark doesn't look for documents of its own in it.
 * @param {{ id: string, label: string, by: string, undoes: string | null }} sent @param {Edit[]} edits @param {Edit[]} back
 */
export const changeThere = ({ id, label, by, undoes }, edits, back) => ({
  _type: typeThere('change'),
  _id: id,
  title: label.slice(0, 255),
  by,
  undoes: undoes ?? '',
  edits: JSON.stringify({ edits, back }),
});

const isThing = (fields) => typeof fields === 'object' && fields !== null && !Array.isArray(fields);
const isEdit = (edit) =>
  isThing(edit) &&
  [edit.type, edit.id].every((name) => name && typeof name === 'string') &&
  [edit.set, edit.add].every((fields) => fields === undefined || isThing(fields)) &&
  Object.values(edit.add ?? {}).every(Number.isFinite);

/**
 * What a change did, or null if it can't be read. Any member can write to the document it is kept in, with other tools than
 * the desk, and one that is broken must not stop everybody else's work.
 * @param {Record<string, any>} there @returns {{ edits: Edit[], back: Edit[] } | null}
 */
export function editsOf(there) {
  try {
    const { edits, back } = JSON.parse(there.edits);
    return [edits, back].every((list) => Array.isArray(list) && list.every(isEdit)) ? { edits, back } : null;
  } catch {
    return null;
  }
}

/** @param {Record<string, any>} there @returns {Doc | null} null if it can't be read: then it is left out */
export function changeHere(there) {
  const did = editsOf(there);
  if (!did) return null;
  const { edits, back } = did;
  return { type: 'change', id: there._id, rev: there._rev, label: there.title, by: there.by, at: there._createdAt, undoes: there.undoes || null, undone: false, edits, back };
}
