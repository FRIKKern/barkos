import { keyOf } from '../contract.js';
import { isNothing } from '../edits.js';
import { MemoryStore } from '../memory.js';
import { beganAt } from './began.js';
import { Doors } from './doors.js';
import { keepIn } from './keep.js';
import { BarkparkLine } from './line.js';
import { typeHere, typeThere } from './shape.js';
import { usable } from './usable.js';

const TRIES = 4; // one for midnight, and as many times as others may have written, one after the other, before we wait for the hand to come again

/** @typedef {import('../contract.js').Doc} Doc */

/**
 * The store on real Barkpark. The screen is the same as in front of the memory: what Barkpark has said, and on top of it
 * what hasn't been answered yet. Only the line is another.
 */
export class BarkparkStore extends MemoryStore {
  /** How everything stood as the day began, as Barkpark has it, and from which moment on. Null until Barkpark has answered. */
  began = null;
  since = '';
  mend = usable;

  /**
   * Asks for it once a day, and again if there was no answer or the line was behind. Where another tool has written since, the
   * day can't be proved from midnight. Then it begins right after that: shorter, and true. What Barkpark `told` last that day is
   * remembered until it tells more: it may be all we have of a thing that is deleted meanwhile.
   * @param {Date} morning @param {Date} now @param {(start: { began: Doc[], since: string }) => import('../../then/past.js').Break | null} [breakOf]
   */
  async begin(morning, now, breakOf = () => null) {
    const last = this.asked?.morning === morning.getTime() ? this.asked : null;
    let after = last?.after ?? '';
    if (last) {
      const later = last.told ? this.brokenAt(last.told, breakOf) : '';
      if (later === null || (later <= after && !last.isUnanswered && !this.wasBehind())) return;
      if (later > after) after = later;
    }
    const asked = (this.asked = { morning: morning.getTime(), after, at: now.toISOString(), times: new Map(), told: last?.told, isUnanswered: false });
    this.began = null; // another day's beginning is not this one's
    for (let tries = 0; tries < TRIES; tries++) {
      asked.times = new Map(this.line.times);
      const start = await beganAt(this.line, asked.morning, asked.after).catch(() => null);
      if (this.asked !== asked) return; // the lid was closed meanwhile, and it has been asked anew
      if (!start) return (asked.isUnanswered = true);
      asked.told = start;
      const later = this.brokenAt(start, breakOf);
      if (!(later > asked.after) || tries === TRIES - 1) return Object.assign(this, start);
      asked.after = later;
    }
  }

  /**
   * When somebody wrote past the list, as far as we can tell, or '' when nobody has. A change that found something else than it
   * says comes first: what holds after it may be all the rest of the day. Null when something is gone that stood there: nobody says
   * when it was deleted, and asked again we would no longer know of it. So Barkpark isn't asked.
   * @returns {string | null}
   */
  brokenAt({ began, since }, breakOf) {
    const { docs, times } = this.line;
    const { at = '', keys = [] } = breakOf({ began, since }) ?? {};
    if ([...began.map(keyOf), ...keys].some((key) => !docs.has(key) && !this.said.has(key))) return null;
    const saved = keys.map((key) => times.get(key.replace(/^\S+/, (type) => typeThere(type))) ?? '');
    return at || (saved.filter((time) => time > since).sort().at(-1) ?? ''); // what hasn't been saved since is only half heard
  }

  /** The lid has been closed, and what was saved meanwhile hadn't been heard yet when we asked. */
  wasBehind() {
    const { at, times } = this.asked;
    return [...this.line.times].some(([key, time]) => time < at && times.get(key) !== time);
  }

  get state() {
    return this.line.shut ? 'stuck' : super.state;
  }

  /** What is on the desk already, and then what Barkpark finds inside things. Without a net, only the first. */
  async find(words) {
    const here = await super.find(words);
    const answer = await this.line.doors.find(words).catch(() => null);
    const known = new Set(here.map(({ type, id }) => `${type} ${id}`));
    const inside = (answer?.results?.documents?.hits ?? [])
      .map((hit) => this.shown.get(`${typeHere(hit._type ?? hit.type ?? '')} ${hit._id ?? hit.id}`))
      .filter((doc) => doc && !isNothing(doc) && doc.type !== 'change' && !known.has(`${doc.type} ${doc.id}`));
    return [...here, ...inside.map(({ type, id, title }) => ({ type, id, title }))];
  }
}

/**
 * Opens it, and comes back when the content is there. If Barkpark doesn't answer, it comes back all the same after
 * `patience`, says 'offline', and goes on trying.
 *
 * @param {object} options
 * @param {import('./doors.js').Place & { fetch?: typeof fetch }} options.place
 * @param {import('./session.js').Session} options.session from signIn
 * @param {string[]} options.types what the desk is made of: 'market', 'task', …
 * @param {Storage} options.storage for what waits: localStorage
 * @param {string} options.tab the same through a reload, another in another tab: keep it in sessionStorage
 * @param {() => boolean} [options.isOn] whether they are still signed in. Nothing is kept or saved for somebody who isn't
 * @param {(me: { id: string, name: string }) => import('../faces.js').Faces} [options.faces] who else is here. Nothing tells us that yet, so without it nobody knows
 * @param {import('../contract.js').Trial | null} [options.trial]
 * @param {Partial<typeof import('./line.js').PACE>} [options.pace]
 * @param {number} [options.patience]
 */
export async function openBarkpark({ place, session, types, storage, tab, isOn, faces, trial = null, pace, patience = 3000 }) {
  const { me, token } = session;
  const doors = new Doors({ ...place, token, isOn });
  const line = new BarkparkLine({ doors, types, pace });
  const store = new BarkparkStore({ line, me, faces: faces?.(me), keep: keepIn({ storage, person: me.id, tab, isOn }) });
  store.trial = trial;
  await new Promise((ready) => {
    const late = setTimeout(ready, patience);
    const stop = store.watch({ type: 'change' }, ({ value }) => {
      if (value === undefined && !line.shut) return;
      clearTimeout(late);
      queueMicrotask(() => stop());
      ready();
    });
  });
  return store;
}
