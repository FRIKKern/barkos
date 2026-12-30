import { onTopOf } from '../store/edits.js';
import { inText, standing } from './markets.js';
import { number } from './words.js';

/**
 * The one decision of the launch: move the February batch, or tell customers that some orders come later.
 * It touches three things, the market, the decision and a task, and is one change.
 *
 * `at` is the moment it was made, down to a millionth of a second, also when it is opened again. Two people who decide the
 * same thing at once have then not written the same, so the second is told, and the units are moved once.
 *
 * @typedef {{ id: string, units: number, market: string, task: string, state: 'open' | 'moved' | 'told', at: string | null }} Decision
 * @typedef {import('./markets.js').Market} Market
 * @typedef {import('../store/contract.js').Doc} Doc
 * @typedef {import('../store/contract.js').Change} Change
 * @typedef {{ decision: Doc & Decision, task?: Doc }} Seen the two as they stand in front of whoever decides
 */

/** @param {Decision} decision */
export const moveWords = ({ units }) => `Move ${number(units)} units`;

/** What is decided, or is to be, in the words the page has for it until somebody writes others there. @param {Decision} decision */
export const decisionWords = (decision) => ({ moved: `We moved ${number(decision.units)} units`, told: 'We tell customers' })[decision.state] ?? moveWords(decision);

/** The decision and its task always go together. @param {Seen} seen @param {Decision['state']} state @param {string} at */
const decide = ({ decision, task }, state, at) => [onTopOf(decision, { state, at }), ...(task ? [onTopOf(task, { state: state === 'open' ? 'open' : 'done' })] : [])];

/** @param {Decision} decision @param {number} units */
const stock = ({ market }, units) => ({ type: 'market', id: market, add: { stock: units } });

/** @param {Seen} seen @param {string} at @returns {Change} */
export const move = (seen, at) => ({ label: moveWords(seen.decision), edits: [stock(seen.decision, seen.decision.units), ...decide(seen, 'moved', at)] });

/** @param {Seen} seen @param {string} at @returns {Change} */
export const moveBack = (seen, at) => ({ label: `Take ${number(seen.decision.units)} units back`, edits: [stock(seen.decision, -seen.decision.units), ...decide(seen, 'open', at)] });

/** @param {Seen} seen @param {string} at @returns {Change} */
export const tell = (seen, at) => ({ label: 'Tell customers', edits: decide(seen, 'told', at) });

/** @param {Seen} seen @param {string} at @returns {Change} */
export const untell = (seen, at) => ({ label: 'Open the decision again', edits: decide(seen, 'open', at) });

/** What it costs to move the units. @param {boolean} isEnough whether every order has a unit then. If not, some customers wait all the same */
export const costs = (isEnough) => `It costs four days in Spain and Poland${isEnough ? ', and no customer is told a new date' : ''}.`;

/**
 * The sentences on the page that speak about the decision.
 * @param {Decision} decision @param {Market} [market] it may have been deleted since, and what was decided stands
 * @param {{ heading: string, what: string, why: string }} written what the page says while it is open
 */
export function story(decision, market, { heading, what, why }) {
  const where = (word) => (market ? ` ${word} ${inText(market)}` : '');
  if (decision.state === 'told')
    return {
      heading: 'What we decided',
      what: `${decisionWords(decision)}${where('in')} that some orders ship in week 6.`,
      why: `The ${number(decision.units)} units of the February batch stay where they are, and Spain and Poland keep their dates.`,
    };
  if (decision.state === 'moved')
    return {
      heading: 'What we decided',
      what: `${decisionWords(decision)} from the February batch${where('to')}.`,
      why: costs(Boolean(market) && standing(market) === 'ready'),
    };
  return { heading, what, why };
}
