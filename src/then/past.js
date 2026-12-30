import { keyOf } from '../store/contract.js';
import { applyEdits, sameContent } from '../store/edits.js';

/**
 * What the desk held after each thing that was done: the changes are played on from the known start, so what wasn't made yet
 * isn't there at all. It proves itself. What each change found must be what it says it found, and where the last one leads must be
 * what the store has been told, field by field. If it isn't, somebody has written past the list, and there is no past: one wrong number costs more than all of this gives.
 *
 * Point `n` is the desk just after change `n`, and 0 is the start. It hangs on `n` alone: there and back are the same objects.
 *
 * Without a server the changes are numbered, and so are the versions. A Barkpark names its versions, and nobody can say what the
 * next name will be: there a thing no change has touched must still be the very version it was, and of the rest what it holds is
 * what counts. docs/BARKPARK.md says what that can't see.
 *
 * @typedef {import('../store/contract.js').Doc} Doc
 * @typedef {{ changes: Doc[], before: Doc[], stops: number[], at(n: number): Map<string, Doc> }} Past the first change first, those
 *   that were made before the start, and the points a hand stops at
 * @typedef {{ since?: string, mend?: (doc: Doc) => Doc | null }} How `since`: the moment of the start, where changes were made before it
 *   too. `mend`: how the store shows a thing, or null when it leaves it out
 * @typedef {{ at: string, keys: string[] }} Break where it doesn't hold: when the last change was made that found something else than
 *   it should, and the things that end otherwise than the changes leave them, or are gone
 */

const SPELL = 60_000; // ms of writing on one page that are one thing done, though it is saved about once a second

/** @param {Doc[]} start what there was at the start @param {Map<string, Doc>} said what the store has been told, and nothing that is still on its way @param {How} [how] @returns {Past | null} */
export function pastOf(start, said, how) {
  const { broken, ...past } = play(start, said, how);
  return broken ? null : past;
}

/** Somebody has written past the list, and this is what is known of when. Null when it all holds. @param {Doc[]} start @param {Map<string, Doc>} said @param {How} [how] @returns {Break | null} */
export const breakOf = (start, said, how) => play(start, said, how).broken;

/** @param {Doc[]} start @param {Map<string, Doc>} said @param {How} [how] @returns {Past & { broken: Break | null }} */
function play(start, said, { since = '', mend = (doc) => doc } = {}) {
  const all = [...said.values()].filter(({ type }) => type === 'change').sort((a, b) => b.order - a.order);
  const [before, changes] = [asItWas(all.filter(({ at }) => at < since)), all.filter(({ at }) => at >= since)];
  const first = 1 + Math.max(1, ...start.map(({ rev = 1 }) => Number(rev)));
  const isWhole = Boolean(since) || changes.every(({ count }, i) => count === first + i); // one may be missing, and those that are left still agree
  const docs = new Map([...start, ...before].map((doc) => [keyOf(doc), { ...doc, rev: doc.rev ?? '1' }]));
  /** @type {Map<string, { since: number, doc: Doc | null }[]>} */
  const versions = new Map([...docs].map(([key, doc]) => [key, [{ since: 0, doc: mend(doc) }]]));
  let at = ''; // of the last change that found something else than it says
  changes.forEach((change, i) => {
    if (!sameContent(applyEdits(docs, change.edits), change.back)) at = change.at;
    const touched = [...new Set(change.edits.map(keyOf))].map((key) => ({ ...docs.get(key), rev: since ? undefined : String(change.count) }));
    const undone = docs.get(`change ${change.undoes}`);
    for (const doc of [...touched, { ...change, undone: false }, ...(undone ? [{ ...undone, undone: true }] : [])]) {
      docs.set(keyOf(doc), doc);
      if (!versions.has(keyOf(doc))) versions.set(keyOf(doc), []);
      versions.get(keyOf(doc)).push({ since: i + 1, doc: mend(doc) });
    }
  });
  const stood = (n) => new Map([...versions].map(([key, all]) => /** @type {[string, Doc]} */ ([key, all.findLast(({ since }) => since <= n)?.doc])).filter(([, doc]) => doc));
  const isSo = ([key, doc]) => said.has(key) && [undefined, said.get(key).rev].includes(doc.rev) && sameContent(said.get(key), doc);
  const now = stood(changes.length);
  const stoodThen = new Set(start.map(keyOf));
  const isGone = (key) => !said.has(key) && !stoodThen.has(key); // we have changed it, and now it isn't there, though it may lack too much to be shown
  const keys = [...new Set([...now.keys(), ...said.keys(), ...docs.keys()])].filter((key) => isGone(key) || (now.has(key) ? !isSo([key, now.get(key)]) : said.has(key)));
  return { changes, before, stops: stopsOf(changes), at: stood, broken: isWhole && !at && !keys.length ? null : { at, keys } };
}

/** What was taken back later wasn't taken back yet. @param {Doc[]} changes all there were by then */
function asItWas(changes) {
  const takenBack = new Set(changes.map(({ undoes }) => undoes));
  return changes.map((change) => ({ ...change, undone: takenBack.has(change.id) }));
}

/** Where a hand stops: at the start, and after each thing somebody did. @param {Doc[]} changes */
function stopsOf(changes) {
  const stops = [0];
  let spell = null; // what somebody is in the middle of writing
  changes.forEach(({ by, at, edits }, i) => {
    const pages = new Set(edits.map(({ type, id, set }) => (type === 'page' ? id : type === 'passage' ? set?.page : null)));
    const now = { by, page: pages.size === 1 ? [...pages][0] : null, at: Date.parse(at) }; // a page, when words on it are all that changed
    if (now.page && spell?.by === by && spell.page === now.page && now.at - spell.at < SPELL) stops.pop();
    else spell = now;
    stops.push(i + 1);
  });
  return stops;
}
