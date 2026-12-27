import { keyOf, Refusal } from '../contract.js';
import { applyEdits, sameContent } from '../edits.js';
import { NoAnswer, SaidNo } from './doors.js';
import { Gather } from './gather.js';
import { changeHere, changeThere, docHere, fieldHere, fieldsThere, typeThere } from './shape.js';
import { Stream } from './stream.js';
import { usable } from './usable.js';
import { refusal, somebodyFirst } from './words.js';

/**
 * The way from a store to Barkpark. It does what the lines in ../lines.js do, over the net.
 *
 * @typedef {import('../contract.js').Doc} Doc
 * @typedef {import('../contract.js').Edit} Edit
 * @typedef {import('../place.js').Sent} Sent
 */

/** ms. `again`: before the first new try. `together`: for the parts of a change to arrive. `echo`: for our own change to come back in the stream.
 * `quiet`: before we ask whether anybody is there, and `answer`: for them to say so. `settled`: a change that is this much later than
 * one with a higher number is not reckoned with. */
export const PACE = { again: 250, together: 1000, echo: 600, quiet: 6000, answer: 4000, settled: 10_000 };
const TRIES = 6;

const CHANGE = typeThere('change');

export class BarkparkLine {
  /** @param {{ doors: import('./doors.js').Doors, types: string[], pace?: Partial<typeof PACE> }} options `types`: ours, without `change` */
  constructor({ doors, types, pace: asked }) {
    const pace = { ...PACE, ...asked };
    Object.assign(this, { doors, pace });
    this.types = [...types.map(typeThere), CHANGE];
    this.open = false;
    this.shut = false;
    this.closed = false;
    this.count = 0;
    /** @type {Map<string, Doc>} */
    this.docs = new Map();
    /** @type {Map<string, Doc>} */
    this.changes = new Map();
    /** @type {Map<string, string>} when each document was last changed */
    this.times = new Map();
    this.echoes = new Map();
    this.gather = new Gather({ patience: pace.together, through: (docs) => this.ear.news(this.take(docs)), lost: () => this.fetchAll() });
    this.stream = new Stream({
      doors,
      types: this.types,
      pace,
      heard: {
        fresh: () => this.fetchAll(),
        event: (event) => this.gather.add(event),
        caughtUp: () => !this.fetching && this.turn(true),
        broken: () => {
          this.gather.empty(); // half a change comes again, and whole
          this.turn(false);
        },
        shut: () => this.lock(),
      },
    });
  }

  /** @param {import('../lines.js').Ear} ear */
  listen(ear) {
    this.ear = ear;
    this.stream.run();
  }

  turn(open) {
    if (open) this.stream.settled();
    if (this.closed || this.open === open) return;
    this.open = open;
    this.ear.changed();
  }

  /** The sign-in has ended. What waits is kept until the same person has signed in again. */
  lock() {
    this.shut = true;
    this.open = false;
    this.ear.changed();
  }

  async fetchAll() {
    const mine = (this.fetching = Symbol());
    this.gather.hold(true);
    this.stream.hold(true); // what comes meanwhile is only held back, and goes if the line breaks
    const lists = await Promise.all(this.types.map((type) => this.doors.list(type))).catch(() => null);
    if (this.closed || this.fetching !== mine) return;
    this.fetching = undefined;
    if (!lists) {
      this.stream.after = null; // begin again from nothing: we have no whole picture to go on from
      this.gather.empty();
      this.gather.hold(false);
      this.stream.hold(false);
      return this.stream.drop();
    }
    for (const known of [this.docs, this.changes, this.times]) known.clear();
    this.take(lists.flat());
    this.stream.settled();
    this.open = true;
    this.ear.everything({ docs: shown([...this.docs.values()]), changes: [...this.changes.values()] });
    this.gather.hold(false);
    this.stream.hold(false);
    this.ear.changed();
  }

  /** What Barkpark says is so. Anything older than what we know is let go. @param {Record<string, any>[]} there @returns {import('../place.js').Told} */
  take(there) {
    const newer = there.filter((doc) => !(this.times.get(`${doc._type} ${doc._id}`) > doc._updatedAt));
    for (const doc of newer) this.times.set(`${doc._type} ${doc._id}`, doc._updatedAt);
    const docs = newer.filter((doc) => doc._type !== CHANGE).map(docHere);
    for (const doc of docs) this.docs.set(keyOf(doc), doc);
    const done = newer.filter((doc) => doc._type === CHANGE && !this.changes.has(doc._id)).sort((a, b) => (a._createdAt < b._createdAt ? -1 : 1));
    const changes = done.map(changeHere).filter(Boolean).map((change) => ({ ...change, order: -(this.count += 1) }));
    for (const change of changes) this.changes.set(change.id, change);
    for (const { undoes } of changes) if (this.changes.has(undoes)) this.changes.set(undoes, { ...this.changes.get(undoes), undone: true });
    for (const { id } of changes) this.echoes.get(id)?.();
    const touched = new Set(changes.flatMap(({ id, undoes }) => [id, undoes]));
    return { docs: shown(docs), changes: [...this.changes.values()].filter(({ id }) => touched.has(id)) };
  }

  /** @param {Sent} sent */
  async save(sent) {
    const undone = sent.undoes ? (this.changes.get(sent.undoes) ?? (await this.done(sent.undoes))) : null;
    if (sent.undoes && !undone) return; // what it would take back never came to be
    const edits = undone ? undone.back : sent.edits;
    const own = undone ? [undone] : sent.knows.map((id) => this.changes.get(id));
    /** @type {Map<Edit, string | undefined>} the version each edit is made from */
    const from = new Map(edits.map((edit) => [edit, edit.rev ?? this.docs.get(keyOf(edit))?.rev]));
    try {
      if (undone) for (const edit of edits) if (hasWords(edit)) from.set(edit, (await this.compare(edit, Object.keys(edit.set), own)).rev);
      await this.push(sent, edits, from, own);
      await this.hearIt(sent.id);
    } catch (error) {
      if (error instanceof NoAnswer) this.stream.drop(); // so the store says it is offline, and asks what came through
      if (error instanceof Refusal && undone && (await this.done(sent.id))) return this.hearIt(sent.id); // somebody else took it back
      throw error;
    }
  }

  /** Tries until Barkpark has taken it or has a reason not to. */
  async push(sent, edits, from, own) {
    for (let round = 1; ; round++) {
      const mutations = this.mutations(sent, edits, from);
      try {
        // Another round is another question, and Barkpark answers the same key with the same answer.
        return await this.ask(mutations, `${sent.key ?? sent.id}.${round}.${hash(JSON.stringify(mutations))}`);
      } catch (no) {
        if (!(no instanceof SaidNo)) throw no;
        if (await this.done(sent.id)) return; // an earlier try came through, and its answer didn't
        const edit = edits[no.details.index - 1];
        if (edit && round <= TRIES && /^(field_conflict|precondition_failed)$/.test(no.code)) {
          const fields = no.details.fields?.map(fieldHere) ?? Object.keys(edit.set);
          await this.compare(edit, fields, own);
          from.set(edit, no.details.actual);
        } else if (no.code !== 'rev_mismatch' || round > TRIES) throw refusal(no, edits);
      }
    }
  }

  /**
   * One question, asked until it is answered. "Wait" is no answer, and neither is a fault at Barkpark's end.
   * @param {object[]} mutations @param {string} key
   */
  async ask(mutations, key) {
    for (let go = 0; ; go++) {
      try {
        return await this.doors.save(mutations, key);
      } catch (no) {
        if (no.status === 401) {
          this.stream.close();
          this.lock();
          throw new NoAnswer('signed out');
        }
        const later = no.status === 429 || no.status >= 500 || no.code === 'idempotency_key_in_use';
        if (!later || go >= TRIES) throw no;
        await new Promise((done) => setTimeout(done, no.wait || this.pace.again * 2 ** go));
      }
    }
  }

  mutations(sent, edits, from) {
    const back = applyEdits(new Map(this.docs), edits);
    const does = edits.map((edit) => {
      const { id, set = {}, add } = edit;
      const type = typeThere(edit.type);
      if (!this.docs.has(keyOf(edit)) && edit.rev && edit.rev !== '0') throw refusal({ status: 404 }, []); // it was there when this was written
      if (!this.docs.has(keyOf(edit))) return { create: { _type: type, _id: id, ...fieldsThere({ ...set, ...add }) } };
      // Counting is right whatever is there from before. A value is right only if nobody else has put one there since.
      const guard = hasWords(edit) && { set: fieldsThere(set), ifRevisionID: from.get(edit), fence: 'fields' };
      return { patch: { id, type, ...guard, ...(hasAny(add) && { inc: fieldsThere(add) }) } };
    });
    return [{ create: changeThere(sent, edits.map(({ rev, ...edit }) => edit), back) }, ...does];
  }

  /**
   * Looks at what is there now. A value that isn't as the person saw it is somebody else's, unless it is what the
   * person just wrote, or wrote a moment ago in a change that was still on its way.
   * @param {Edit} edit @param {string[]} fields @param {(Doc | undefined)[]} own
   */
  async compare(edit, fields, own) {
    const { type, id, set } = edit;
    const there = await this.doors.read(typeThere(type), id);
    if (!there) throw refusal({ status: 404 }, []);
    const now = docHere(there);
    const wrote = (field) => own.findLast((change) => change?.edits.some((one) => keyOf(one) === keyOf(edit) && field in (one.set ?? {})));
    const clash = fields.flatMap((field) => {
      if (!(field in (set ?? {})) || sameContent(now[field] ?? null, set[field] ?? null)) return [];
      const mine = wrote(field)?.edits.find((one) => keyOf(one) === keyOf(edit)).set[field];
      return mine !== undefined && sameContent(now[field], mine) ? [] : [{ type, id, field, mine: set[field], theirs: now[field] }];
    });
    if (clash.length) throw somebodyFirst(clash);
    return now;
  }

  /** Whether a change has come through, asked of Barkpark itself. @param {string} id */
  async done(id) {
    const there = await this.doors.read(CHANGE, id);
    return there && changeHere(there);
  }

  /**
   * Waits for our own change to come in the stream, whole. Barkpark's answer to the save has the documents too, but
   * perhaps with half of somebody else's change in them.
   */
  async hearIt(id) {
    if (this.changes.has(id)) return;
    let timer;
    await new Promise((heard) => {
      this.echoes.set(id, heard);
      timer = setTimeout(heard, this.pace.echo);
    });
    clearTimeout(timer);
    this.echoes.delete(id);
    if (this.changes.has(id) || this.closed) return;
    await this.fetchAll();
    if (!this.changes.has(id)) throw new NoAnswer('saved, and not seen yet');
  }

  close() {
    this.closed = true;
    this.gather.empty();
    this.stream.close();
    this.doors.close();
  }
}

/** What the others get to see. We ourselves remember it as it is there, or we would save on top of something that isn't. @param {Doc[]} docs */
const shown = (docs) => docs.map(usable).filter(Boolean);

const hasAny = (fields) => Boolean(fields && Object.keys(fields).length);
const hasWords = ({ set }) => hasAny(set);

/** Short, and the same for the same text. Barkpark refuses a key that comes back with another question. @param {string} text */
function hash(text) {
  let sum = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(text)) sum = BigInt.asUintN(64, (sum ^ BigInt(byte)) * 0x100000001b3n);
  return sum.toString(36);
}
