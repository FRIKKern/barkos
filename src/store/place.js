import { keyOf, Refusal } from './contract.js';
import { applyEdits, sameContent } from './edits.js';

/**
 * Where the content is kept when there is no server: the same rules, in a page's memory.
 * It takes one change at a time, whole or not at all, and tells everybody what is new.
 *
 * @typedef {import('./contract.js').Doc} Doc
 * @typedef {import('./contract.js').Edit} Edit
 * @typedef {object} Sent a change on its way here
 * @property {string} id the same however many times it is sent, so it counts once
 * @property {string} [key] another for each time a person tries. Only an undo can be tried again under the same id
 * @property {string} label
 * @property {string} by
 * @property {Edit[]} edits
 * @property {string[]} knows changes the sender had made before this one, whose marks are not somebody else's
 * @property {string | null} undoes
 * @typedef {{ docs: Doc[], changes: Doc[] }} Told
 */

/** What a thing must always be. Gives a sentence when it isn't. @param {Doc} doc */
const complaint = (doc) => (doc.stock < 0 ? 'There are not that many units there.' : null);

export class Place {
  /** @param {Told} told what is here from before */
  constructor({ docs, changes = [] }) {
    this.count = Math.max(1, ...docs.map((doc) => Number(doc.rev ?? 1)));
    /** @type {Map<string, Doc>} */
    this.docs = new Map(docs.map((doc) => [keyOf(doc), { ...doc, rev: doc.rev ?? '1' }]));
    /** @type {Map<string, Doc>} */
    this.changes = new Map(changes.map((change) => [change.id, change]));
    /** @type {Map<string, { count: number, change: string }>} what last touched each field */
    this.marks = new Map();
    for (const change of [...changes].sort((a, b) => a.count - b.count)) this.mark(change.edits, change.count, change.id);
    /** @type {Map<string, Refusal | null>} */
    this.answers = new Map(changes.map((change) => [change.id, null]));
    /** @type {Map<string, string | undefined>} the try each answer was given to */
    this.tries = new Map();
    /** @type {Set<(told: Told) => void>} */
    this.listeners = new Set();
  }

  /** @returns {Told} */
  everything() {
    return { docs: [...this.docs.values()], changes: [...this.changes.values()] };
  }

  /** @param {(told: Told) => void} listen */
  listen(listen) {
    this.listeners.add(listen);
    return () => void this.listeners.delete(listen);
  }

  /** @param {Sent} sent */
  save(sent) {
    if (this.answers.get(sent.id) && this.tries.get(sent.id) !== sent.key) this.answers.delete(sent.id); // a no to one try is no answer to the next
    this.tries.set(sent.id, sent.key);
    if (!this.answers.has(sent.id)) this.answers.set(sent.id, this.judge(sent));
    const no = this.answers.get(sent.id);
    if (no) throw no;
  }

  /** @param {Sent} sent @returns {Refusal | null} */
  judge(sent) {
    const undone = sent.undoes ? this.changes.get(sent.undoes) : null;
    if (sent.undoes && !undone) return null; // what it would take back never came to be
    if (undone?.undone) return null; // another window has taken it back already, and it is taken back once
    const edits = undone ? undone.back : sent.edits;
    const clash = this.clashes(edits, undone ? this.stillThere(undone) : this.known(sent));
    if (clash.length) return new Refusal('clash', 'Somebody else has changed this since you saw it.', clash);

    const docs = new Map(this.docs);
    const back = applyEdits(docs, edits);
    const touched = [...new Set(edits.map(keyOf))].map((key) => docs.get(key));
    const wrong = touched.map(complaint).find(Boolean);
    if (wrong) return new Refusal('invalid', wrong);

    this.keep(sent, edits, back, touched, undone);
    return null;
  }

  /** A mark is no clash when it was there already in what the sender saw, or is the sender's own. @param {Sent} sent */
  known(sent) {
    return (mark, edit) => mark.count <= Number(edit.rev ?? Infinity) || sent.knows.includes(mark.change);
  }

  /** Something can be taken back while what it put there is what stands there, whatever has come and gone in between. @param {Doc} undone */
  stillThere(undone) {
    const put = (edit, field) => undone.edits.findLast((one) => keyOf(one) === keyOf(edit) && field in (one.set ?? {}))?.set[field];
    return (mark, edit, field, theirs) => sameContent(theirs, put(edit, field));
  }

  /** @param {Edit[]} edits @param {(mark: { count: number, change: string }, edit: Edit, field: string, theirs: any) => boolean} fine */
  clashes(edits, fine) {
    return edits.flatMap((edit) => {
      const doc = this.docs.get(keyOf(edit));
      return Object.entries(edit.set ?? {}).flatMap(([field, mine]) => {
        const mark = this.marks.get(`${keyOf(edit)} ${field}`);
        const theirs = doc?.[field];
        return !mark || sameContent(theirs ?? null, mine) || fine(mark, edit, field, theirs) ? [] : [{ type: edit.type, id: edit.id, field, mine, theirs }];
      });
    });
  }

  keep(sent, edits, back, touched, undone) {
    this.count += 1;
    const docs = touched.map((doc) => ({ ...doc, rev: String(this.count) }));
    for (const doc of docs) this.docs.set(keyOf(doc), doc);
    this.mark(edits, this.count, sent.id);
    const { id, label, by } = sent;
    const entry = { type: 'change', id, label, by, at: new Date().toISOString(), undoes: sent.undoes, undone: false, edits, back, count: this.count, order: -this.count };
    const changes = undone ? [entry, { ...undone, undone: true }] : [entry];
    for (const change of changes) this.changes.set(change.id, change);
    for (const listen of [...this.listeners]) listen({ docs, changes });
  }

  /** Counting never clashes with counting, but a value written over somebody's counting does. */
  mark(edits, count, change) {
    for (const edit of edits) for (const field of Object.keys({ ...edit.set, ...edit.add })) this.marks.set(`${keyOf(edit)} ${field}`, { count, change });
  }
}
