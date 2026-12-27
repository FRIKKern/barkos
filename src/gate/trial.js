const WHEN = '29 December at 23:55';

/**
 * The Barkpark behind the trial is only lent. The machine it runs on is deleted a few minutes after this, and this file goes with it.
 * @type {import('../store/contract.js').Trial}
 */
export const TRIAL = {
  until: '29 Dec 23:55',
  says: `This is a trial. Everything in it disappears on ${WHEN}. Don’t put private files here.`,
  more: 'The people and the numbers are invented. Only those who sign in are really here.',
};

/** Whoever comes later is told so, and not that something is wrong. */
export const ENDS = Date.parse('2026-12-29T23:55:00+01:00');
export const OVER = `The trial ended on ${WHEN}, and everything in it is gone.`;
