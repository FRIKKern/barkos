import { openBarkpark } from '../store/barkpark/open.js';
import { signIn, signOut } from '../store/barkpark/session.js';
import { draftPages, draftsIn } from '../store/drafts.js';
import { SignedIn } from '../store/signed-in.js';
import { TYPES } from '../start.js';
import { Gate } from './gate.js';
import { trialUntil } from './trial.js';

/**
 * From nobody to somebody with their content. Whoever has signed in stays so for as long as this tab lives, also through a
 * reload: the key Barkpark gave is kept in the tab, the password nowhere.
 *
 * There are two ways out. Whoever signs out leaves nothing behind, in any tab. A sign-in that ends by itself takes nothing with it: what
 * hasn't been saved waits here until the same person has signed in again.
 */

const KEPT = 'barkos sign-in';
const FAREWELL = 1500; // ms
const GOODBYE = 400;
const ENDED = 'Your sign-in has ended. Sign in again, and what you did is still here.';
const GONE = 'Your sign-in has ended. This browser had no room to keep what wasn’t saved, so it is gone.';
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

  const [kept, storage] = [window.sessionStorage, window.localStorage];
  // a list of its own for every load: a tab that opens takes on what waits in the others (see keep.js)
  const tab = crypto.randomUUID();
  const markOf = ({ me, mark }) => new SignedIn({ storage, person: me.id, tab, mark });
  let session = JSON.parse(kept.getItem(KEPT) ?? 'null');
  if (session && !markOf(session).isOn) {
    signOut(place, session).catch(() => {}); // they signed out in another tab while this one was asleep
    kept.removeItem(KEPT);
    session = null;
  }
  for (let why; ; ) {
    session ??= await gate.ask((email, password) => signIn(place, email, password), why);
    const signed = markOf(session);
    session.mark = signed.mark;
    kept.setItem(KEPT, JSON.stringify(session));
    gate.waits('Getting Kelvin from Barkpark');
    const isOn = () => signed.isOn;
    const { room } = signed;
    const store = await openBarkpark({ place, session, types: TYPES, storage: room, tab, isOn, trial, ...tempo });
    if ((await comes({ window, store, gate, signed })) && signed.isOn) {
      const mine = session;
      const person = mine.me.id;
      const drafts = (page) => signed.watched(page, draftsIn({ storage: room, locks: window.navigator.locks, person, page, window: tab, isOn }));
      const ways = waysOut({ window, store, signed, signOut: () => signOut(place, mine) });
      return { store, ...ways, keeps: () => signed.keeps, drafts, pending: draftPages(storage, person), others: true, lift: () => gate.lift() };
    }
    store.close();
    kept.removeItem(KEPT);
    why = signed.isOn ? (signed.keeps ? ENDED : GONE) : undefined;
    if (!signed.isOn) {
      signed.sweep(); // they signed out in another tab meanwhile
      signOut(place, session).catch(() => {});
    }
    session = null;
  }
}

/**
 * `leave` signs out, in every tab, and forgets. `again` lets go of a sign-in that has ended, and keeps everything. `unsaved` says what would be lost.
 * @param {{ window: Window & typeof globalThis, store: import('../store/barkpark/open.js').BarkparkStore, signed: SignedIn, signOut: () => Promise<any> }} room
 */
function waysOut({ window, store, signed, signOut }) {
  const kept = window.sessionStorage;
  /** @param {() => void} [forget] what lies here goes first, before anybody has to answer */
  const goes = async (forget) => {
    if (kept.getItem(KEPT) === null) return; // on the way out already
    kept.removeItem(KEPT);
    forget?.();
    const within = (ms, done) => Promise.race([done, new Promise((go) => window.setTimeout(go, ms))]);
    // First the others, while the key is still good for it. Then Barkpark is told, so the key is no good to anybody.
    // If nobody answers, that is no reason to be kept here
    const goodbye = store.goodbye();
    if (forget) store.close(); // or what waits would be sent all the same
    await within(GOODBYE, goodbye);
    await within(FAREWELL, signOut().catch(() => {}));
    window.location.reload();
  };
  const hear = () => void (signed.isOn || goes(() => signed.sweep()));
  window.addEventListener('storage', hear); // another tab signed out
  window.document.addEventListener('visibilitychange', hear); // and this one was asleep
  const unsaved = () => {
    const { any, isMoving } = signed.unsaved();
    const waits = store.waiting.length > 0;
    return { any: any || waits, isMoving: isMoving || waits };
  };
  return { leave: () => goes(() => signed.end()), again: () => goes(), unsaved };
}

/**
 * Whether the content came. If the sign-in had ended, or ends in another tab while we wait, it never will.
 * @param {{ window: Window, store: import('../store/contract.js').Store, gate: Gate, signed: SignedIn }} room
 */
async function comes({ window, store, gate, signed }) {
  let stop = () => {};
  let hear = () => {};
  const came = await new Promise((yes) => {
    hear = () => void (signed.isOn || yes(false));
    window.addEventListener('storage', hear);
    hear();
    stop = store.watch({ type: 'workspace' }, ({ value, state }) => {
      if (state === 'stuck') yes(false);
      else if (value?.length) yes(true);
      else if (value) gate.waits('There is nothing in this Barkpark yet.', true);
      else if (state === 'offline') gate.waits(NO_ANSWER, true);
    });
  });
  stop();
  window.removeEventListener('storage', hear);
  return came;
}
