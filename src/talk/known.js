import { costs } from '../launch/decision.js';
import { inText, missing, standing, waiting } from '../launch/markets.js';
import { capital, number } from '../launch/words.js';
import { cite, whereIs } from './cite.js';

/**
 * The questions that can be answered without BarkBot, from what stands on the desk. Pure functions of the content: an answer is
 * worked out as it is asked for, so none begins by saying something the table has stopped saying. A figure that can change is cited.
 *
 * @typedef {Pick<import('../desk/content.js').Content, 'all' | 'one'>} Content
 * @typedef {import('./contract.js').Part} Part
 * @typedef {{ asks(content: Content): string, others(content: Content): string[], answer(content: Content): Part[] }} Question `others`: the same question in other words
 */

const decisionIn = (content) => content.one('decision', 'february');

/** @param {Content} content @param {any} decision @param {string} field @param {boolean} [isBare] */
const decided = (content, decision, field, isBare) => cite(decision, field, isBare, content.one('file', whereIs(decision).file)?.title ?? 'The page');

/** In a line that has said which market. @returns {Part[]} */
const covers = (market) => [cite(market, 'stock', true), ' in stock for ', cite(market, 'orders', true), ' orders'];

/** @param {Content} content @returns {Part[]} */
function blocks(content) {
  const markets = content.all('market');
  const late = waiting(markets);
  const decision = decisionIn(content);
  const market = decision && content.one('market', decision.market);
  const why = (one) => (standing(one) === 'customs' ? ' waits for customs papers: ' : ' is short: ');
  const isOpen = market && decision.state === 'open';
  if (!markets.length) return ['There are no markets here, so I can’t say.'];
  const first = late.length ? `I look at the markets${decision ? ' and the decision' : ''}. This stands in the way.` : 'No market does. Every market has the stock it needs.';
  return [
    first,
    ...late.flatMap((one) => [`\n${capital(inText(one))}${why(one)}`, ...covers(one), '.']),
    ...(isOpen ? [`\nNot decided for ${inText(market)}: `, decided(content, decision, 'state'), '.'] : []),
  ];
}

/** @param {Content} content @returns {Part[]} */
function moving(content) {
  const decision = decisionIn(content);
  const market = decision && content.one('market', decision.market);
  if (!market) return ['I can’t work that out: the decision is gone, or the market it is about.'];
  const where = capital(inText(market));
  const isTold = decision.state === 'told';
  const isMoved = decision.state === 'moved';
  const isEnough = isMoved ? standing(market) === 'ready' : missing(market) <= decision.units;
  const why = costs(isEnough && !isTold);
  if (isMoved) return [`They are moved already. ${where} has `, ...covers(market), `. ${why}`];
  const enough = standing(market) === 'ready' ? 'It has enough without them' : isEnough ? 'That is enough' : 'That is not enough';
  return [`${where} has `, ...covers(market), ', and would get ', decided(content, decision, 'units', true), ` more. ${enough}. ${why}`, `\n${isTold ? 'Decided' : 'Not decided'}: `, decided(content, decision, 'state'), '.'];
}

/** @param {Content} content @returns {Part[]} */
function left(content) {
  const open = content.all('task').filter(({ state }) => state !== 'done');
  if (!open.length) return ['Nobody. Every task is done.'];
  const people = [...Map.groupBy(open, ({ who }) => content.one('person', who)?.short ?? 'Somebody')];
  return ['These tasks are still open.', ...people.flatMap(([name, tasks]) => [`\n${name}: `, ...tasks.flatMap((task, i) => [...(i ? [' '] : []), cite(task, 'state')])])];
}

/** @type {Question[]} */
const QUESTIONS = [
  { asks: () => 'What blocks the launch?', others: () => ['What still blocks the launch', 'What is blocking the launch', 'What’s blocking the launch'], answer: blocks },
  {
    asks: (content) => `What if we move the ${unitsIn(content)}units?`,
    others: (content) => ['What if we move the units', `What if we move ${unitsIn(content)}units`, 'What happens if we move the units', `What happens if we move the ${unitsIn(content)}units`],
    answer: moving,
  },
  { asks: () => 'Who has work left?', others: () => ['Who still has work left', 'Who has something left to do', 'Who still has something to do'], answer: left },
];

const unitsIn = (content) => (decisionIn(content) ? `${number(decisionIn(content).units)} ` : '');

/** Case, punctuation and spaces don't make it another question. Anything else does: half a likeness would answer what nobody asked. @param {string} words */
const plain = (words) => words.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

/** @param {Content} content */
export const offers = (content) => QUESTIONS.map(({ asks }) => asks(content));

/** @param {string} words @param {Content} content @returns {Part[]} */
export function answerTo(words, content) {
  const asked = plain(words);
  const known = QUESTIONS.find((one) => [one.asks(content), ...one.others(content)].some((way) => plain(way) === asked));
  if (known) return known.answer(content);
  return ['BarkBot isn’t connected to this desk yet, so I can’t answer that. From what stands here I can tell you what blocks the launch, what happens if we move the units, and who has work left.'];
}
