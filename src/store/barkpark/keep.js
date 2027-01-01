/**
 * What waits to be sent, kept in the browser so that a reload or a crash loses nothing.
 *
 * Every tab has a list of its own, or the last one to write would wipe out the others'. A tab that opens also takes on
 * what it finds in the other lists: their tab may be gone for good. If it isn't, the change is sent by both and counts
 * once, since it carries its id.
 *
 * A change that was refused lies here too, until somebody has seen it. Then the other lists let go of it at once: from
 * there it would be sent again, and perhaps be let through after the person was told that it wasn't.
 *
 * @typedef {import('../memory.js').Waiting} Waiting
 * @param {{ storage: Storage, person: string, tab: string, isOn?: () => boolean }} options `isOn`: whether they are still signed in. Nothing is kept for somebody who isn't
 */
export function keepIn({ storage, person, tab, isOn = () => true }) {
  const mine = `barkos waiting ${person} ${tab}`;
  const lists = () => Object.keys(storage).filter((name) => name.startsWith(`barkos waiting ${person} `));
  const read = (name) => JSON.parse(storage.getItem(name) ?? '[]');
  const write = (name, waiting) => {
    try {
      if (waiting.length) storage.setItem(name, JSON.stringify(waiting));
      else storage.removeItem(name);
    } catch {
      // This browser is full. It is sent all the same, and only a reload before that would lose it.
    }
  };
  /** @type {Map<string, 'waits' | 'refused'>} */
  let known = new Map();
  const how = (waiting) => new Map(waiting.map(({ id, no }) => [id, no ? 'refused' : 'waits']));
  return {
    /** @returns {Waiting[]} */
    read() {
      const all = [mine, ...lists().filter((name) => name !== mine)].flatMap(read);
      const refusedLast = all.sort((a, b) => Number(Boolean(a.no)) - Number(Boolean(b.no))); // the last one with an id counts
      const once = [...new Map(refusedLast.map((one) => [one.id, one])).values()];
      known = how(once);
      return once;
    },
    /** @param {Waiting[]} waiting */
    write(waiting) {
      if (!isOn()) return;
      write(mine, waiting);
      const now = how(waiting);
      const settled = [...known.keys()].filter((id) => known.get(id) !== now.get(id));
      known = now;
      if (!settled.length) return;
      for (const name of lists()) if (name !== mine) write(name, read(name).filter(({ id }) => !settled.includes(id)));
    },
  };
}
