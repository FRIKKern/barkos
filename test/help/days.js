import { typeThere } from '../../src/store/barkpark/shape.js';
import { DAY } from '../stand-in/browser.js';
import { Pen } from '../stand-in/pen.js';
import { says, takesTheClock } from './hand.js';
import { comeIn, lend, until } from './lent.js';

/**
 * A Barkpark that has a yesterday, and a hand that looks back on it. The Barkpark is a stand-in.
 * There are 24 px from stop to stop. The first is how it stood after the last thing done, so one change has two.
 */

export const ONE = 86_400_000; // ms in a day
export const HOUR = ONE / 24;
export const MIDNIGHT = new Date(DAY).setHours(0, 0, 0, 0);
export const goesTo = (barkpark, time) => (barkpark.store.clock = () => time);
export const tool = (barkpark, ...mutations) => barkpark.announce(barkpark.store.apply(mutations).events);
export const questions = (barkpark) => barkpark.asked.filter(([, path]) => path.includes('/history/')).length;

/** Kelvin was put in two days ago, `yesterday` was yesterday, and now it is today. */
export async function lent(yesterday = async () => {}) {
  const barkpark = await lend({ empty: true });
  goesTo(barkpark, DAY - 2 * ONE);
  await barkpark.fill();
  goesTo(barkpark, DAY - ONE);
  await yesterday(barkpark);
  goesTo(barkpark, DAY);
  return barkpark;
}

/** The windows that are looked at, open, and a hand for the clock. */
export function atWork(b) {
  for (const file of ['markets', 'files']) b.desk.open(file);
  b.settle();
  return Object.assign(takesTheClock(b), { pen: new Pen(b) });
}
export const sit = async (barkpark, id) => atWork(await comeIn(barkpark, id, { address: '#write' }));

/** Until everything is saved, and everybody has heard of it. */
export async function rest(barkpark, ...desks) {
  const hasAll = ({ store }) => store.state === 'live' && [...store.said.values()].filter(({ type }) => type === 'change').length === barkpark.store.list('osChange').length;
  await until(desks[0], () => (desks.slice(1).forEach((b) => b.frame()), desks.every(hasAll)), 'everybody has heard all of it');
  desks.forEach((b) => b.settle());
}

/** The hand comes to the clock, and Barkpark says how the day began. */
export async function asks(b) {
  b.comes();
  await until(b, () => b.store.began, 'Barkpark has told how the day began');
}
/** The hand comes again, and Barkpark is asked anew, for another tool has written. */
export async function asksAgain(b) {
  const { since } = b.store;
  b.comes();
  await until(b, () => b.store.began && b.store.since !== since, 'Barkpark has told how it stood after the other tool');
}
/** Until she has heard of the last thing another tool did to it. */
export async function hears(barkpark, b, key) {
  const [type, id] = key.split(' ');
  const { _rev } = barkpark.store.read(typeThere(type), id);
  await until(b, () => b.store.said.get(key)?.rev === _rev, `she has heard of ${key}`);
  b.settle();
}
/** The windows as they are when they are opened, and what they say. */
export function living(b) {
  b.desk.windows.list.forEach(({ work }) => work.reopen?.());
  return says((file) => b.win(file));
}
export const isOnlyAClock = (b) => (b.draw(24), b.letGo(), !['.marks', '.when', '.then'].some((one) => b.has(one)));
/** The lid is closed for a day, and opened again. */
export const dayGoes = (b) => ((b.window.slept += ONE), b.document.listeners.get('visibilitychange').forEach((tell) => tell()), b.settle());
export const tick = (b, words) => b.click(b.all('.tk1').find((one) => words.test(one.textContent)));
/** A number that another tool writes. */
export const stockOf = (id, stock) => ({ patch: { type: 'osMarket', id, set: { stock } } });
