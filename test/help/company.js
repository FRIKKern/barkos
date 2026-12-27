/**
 * Who is at their desks, for the tests: everybody who comes in here sees the others. The desk can draw them, and nothing tells
 * it on a Barkpark yet.
 *
 * @typedef {import('../../src/store/contract.js').At} At
 * @typedef {import('../../src/store/contract.js').Face} Face
 */
export class Company {
  constructor() {
    /** @type {Set<{ me: { id: string, name: string }, at: At | null, turn: number, told(list: Face[] | undefined): void, hasLeft: boolean }>} */
    this.tabs = new Set();
    this.turns = 0;
    this.isKnown = true;
  }

  /** @param {{ id: string, name: string }} me @returns {import('../../src/store/faces.js').Faces} */
  join = (me) => {
    const tab = { me, at: null, turn: 0, told: () => {}, hasLeft: false };
    return {
      listen: (told) => {
        tab.told = told;
        this.tabs.add(tab);
        this.tell();
      },
      look: (at) => {
        if (tab.hasLeft) throw new Error(`${me.name} has left, and still says where they are`);
        Object.assign(tab, { at, turn: (this.turns += 1) });
        this.tell();
      },
      close: () => {
        tab.hasLeft = true;
        this.tabs.delete(tab);
        this.tell();
      },
    };
  };

  /** Whether it can be known at all. @param {boolean} isKnown */
  knows(isKnown) {
    this.isKnown = isKnown;
    this.tell();
  }

  /** Not at once: it comes from the outside. */
  tell() {
    setTimeout(() => {
      const list = this.isKnown ? this.everybody() : undefined;
      for (const tab of this.tabs) tab.told(list);
    }, 2);
  }

  /** One line for each person, by name. With two tabs, the place they turned to last; a tab that is nowhere hides nothing. @returns {Face[]} */
  everybody() {
    const people = new Map();
    for (const { me, at } of [...this.tabs].sort((a, b) => a.turn - b.turn)) people.set(me.id, { ...me, at: at ?? people.get(me.id)?.at ?? null });
    return [...people.values()].sort((a, b) => a.name.localeCompare(b.name));
  }
}
