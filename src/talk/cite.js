import { number } from '../launch/words.js';

/**
 * What an answer can cite: where on the desk it stands, and how its value is written. Pure functions of one thing from the content.
 *
 * @typedef {import('./contract.js').Cite} Cite
 * @typedef {import('../store/contract.js').Doc} Doc
 */

/** `file` and `at` are what the desk opens. A decision has no name of its own, and is written in a paragraph of the launch. */
const PLACES = {
  market: { file: 'markets', at: (id, field) => ({ row: id, field }), name: ({ title }) => title },
  task: { file: 'tasks', at: (id) => ({ task: id }), name: ({ title }) => title },
  decision: { file: 'launch', at: (id, field) => ({ para: 'what', field }), name: () => 'February batch' },
};
const STATES = { open: 'Open', done: 'Done', moved: 'Moved', told: 'Customers told' };

/** Everything that can be cited. */
export const TYPES = Object.keys(PLACES);

/** @param {{ type: string, id: string, field?: string }} cite */
export const whereIs = ({ type, id, field }) => ({ file: PLACES[type].file, at: PLACES[type].at(id, field) });

/** @param {Doc} doc @param {string} field */
export const valueOf = (doc, field) => (field === 'state' ? (STATES[doc.state] ?? 'Open') : number(doc[field]));

/** @param {Doc} doc @param {string} field @param {boolean} [isBare] @returns {Cite} */
export const cite = (doc, field, isBare = false) => ({ type: doc.type, id: doc.id, field, place: PLACES[doc.type].name(doc), said: valueOf(doc, field), isBare });
