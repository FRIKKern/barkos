/**
 * What has been written and not yet saved, kept in this browser so that a reload or a crash loses nothing.
 *
 * Every window has a draft of its own. One that opens takes over what it finds from windows that are gone. Whether a window
 * is gone is known by a lock it holds for as long as it lives, and a draft is taken over under that same lock, so only one
 * window takes it. The old one lies there until there was room for it among the new window's own.
 *
 * @typedef {{ paras: (import('../apps/document/writing/paras.js').Para & { isTheContents?: boolean })[], sent: { id: string, said: [string, any][] }[] }} Draft
 * @typedef {object} Drafts
 * @property {(take: (draft: Draft) => void) => void} find `take` writes it as its own
 * @property {(draft: Draft | null) => boolean} write whether there was room for it
 * @property {() => boolean} any whether something lies here, from whichever window
 */

/** @param {string} person */
const prefix = (person) => `barkos draft ${person} `;

/** Before the name of what is only half written: a number, a question, a task. It is no page, and nothing saves it but the person. */
export const HALF = 'half-written ';
/** @param {string} page */
export const isHalf = (page) => page.startsWith(HALF);

/** Which pages may need another window to carry on saving. @param {Storage} storage @param {string} person */
export function draftPages(storage, person) {
  const start = prefix(person);
  const names = Object.keys(storage).filter((name) => name.startsWith(start));
  return new Set(names.map((name) => name.slice(start.length, name.lastIndexOf(' '))).filter((page) => !isHalf(page)));
}

/** Where nothing outlives the window, there is nothing to keep it for. @returns {Drafts} */
export const forgetful = () => ({ find() {}, write: () => true, any: () => false });

/**
 * @param {object} options
 * @param {Storage} options.storage @param {{ request: any }} options.locks as navigator.locks
 * @param {string} options.person their account @param {string} options.page
 * @param {string} options.window another for each window, and for each time it is loaded
 * @param {() => boolean} [options.isOn] whether they are still signed in. Nothing is written for somebody who isn't
 * @returns {Drafts}
 */
export function draftsIn({ storage, locks, person, page, window, isOn = () => true }) {
  const start = `${prefix(person)}${page} `;
  const mine = start + window;
  const forever = () => new Promise(() => {});
  locks.request(mine, forever);
  const names = () => Object.keys(storage).filter((one) => one.startsWith(start));
  /** Taken over, and not yet written as its own. @type {Set<string>} */
  const old = new Set();
  return {
    any: () => names().length > 0,
    find(take) {
      for (const name of names().filter((one) => one !== mine))
        locks.request(name, { ifAvailable: true }, (lock) => {
          const text = lock && storage.getItem(name);
          if (!text) return undefined;
          old.add(name);
          take(JSON.parse(text));
          return old.has(name) ? forever() : undefined; // while it lies there, nobody else may take it
        });
    },
    write(draft) {
      if (!isOn()) return false;
      try {
        if (draft) storage.setItem(mine, JSON.stringify(draft));
        else storage.removeItem(mine);
        for (const name of old) storage.removeItem(name);
        old.clear();
        return true;
      } catch {
        return false;
      }
    },
  };
}
