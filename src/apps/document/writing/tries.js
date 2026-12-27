import { bundlesOf } from './paras.js';

/**
 * What goes in the next save, and when.
 *
 * All that is new goes together. But a save is taken whole or not at all, and one paragraph in it may be refused, now or for
 * ever. So what was refused is divided: half of it goes next, then half of that, until what can't be saved stands alone and
 * the rest is through. From then on it is asked about by itself and more and more seldom, and it never holds anything else back.
 *
 * What is tied (see paras.js) is never divided. It counts as one here: if one paragraph of such a bundle has been refused, the
 * bundle has, and what sets one of them free sets them all free. So words that were moved from one paragraph to another in one
 * stroke are never saved as gone from the first before they are saved in the second.
 *
 * @typedef {import('./paras.js').Para} Para
 * @typedef {object} Try
 * @property {number} most how many bundles may go together next time
 * @property {number} times it has been refused alone
 * @property {number} tried when it was last refused
 * @property {number} at when it may go again
 * @property {string} text what it said then
 * @property {boolean} isClash somebody else was first. What they did is probably on its way here, and then it can be saved
 * @property {string} say why, for the person
 */

/** ms */
const AGAIN = 250;
const TROUBLE = 5000;
const SELDOM = 60_000;
/** A clash settles itself when their words come. Only one that goes on for longer than that is told. */
const PATIENCE = 3;

export class Tries {
  constructor() {
    /** @type {Map<string, Try>} by paragraph */
    this.refused = new Map();
  }

  /** @param {Para[]} unsaved @param {number} now @returns {Para[]} those that go now, together */
  next(unsaved, now) {
    const ids = new Set(unsaved.map(({ id }) => id));
    for (const id of this.refused.keys()) if (!ids.has(id)) this.refused.delete(id); // there is nothing to save in it any more
    const bundles = bundlesOf(unsaved);
    const isNew = bundles.filter((bundle) => !this.last(bundle));
    if (isNew.length) return isNew.flat();
    const due = bundles.filter((bundle) => this.dueAt(bundle) <= now);
    const most = due.length ? this.last(due[0]).most : 0;
    return due.filter((bundle) => this.last(bundle).most >= most).slice(0, most).flat();
  }

  /** @param {Para[]} unsaved @param {number} now @returns {number} ms until something may go. For ever, if there is nothing */
  wait(unsaved, now) {
    return Math.max(0, Math.min(...bundlesOf(unsaved).map((bundle) => this.dueAt(bundle) - now)));
  }

  /** What was last said no to in it, or nothing. Two that were refused each by itself may be tied since, and then the one that has been asked about most. @param {{ id: string }[]} bundle @returns {Try | undefined} */
  last(bundle) {
    const known = bundle.map(({ id }) => this.refused.get(id)).filter(Boolean);
    return known.sort((a, b) => b.times - a.times || b.tried - a.tried)[0];
  }

  /** Written in since, or tied to more, it may be another matter, and is asked about sooner. @param {Para[]} bundle */
  dueAt(bundle) {
    const one = this.last(bundle);
    if (!one) return -Infinity;
    return bundle.every(({ id, text }) => this.refused.get(id)?.text === text) ? one.at : Math.min(one.at, one.tried + TROUBLE);
  }

  /** @param {{ id: string, text: string, tie?: string }[]} paras that went together, as they were sent @param {{ code?: string, say?: string }} [no] @param {number} now */
  refuse(paras, no, now) {
    const bundles = bundlesOf(paras);
    const isAlone = bundles.length === 1;
    const isClash = no?.code === 'clash';
    for (const bundle of bundles) {
      const times = isAlone ? (this.last(bundle)?.times ?? 0) + 1 : 0;
      const again = isClash ? AGAIN : isAlone ? TROUBLE : 0;
      const at = now + Math.min(SELDOM, again * 2 ** Math.max(0, times - 1));
      for (const { id, text } of bundle) this.refused.set(id, { most: Math.ceil(bundles.length / 2), times, tried: now, at, text, isClash, say: no?.say ?? 'It could not be saved.' });
    }
  }

  /** They have been saved, or somebody else has done something with one of them: nothing stands in their way any more. @param {{ id: string }[]} paras @returns {boolean} whether something did */
  free(paras) {
    return paras.filter(({ id }) => this.refused.delete(id)).length > 0;
  }

  /** Why something can't be saved, in words, or nothing. @param {Para[]} unsaved */
  trouble(unsaved) {
    const known = unsaved.map(({ id }) => this.refused.get(id));
    return known.find((one) => one && one.times > (one.isClash ? PATIENCE : 0))?.say ?? '';
  }
}
