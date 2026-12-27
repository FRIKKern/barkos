/**
 * What is true right now, at hand without waiting, for menus, answers and the frames of the windows.
 * Apps draw from `watch`, which keeps the pace of the eye; this is for a question that is asked once.
 *
 * It listens before anybody else does, so whoever is told that something is new finds it here.
 * @param {import('../store/contract.js').Store} store @param {string[]} types everything the desk is made of
 * @param {any[]} [own] files that belong to the desk itself, and lie in no store
 */
export function createContent(store, types, own = []) {
  /** @type {Map<string, any>} */
  const kept = new Map();
  for (const type of types) store.watch({ type }, ({ value }) => kept.set(type, value));
  /** A page is called what stands at its top, so it never has two names, and nobody saves one of them twice. */
  const named = (file) => {
    const page = kept.get('page')?.find(({ id }) => id === file.id);
    return { ...file, title: page?.title?.trim() || file.title };
  };
  const all = (type) => {
    if (!kept.has(type)) throw new Error(`The desk doesn’t know of any ${type}; see TYPES in start.js`);
    const list = kept.get(type) ?? [];
    return type === 'file' ? [...list.map(named), ...own] : list;
  };
  return {
    /** @param {string} type @returns {any[]} */
    all,
    /** @param {string} type @param {string} id @returns {any} */
    one: (type, id) => all(type).find((doc) => doc.id === id),
  };
}

/** @typedef {ReturnType<typeof createContent>} Content */
