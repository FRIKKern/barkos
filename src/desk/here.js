/**
 * Who is at their desk right now, and what they have in front of them.
 *
 * Where nobody else can be, the people in the content stand in for them. Where others can be, only the store knows who is
 * there, and somebody the content speaks of is never drawn as if they were. When it isn't known, no face is drawn, and
 * nothing says that nobody is here.
 *
 * @typedef {{ id: string, title: string, short: string, role: string, agent?: boolean, doing?: string, at: import('../store/contract.js').At | null | undefined }} Somebody
 */
export class Here {
  /** @param {import('./desk.js').Desk} desk @param {boolean} areOthers whether others than you can be here at all */
  constructor(desk, areOthers) {
    this.desk = desk;
    this.areOthers = areOthers;
    /** @type {import('../store/contract.js').Face[] | undefined} */
    this.list = undefined;
    /** @type {Set<() => void>} */
    this.listeners = new Set();
    if (areOthers)
      desk.store.here((list) => {
        this.list = list;
        for (const tell of [...this.listeners]) tell();
      });
  }

  /** Called when somebody comes, goes or turns to something else. @param {() => void} tell */
  listen(tell) {
    this.listeners.add(tell);
    return () => void this.listeners.delete(tell);
  }

  /** Everybody but you. A person is shown once. @returns {Somebody[]} */
  people() {
    const { desk } = this;
    if (!this.areOthers) return desk.others(desk.workspace.here);
    const others = (this.list ?? []).filter(({ id }) => id !== desk.store.me.id);
    const stranger = (id, name) => ({ id, title: name, short: name.split(' ')[0], role: '' });
    return others.map(({ id, name, at }) => ({ ...(desk.personOf(id) ?? stranger(id, name || 'Somebody')), at }));
  }

  /** Whoever has this window in front of them. @param {{ id: string, people: string[] }} file */
  inWindow(file) {
    return this.areOthers ? this.inFile(file) : this.desk.others(file.people);
  }

  /** Whoever is in this file, and where in it. @param {{ id: string }} file @returns {Somebody[]} */
  inFile({ id }) {
    const { desk } = this;
    const people = this.areOthers ? this.people() : desk.others(desk.content.all('person').map((person) => person.id));
    return people.filter(({ at }) => at?.file === id);
  }

  /** What you have in front of you, for the others to see. @param {string | undefined} file @param {string} [row] */
  turnTo(file, row) {
    this.desk.store.at(file ? { file, ...(row && { row }) } : null);
  }
}
