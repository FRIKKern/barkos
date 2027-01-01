import { keyOf, Refusal } from './contract.js';
import { answer, applyEdits } from './edits.js';

/**
 * The store in front of a Place. What is on the screen is what the place has said, and on top of it the changes that
 * haven't been answered yet. So a change shows at once, and if it is refused, taking it away is all there is to do.
 *
 * It talks to the place through a line (see lines.js), which can break and come back. What is done meanwhile waits, in
 * order, also through a reload.
 *
 * @typedef {import('./contract.js').Doc} Doc
 * @typedef {import('./contract.js').Change} Change
 * @typedef {import('./contract.js').Query} Query
 * @typedef {import('./place.js').Sent & { no?: { code: string, say: string } }} Waiting `no`: it was refused, and the person hasn't seen it
 * @typedef {{ query: Query, listen(news: import('./contract.js').News): void, value: any, state: string }} Watcher
 * @typedef {import('./contract.js').At} At
 * @typedef {import('./contract.js').Face} Face
 * @typedef {import('./faces.js').Faces} Faces
 */

/** ms to wait when a line is open but no answer comes. */
const ASK_AGAIN = 250;

/** A thing can be taken back once. So the undo is named after it, and two windows or two people who take back the same thing do one thing. */
const undoOf = (id) => `undo-${id}`;

/** Nothing to remember between reloads. */
const forgetful = { read: () => [], write() {} };

/** Has no way to ask who is here. @type {Faces} */
const unknown = { listen() {}, look() {}, close() {} };

const sameList = (a, b) => a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((one, i) => one === b[i]));

export class MemoryStore {
  /**
   * @param {object} options
   * @param {import('./lines.js').Line} options.line
   * @param {{ id: string, name: string }} options.me
   * @param {{ read(): Waiting[], write(waiting: Waiting[]): void }} [options.keep] what waits, kept for the next reload
   * @param {Faces} [options.faces] the others. Without it nobody knows who is here, and it says so
   */
  constructor({ line, me, keep = forgetful, faces = unknown }) {
    this.me = me;
    this.keep = keep;
    this.trial = null;
    /** @type {Map<string, Doc> | null} what the place has said; null until it has said something */
    this.said = null;
    /** @type {Map<string, Doc>} what is on the screen */
    this.shown = new Map();
    /** @type {Waiting[]} */
    this.waiting = [];
    /** @type {Waiting[]} refused after a reload, so nobody was left to tell. Kept until somebody has seen it */
    this.unseen = [];
    /** @type {Waiting[]} refused, and told to whoever did it. If they load the page again before they have seen it, it is told then */
    this.told = [];
    for (const one of keep.read()) (one.no ? this.unseen : this.waiting).push(one);
    /** @type {Map<string, { yes(): void, no(why: Error): void, done: Promise<void> }>} */
    this.promises = new Map();
    /** @type {Set<Watcher>} */
    this.watchers = new Set();
    this.sending = false;
    /** @type {Set<{ ask(): any, listen(list: any): void, list: any }>} */
    this.lookouts = new Set();
    this.faces = faces;
    this.connect(line);
    faces.listen((list) => {
      this.list = list;
      this.tellLookouts();
    });
  }

  /** @param {import('./lines.js').Line} line */
  connect(line) {
    this.line = line;
    line.listen({
      everything: ({ docs, changes }) => {
        this.said = new Map([...docs, ...changes].map((doc) => [keyOf(doc), doc]));
        this.heard();
        this.send();
      },
      news: ({ docs, changes }) => {
        if (!this.said) return;
        for (const doc of [...docs, ...changes]) this.said.set(keyOf(doc), doc);
        this.heard();
      },
      changed: () => {
        this.tell();
        this.send();
      },
    });
  }

  get state() {
    if (!this.line.open) return 'offline';
    return this.waiting.length ? 'saving' : 'live';
  }

  watch(query, listen) {
    const watcher = { query, listen, value: undefined, state: '' };
    this.watchers.add(watcher);
    this.inform(watcher);
    return () => void this.watchers.delete(watcher);
  }

  /** @param {(list: Face[] | undefined) => void} listen */
  here(listen) {
    return this.lookOut(() => this.present(), listen);
  }

  /** @param {At | null} at */
  at(at) {
    this.faces.look(at && { file: at.file, ...(at.row !== undefined && { row: at.row }) });
  }

  /** What was true when the net went is not known to be true now. */
  present() {
    return this.state === 'offline' || this.state === 'stuck' ? undefined : this.list;
  }

  /** @param {(list: import('./contract.js').Refused[]) => void} listen */
  refused(listen) {
    return this.lookOut(() => (this.said ? this.unseen.map((one) => this.lost(one)) : []), listen);
  }

  /** @param {string} id */
  seen(id) {
    this.forget(id);
    this.refresh();
  }

  /** @param {string} id */
  forget(id) {
    this.unseen = this.unseen.filter((one) => one.id !== id);
    this.told = this.told.filter((one) => one.id !== id);
  }

  /** What the person did, beside what is there now. @param {Waiting} one @returns {import('./contract.js').Refused} */
  lost({ id, label, undoes, edits, no }) {
    const lost = edits.flatMap(({ type, id, set = {}, add = {} }) => {
      const beside = (field, mine) => ({ type, id, field, ...mine, theirs: this.shown.get(keyOf({ type, id }))?.[field] ?? null });
      return [...Object.entries(set).map(([field, mine]) => beside(field, { mine })), ...Object.entries(add).map(([field, more]) => beside(field, { add: more }))];
    });
    return { id, label, undoes, ...no, lost };
  }

  /** Answers at once, and again each time the answer is another. */
  lookOut(ask, listen) {
    const lookout = { ask, listen, list: ask() };
    this.lookouts.add(lookout);
    listen(lookout.list);
    return () => void this.lookouts.delete(lookout);
  }

  tellLookouts() {
    for (const lookout of [...this.lookouts]) {
      const list = lookout.ask();
      if (!this.lookouts.has(lookout) || JSON.stringify(lookout.list) === JSON.stringify(list)) continue;
      lookout.list = list;
      lookout.listen(list);
    }
  }

  /** @param {{ type: string, id: string }} thing */
  version(thing) {
    return this.shown.get(keyOf(thing))?.rev;
  }

  /** @param {Change} change */
  commit({ label, edits }) {
    for (const edit of edits) {
      const isThere = this.version(edit) !== undefined;
      if (edit.set && edit.rev === undefined && isThere) throw new Error(`“${label}” doesn’t say what it is written on top of; see onTopOf`);
    }
    return this.make({ label, edits, undoes: null });
  }

  undo(id) {
    const one = id === undefined ? this.last() : this.known().find((change) => change.id === id);
    if (!one) return null;
    if (!one.undone) return this.make({ label: one.label, edits: one.back, undoes: one.id });
    const undoing = undoOf(one.id);
    return { id: undoing, done: this.promises.get(undoing)?.done ?? Promise.resolve(), undo: () => this.undo(undoing) };
  }

  /** What undo would take back, in the person's words. */
  get undoes() {
    return this.last()?.label ?? null;
  }

  last() {
    return this.known().findLast((change) => change.by === this.me.id && !change.undoes && !change.undone);
  }

  /** Everything that has been done, oldest first; also what is still waiting. */
  known() {
    return answer(this.shown, { type: 'change' }).reverse();
  }

  /** @param {{ label: string, edits: import('./contract.js').Edit[], undoes: string | null }} change */
  make({ label, edits, undoes }) {
    const key = crypto.randomUUID();
    const id = undoes ? undoOf(undoes) : key;
    let yes, no;
    const done = new Promise((resolve, reject) => {
      yes = resolve;
      no = reject;
    });
    this.promises.set(id, { yes, no, done });
    done.catch(() => {}); // a refusal nobody asked about is shown by the desk, not thrown in its face
    this.forget(id); // an undo that was refused, and is tried again
    this.waiting.push({ id, key, label, by: this.me.id, edits, undoes, knows: this.waiting.map((one) => one.id) });
    this.refresh();
    this.send();
    return { id, done, undo: () => this.undo(id) };
  }

  /** What the place tells about is saved, whether its answer comes or not. Counted on top of that, it would count twice. */
  heard() {
    const saved = this.waiting.filter((one) => this.said.has(`change ${one.id}`));
    if (saved.length) for (const one of saved) this.settle(one, null);
    else this.refresh();
  }

  /** Works out the screen again, and tells those who see a difference. */
  refresh() {
    this.keep.write([...this.unseen, ...this.told, ...this.waiting]);
    this.shown = new Map(this.said ?? []);
    this.waiting.forEach((one, i) => {
      const back = applyEdits(this.shown, one.edits);
      const { id, label, by, undoes } = one;
      this.shown.set(`change ${id}`, { type: 'change', id, label, by, at: null, undoes, undone: false, edits: one.edits, back, order: -1e9 - i });
      const undone = undoes && this.shown.get(`change ${undoes}`);
      if (undone) this.shown.set(`change ${undoes}`, { ...undone, undone: true });
    });
    this.tell();
  }

  tell() {
    for (const watcher of [...this.watchers]) if (this.watchers.has(watcher)) this.inform(watcher);
    this.tellLookouts();
  }

  /** @param {Watcher} watcher */
  inform(watcher) {
    const value = this.said ? answer(this.shown, watcher.query) : undefined;
    const { state } = this;
    if (watcher.state === state && sameList(watcher.value, value)) return;
    Object.assign(watcher, { value, state });
    watcher.listen({ value, state });
  }

  /** One at a time, in the order they were done. */
  async send() {
    if (this.sending || !this.said) return;
    this.sending = true;
    while (this.waiting.length && this.line.open) {
      const [first] = this.waiting;
      const no = await this.line.save(first).then(() => null, (error) => error);
      if (no && !(no instanceof Refusal)) {
        await new Promise((go) => setTimeout(go, ASK_AGAIN)); // no answer came; it counts once however often it is sent
        continue;
      }
      this.settle(first, no);
    }
    this.sending = false;
  }

  /** @param {Waiting} one @param {Refusal | null} no */
  settle(one, no) {
    if (!this.waiting.includes(one)) return;
    const ended = no ? this.undosOf(one) : [one]; // what never came to be can't be taken back, so its undo has nothing to do
    const isWanted = ended.length % 2 === 1; // taken back it isn't, and done again it is
    this.waiting = this.waiting.filter((other) => !ended.includes(other));
    const [promise, ...others] = ended.map(({ id }) => this.promises.get(id));
    for (const { id } of ended) this.promises.delete(id);
    if (no && isWanted) (promise ? this.told : this.unseen).push({ ...one, no: { code: no.code, say: no.say } });
    this.refresh();
    if (no && isWanted) promise?.no(no);
    else promise?.yes();
    for (const other of others) other?.yes();
  }

  /** A change, its undo, the undo of that, and so on, as far as they wait. @param {Waiting} one @returns {Waiting[]} */
  undosOf(one) {
    const undo = this.waiting.find(({ undoes }) => undoes === one.id);
    return [one, ...(undo ? this.undosOf(undo) : [])];
  }

  async find(words) {
    const parts = words.toLowerCase().split(/\s+/).filter(Boolean);
    const text = ({ title, name, words: more }) => ` ${[title, name, more].filter(Boolean).join(' ')}`.toLowerCase();
    const hits = [...this.shown.values()].filter((doc) => doc.title && parts.every((part) => text(doc).includes(` ${part}`)));
    return hits.map(({ type, id, title }) => ({ type, id, title }));
  }

  close() {
    this.watchers.clear();
    this.lookouts.clear();
    this.waiting = [];
    this.goodbye();
    this.line.close();
  }

  /** The others see you go. What waits is still sent. @returns {void | Promise<void>} when they have been told */
  goodbye() {
    const { faces } = this;
    this.faces = unknown; // whoever still says where they are, says it to nobody
    return faces.close();
  }
}
