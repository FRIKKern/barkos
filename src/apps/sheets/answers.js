import { big, cannot, dim, facts, go, tale, top } from '../../desk/answer.js';
import { html } from '../../html.js';
import { moveWords } from '../../launch/decision.js';
import { inText, missing, standing } from '../../launch/markets.js';
import { capital, number, percent } from '../../launch/words.js';
import { deciding } from '../shared/deciding.js';
import { fortnight, status, stockLine } from '../shared/stock.js';

/**
 * What the table offers in ⌘K: every market, whoever owns some, and the move that covers the United Kingdom.
 *
 * @typedef {import('../../desk/lines.js').Line} Line
 * @typedef {import('./table.js').Market} Market
 */

const FILE = 'markets';
const LINE = 219; // px to the 100 % line
const WHY = 'From February, as Nora recommends. Four days later in Spain and Poland.';

/** Geist's latin file has no ł, and a price is never broken in two. @param {string} price */
const inOnePiece = (price) => price.replace(/^(.+) zł$/, 'PLN $1').replaceAll(' ', '\u00a0');

/** @param {any} desk @returns {Line[]} */
export function lines(desk) {
  const { here } = desk;
  const people = here.areOthers ? here.people() : desk.others(desk.content.all('person').map((person) => person.id)).filter((person) => person.at);
  const file = desk.content.one('file', FILE);
  const deal = new Deal(desk);
  return [
    ...(file ? desk.content.all('market').map((market, i) => marketLine(desk, deal, file, market, i)) : []),
    ...people.map((person) => personLine(desk, person)),
    ...(file ? [desk.shareLine(file, 1)] : []),
    ...(deal.deciding.gone() ? [] : [deal.scoutLine(), deal.moveLine()]),
  ];
}

/** The 100 % line, and what stands at its two ends. @param {Market} market @param {number} plus units that could come @param {boolean} [waits] not said before the button is rested on */
function under(market, plus, waits = false) {
  const says = plus && !waits;
  const now = says ? `${number(market.stock)} becomes ${number(market.stock + plus)}` : `${number(market.stock)} in stock`;
  return html`${stockLine(market, LINE, { plus, waits })}<div class="cp"><span>${now}</span><span>${number(market.orders)}${says ? '' : ' ordered'}</span></div>`;
}

/** @param {any} desk @param {Deal} deal @returns {Line} */
function marketLine(desk, deal, file, market, i) {
  const short = market.orders - market.stock;
  const answer = () =>
    [
      top(market.title, status(market)),
      big(number(Math.abs(short)), short > 0 ? 'short' : 'to spare'),
      under(market, deal.comingTo(market), true),
      fortnight(market, 30),
      html`<div class="cp"><span>14 days</span><span>${number(market.days.at(-1))} today</span></div>`,
      facts([['Ships', `Week ${market.week}`], ['Price', inOnePiece(market.price)], ['Owner', desk.person(market.owner).title]]),
      deal.isAbout(market) ? deal.button(' here') : go(desk, 'enter', 'Show in the table', { soft: true }),
    ];
  return {
    group: 'Files',
    order: file.order + i / 100,
    title: file.title,
    about: `Sheets · row ${i + 1}, ${market.title}`,
    icon: 'table',
    words: `${market.id} ${market.words}`,
    first: i === 0,
    answer,
    enter: () => desk.open(FILE, { row: market.id }),
    acts: deal.acts,
  };
}

/** @returns {Line} */
function personLine(desk, person) {
  const { file, row } = person.at ?? {};
  const where = desk.content.one('file', file)?.title;
  return {
    group: 'People',
    order: person.order ?? 99,
    title: person.title,
    about: person.agent ? person.role : where ? `In ${where}` : 'Here now',
    person,
    words: person.words,
    first: true,
    answer: () => (person.agent ? agentAnswer(desk, person) : ownerAnswer(desk, person)),
    enter: file && (() => desk.open(file, row && { row })),
  };
}

function ownerAnswer(desk, person) {
  const markets = desk.content.all('market').filter((market) => market.owner === person.id);
  const file = desk.content.one('file', person.at?.file);
  const late = markets.filter((market) => standing(market) !== 'ready').length;
  const mine = markets.map((market) => html`<div${standing(market) !== 'ready' && html` class="hot"`}><span>${market.title}</span>${stockLine(market, 100)}</div>`);
  return [
    top(person.title, dim(person.role)),
    markets.length > 0 && big(markets.length, late ? `markets, ${late} not ready` : 'markets, all ready'),
    html`<div class="mine">${mine}</div>`,
    file && facts([['Now in', file.title]]),
    file && go(desk, 'enter', `Go to ${person.short}`, { soft: true }),
  ];
}

function agentAnswer(desk, person) {
  const file = desk.content.one('file', person.at?.file);
  return [
    top(person.title, dim(person.role)),
    tale('Works out what you ask about, from the numbers in the table. Between your questions nothing is running.'),
    file && go(desk, 'enter', `Open ${file.title}`, { soft: true }),
  ];
}

/** What can be asked and done about the one decision. */
class Deal {
  constructor(desk) {
    this.desk = desk;
    this.deciding = deciding(desk);
    this.acts = {
      move: (button) => this.deciding.move(button, { show: true }),
      'move-back': () => this.deciding.moveBack(),
    };
  }

  isAbout(market) {
    return this.deciding.market()?.id === market.id;
  }

  /** Units that would come to a market. */
  comingTo(market) {
    return this.isAbout(market) && !this.deciding.isMoved() ? this.deciding.decision().units : 0;
  }

  /** The decision, as far as whoever looks may take it. @param {string} [where] */
  button(where = '') {
    const { isMoved, isMine, decision } = this.deciding;
    const words = isMoved() ? 'Undo the move' : `${moveWords(decision())}${where}`;
    if (!isMine()) return cannot(words, `${this.desk.person(this.desk.who()).short} can see this, but not decide it.`);
    return isMoved() ? go(this.desk, 'move-back', words, { soft: true }) : go(this.desk, 'move', words, { why: WHY });
  }

  /** @returns {Line} */
  scoutLine() {
    const person = this.desk.person('scout');
    return { group: 'Actions', order: 0, title: 'Ask Scout about UK stock', about: 'Answers in the open sheet', person, words: 'uk', answer: () => this.scoutSays(), enter: this.deciding.ask, acts: this.acts };
  }

  scoutSays() {
    const { market, decision, isMoved } = this.deciding;
    const gap = market().orders - market().stock;
    const { units } = decision();
    const where = capital(inText(market()));
    const head = top('Scout', dim('Agent'));
    if (isMoved()) return [head, big(number(-gap), 'to spare'), under(market(), 0), tale(`${where} has the stock it needs. The February batch is used up.`), this.button()];
    const enough = units >= gap;
    const rest = `${number(Math.abs(units - gap))}${enough ? ' are left over.' : ' are still missing.'}`;
    return [
      head,
      big(enough ? 'Yes' : 'No', enough ? 'it is enough' : 'not quite'),
      under(market(), units),
      tale(html`${where} needs <b>${number(missing(market()))}</b> more. The February batch has <b>${number(units)}</b>, so ${rest}`),
      this.button(),
    ];
  }

  /** @returns {Line} */
  moveLine() {
    const { isMoved, move, ask } = this.deciding;
    const line = { group: 'Actions', order: 2, title: 'Move units between markets…', about: 'Sheets', icon: 'chevron-up-down', words: 'uk', answer: () => this.moveSays(), acts: this.acts };
    return isMoved() ? { ...line, enter: ask } : { ...line, presses: true, enter: (button) => move(button, { show: true }) };
  }

  moveSays() {
    const { market, decision, isMoved } = this.deciding;
    const { stock, orders, week } = market();
    const { units } = decision();
    const covered = isMoved() ? percent(stock / orders) : `${percent(stock / orders)} becomes ${percent((stock + units) / orders)}`;
    return [
      top(isMoved() ? `Moved to ${inText(market())}` : `To ${inText(market())}`, status(market())),
      big(number(units), 'units'),
      under(market(), isMoved() ? 0 : units),
      facts([['Cover', covered], ['Ships', `Week ${week}`]]),
      this.button(),
    ];
  }
}
