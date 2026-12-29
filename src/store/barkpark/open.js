import { MemoryStore } from '../memory.js';
import { beganAt } from './began.js';
import { Doors } from './doors.js';
import { keepIn } from './keep.js';
import { BarkparkLine } from './line.js';
import { typeHere } from './shape.js';
import { usable } from './usable.js';

/**
 * The store on real Barkpark. The screen is the same as in front of the memory: what Barkpark has said, and on top of it
 * what hasn't been answered yet. Only the line is another.
 */
export class BarkparkStore extends MemoryStore {
  /** How everything stood as the day began, as Barkpark has it, and from which moment on. Null until Barkpark has answered. */
  began = null;
  since = '';
  mend = usable;

  /** Asks for it, once a day, and again if there was no answer or the line was behind. @param {Date} morning @param {Date} now */
  async begin(morning, now) {
    if (this.asked?.morning === morning.getTime() && !this.wasBehind()) return;
    const asked = (this.asked = { morning: morning.getTime(), at: now.toISOString(), times: new Map(this.line.times) });
    this.began = null; // another day's beginning is not this one's
    const start = await beganAt(this.line, asked.morning).catch(() => null);
    if (this.asked !== asked) return; // the lid was closed meanwhile, and it has been asked anew
    if (start) Object.assign(this, start);
    else this.asked = undefined;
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
      .filter((doc) => doc && doc.type !== 'change' && !known.has(`${doc.type} ${doc.id}`));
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
 * @param {(me: { id: string, name: string }) => import('../faces.js').Faces} [options.faces] who else is here. Nothing tells us that yet, so without it nobody knows
 * @param {import('../contract.js').Trial | null} [options.trial]
 * @param {Partial<typeof import('./line.js').PACE>} [options.pace]
 * @param {number} [options.patience]
 */
export async function openBarkpark({ place, session, types, storage, tab, faces, trial = null, pace, patience = 3000 }) {
  const { me, token } = session;
  const doors = new Doors({ ...place, token });
  const line = new BarkparkLine({ doors, types, pace });
  const store = new BarkparkStore({ line, me, faces: faces?.(me), keep: keepIn({ storage, person: me.id, tab }) });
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
