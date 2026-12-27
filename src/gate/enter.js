import { openBarkpark } from '../store/barkpark/open.js';
import { signIn, signOut } from '../store/barkpark/session.js';
import { draftPages, draftsIn } from '../store/drafts.js';
import { TYPES } from '../start.js';
import { Gate } from './gate.js';
import { trialUntil } from './trial.js';

/**
 * From nobody to somebody with their content. Whoever has signed in stays so for as long as this tab lives, also through a
 * reload: the key Barkpark gave is kept in the tab, the password nowhere.
 */

const KEPT = 'barkos sign-in';
const FAREWELL = 1500; // ms
const GOODBYE = 400;
const ENDED = 'Your sign-in has ended. Sign in again, and what you did is still here.';
const NO_ANSWER = 'Barkpark doesn’t answer yet. The desk opens by itself when it does.';

/**
 * @param {import('../start.js').Room & { site: string, until?: string | null, net?: typeof fetch, now?: () => number, tempo?: { patience?: number, pace?: any, faces?: (me: { id: string, name: string }) => import('../store/faces.js').Faces } }} room
 *   `site`: where Barkpark is. `until`: when a loan ends. The rest is there for the tests, which own their net and their time
 * @returns {Promise<import('../start.js').Opened>}
 */
export async function enter({ site, until, net, now = Date.now, tempo, ...room }) {
  const { window } = room;
  const place = { site, fetch: net };
  const trial = trialUntil(until);
  const gate = new Gate({ ...room, trial, now });
  if (gate.ended()) return new Promise(() => {});

  const kept = window.sessionStorage;
  let session = JSON.parse(kept.getItem(KEPT) ?? 'null');
  for (let why; ; why = ENDED) {
    session ??= await gate.ask((email, password) => signIn(place, email, password), why);
    kept.setItem(KEPT, JSON.stringify(session));
    gate.waits('Getting Kelvin from Barkpark');
    // a list of its own for every load: a tab that opens takes on what waits in the others (see keep.js)
    const tab = crypto.randomUUID();
    const store = await openBarkpark({ place, session, types: TYPES, storage: window.localStorage, tab, trial, ...tempo });
    if (await comes(store, gate)) {
      const mine = session;
      const leave = async () => {
        kept.removeItem(KEPT);
        const within = (ms, done) => Promise.race([done, new Promise((go) => window.setTimeout(go, ms))]);
        // First the others, while the key is still good for it. Then Barkpark is told, so the key is no good to anybody.
        // If nobody answers, that is no reason to be kept here
        await within(GOODBYE, store.goodbye());
        await within(FAREWELL, signOut(place, mine).catch(() => {}));
        window.location.reload();
      };
      const drafts = (page) => draftsIn({ storage: window.localStorage, locks: window.navigator.locks, person: mine.me.id, page, window: tab });
      return { store, leave, drafts, pending: draftPages(window.localStorage, mine.me.id), others: true, lift: () => gate.lift() };
    }
    store.close();
    kept.removeItem(KEPT);
    session = null;
  }
}

/** Whether the content came. If the sign-in had ended, it never will. @param {import('../store/contract.js').Store} store @param {Gate} gate */
async function comes(store, gate) {
  let stop = () => {};
  const came = await new Promise((yes) => {
    stop = store.watch({ type: 'workspace' }, ({ value, state }) => {
      if (state === 'stuck') yes(false);
      else if (value?.length) yes(true);
      else if (value) gate.waits('There is nothing in this Barkpark yet.', true);
      else if (state === 'offline') gate.waits(NO_ANSWER, true);
    });
  });
  stop();
  return came;
}
