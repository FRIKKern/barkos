import { decisionWords } from '../launch/decision.js';
import { number } from '../launch/words.js';

/**
 * What an answer can cite: where on the desk it stands, and how its value is written. Pure functions of one thing from the content.
 *
 * @typedef {import('./contract.js').Cite} Cite
 * @typedef {import('../store/contract.js').Doc} Doc
 */

/** `file` and `at` are what the desk opens. */
const PLACES = {
  market: { file: 'markets', at: (id, field) => ({ row: id, field }) },
  task: { file: 'tasks', at: (id) => ({ task: id }) },
  decision: { file: 'launch', at: (id, field) => ({ para: 'what', field }) },
};
/** How a task stands. A decision is said in the words of its page, so that they can be found there. */
const STATES = { task: (doc) => (doc.state === 'done' ? 'Done' : 'Open'), decision: decisionWords };

/** Everything that can be cited. */
export const TYPES = Object.keys(PLACES);

/** @param {{ type: string, id: string, field?: string }} cite */
export const whereIs = ({ type, id, field }) => ({ file: PLACES[type].file, at: PLACES[type].at(id, field) });

/** @param {Doc} doc @param {string} field */
export const valueOf = (doc, field) => (field === 'state' ? STATES[doc.type](doc) : number(doc[field]));

/** `place`: a decision has no name of its own, and is called what the file is called that it opens. @param {Doc} doc @param {string} field @param {boolean} [isBare] @param {string} [place] @returns {Cite} */
export const cite = (doc, field, isBare = false, place = doc.title) => ({ type: doc.type, id: doc.id, field, place, said: valueOf(doc, field), isBare });
