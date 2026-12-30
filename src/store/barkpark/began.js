import { keyOf } from '../contract.js';
import { docHere, typeThere } from './shape.js';

/**
 * How everything stood at a moment, so the desk can play what was done since on from there (src/then).
 *
 * What hasn't been saved since stands as it did, and Barkpark's own times say so. Only the rest is asked for, and what isn't in
 * the answer wasn't made yet.
 */

/** ms with nothing saved on either side. Barkpark sets several times in one save, and none of them may fall on the other side. */
const QUIET = 10_000;
/** ms after somebody else has written, when that is where the line begins. People may be writing all the while, so it is short. If it falls within a save, the past can't be proved from there. */
const SOON = 250;
/** As many as Barkpark tells of at once. */
const MOST = 100;

/**
 * Barkpark goes by the id alone, so of a file and a page with one id only one is told of. Then the other is missing here, and the
 * past can't be proved: the clock is a clock that day.
 * @param {import('./line.js').BarkparkLine} line @param {number} moment @param {string} [after] what was saved by then is left out, and it begins as soon after as it can
 * @returns {Promise<{ began: import('../contract.js').Doc[], since: string }>}
 */
export async function beganAt({ docs, times, doors }, moment, after = '') {
  const saved = [...times.values()].map((time) => Date.parse(time));
  let quiet = moment;
  if (after) {
    quiet = Date.parse(after) + SOON;
    for (const time of saved.sort((a, b) => a - b)) if (Math.abs(time - quiet) < SOON) quiet = time + SOON;
  } else for (let near; (near = saved.find((time) => Math.abs(time - quiet) < QUIET)); ) quiet = near - QUIET;
  const since = new Date(quiet).toISOString();

  // Both are taken before anything is asked: more may be saved while Barkpark answers.
  const all = [...docs.values()];
  const isLater = ({ type, id }) => times.get(`${typeThere(type)} ${id}`) >= since;
  const later = new Set(all.filter(isLater));

  const ids = [...new Set([...later].map(({ id }) => id))];
  const answers = await Promise.all(Array.from({ length: Math.ceil(ids.length / MOST) }, (_, i) => doors.asOf(ids.slice(i * MOST, (i + 1) * MOST), since)));
  const then = new Map(answers.flat().map(docHere).map((doc) => [keyOf(doc), doc]));
  return { began: all.map((doc) => (later.has(doc) ? then.get(keyOf(doc)) : doc)).filter(Boolean), since };
}
