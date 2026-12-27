/**
 * What is true right now, at hand without waiting, for menus, answers and the frames of the windows.
 * Apps draw from `watch`, which keeps the pace of the eye; this is for a question that is asked once.
 *
 * It listens before anybody else does, so whoever is told that something is new finds it here.
 * @param {import('../store/contract.js').Store} store @param {string[]} types everything the desk is made of
 */
export function createContent(store, types) {
  /** @type {Map<string, any>} */
  const kept = new Map();
  for (const type of types) store.watch({ type }, ({ value }) => kept.set(type, value));
  const all = (type) => {
    if (!kept.has(type)) throw new Error(`The desk doesn’t know of any ${type}; see TYPES in start.js`);
    return kept.get(type) ?? [];
  };
  return {
    /** @param {string} type @returns {any[]} */
    all,
    /** @param {string} type @param {string} id @returns {any} */
    one: (type, id) => all(type).find((doc) => doc.id === id),
  };
}

/** @typedef {ReturnType<typeof createContent>} Content */
