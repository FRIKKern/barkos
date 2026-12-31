// The saving half of the stand-in: documents, versions, and what Barkpark does with a list of mutations.
// Written from the code at b40239d92c; the places are in docs/BARKPARK.md.

import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

export class No extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

const newRev = () => randomBytes(16).toString('hex');
const keyOf = (type, id) => `${type} ${id}`;
/** A moment as it is asked for, in Barkpark's microseconds. */
const inFull = (time) => time.replace(/(\.\d{3})Z$/, '$1000Z');

export class Documents {
  /** @param {Record<string, Record<string, number>>} floors the least a number may be, by type and field */
  constructor(floors = {}) {
    this.floors = floors;
    /** @type {Map<string, any>} */
    this.docs = new Map();
    /** @type {Map<string, any>} every version of everything, by rev */
    this.versions = new Map();
    this.events = [];
    /** ms. A test that is about days sets it. */
    this.clock = () => Date.now();
    this.last = 0;
  }

  /** Barkpark writes microseconds. Ours only have to grow. */
  now() {
    this.last = Math.max(this.last + 1, Math.round(this.clock() * 1000));
    return `${new Date(this.last / 1000).toISOString().slice(0, -1)}${String(this.last % 1000).padStart(3, '0')}Z`;
  }

  list(type) {
    return [...this.docs.values()].filter((doc) => doc._type === type);
  }

  read(type, id) {
    return this.docs.get(keyOf(type, id));
  }

  /** What was last saved under each id by then, whatever type it had. */
  asOf(ids, time) {
    const lasts = ids.map((id) => this.events.findLast((event) => event.documentId === id && event.at <= inFull(time)));
    return lasts.filter((event) => event && event.mutation !== 'delete').map(({ rev }) => this.versions.get(rev));
  }

  /** All or nothing. Gives the results, and the events in the order they were made. */
  apply(mutations) {
    const before = new Map(this.docs);
    const events = [];
    try {
      const results = mutations.map((mutation, index) => this.one(mutation, index, events));
      this.events.push(...events);
      return { results, events };
    } catch (no) {
      this.docs = before;
      if (no instanceof No && no.details) no.details.index ??= 0;
      throw no;
    }
  }

  one(mutation, index, events) {
    const [[verb, body]] = Object.entries(mutation);
    if (verb === 'create' || verb === 'createIfNotExists') {
      const { _type, _id, ...fields } = body;
      const there = this.read(_type, _id);
      if (there && verb === 'create') throw new No(409, 'conflict', 'document already exists');
      if (there) return { id: _id, operation: 'noop', document: there };
      return { id: _id, operation: 'createOrReplace', document: this.put(_type, _id, fields, null, events) };
    }
    if (verb === 'delete') {
      const there = this.read(body.type, body.id);
      if (!there && body.ifExists) return { id: body.id, operation: 'noop' };
      if (!there) throw new No(404, 'not_found', 'document not found');
      this.docs.delete(keyOf(body.type, body.id));
      events.push({ mutation: 'delete', type: body.type, documentId: body.id, rev: there._rev, previousRev: there._rev, last: there, at: this.now() });
      return { id: body.id, operation: 'delete', document: there };
    }
    if (verb !== 'patch') throw new No(400, 'malformed', 'request body is malformed');
    return { id: body.id, operation: 'update', document: this.patch(body, index, events) };
  }

  patch({ id, type, set = {}, inc = {}, ifRevisionID, fence }, index, events) {
    const there = this.read(type, id);
    if (!there) throw new No(404, 'not_found', 'document not found');
    if (ifRevisionID && ifRevisionID !== there._rev) {
      const seen = this.versions.get(ifRevisionID);
      const details = { expected: ifRevisionID, actual: there._rev, id, index };
      if (fence !== 'fields' || !seen) throw new No(412, 'precondition_failed', 'document revision mismatch', details);
      const fields = [...Object.keys(set), ...Object.keys(inc)].filter((field) => !isDeepStrictEqual(seen[field], there[field]));
      if (fields.length) throw new No(422, 'field_conflict', `another editor changed ${fields.join(', ')}`, { ...details, fields: fields.sort() });
    }
    const counted = Object.fromEntries(Object.entries(inc).map(([field, more]) => [field, (typeof there[field] === 'number' ? there[field] : 0) + more]));
    return this.put(type, id, { ...fieldsOf(there), ...set, ...counted, title: set.title ?? there.title }, there, events); // it never lets go of a title: mutations.ex:1267
  }

  put(type, id, fields, there, events) {
    for (const [field, least] of Object.entries(this.floors[type] ?? {}))
      if (fields[field] < least) throw new No(422, 'validation_failed', 'document failed validation', { [field]: [`/${field} Must be at least ${least}`] });
    const at = this.now();
    const doc = { ...fields, title: fields.title ?? null, _id: id, _type: type, _rev: newRev(), _draft: false, _publishedId: id, _createdAt: there?._createdAt ?? at, _updatedAt: at };
    this.docs.set(keyOf(type, id), doc);
    this.versions.set(doc._rev, doc);
    events.push({ mutation: 'publish', type, documentId: id, rev: doc._rev, previousRev: there?._rev ?? null, at });
    return doc;
  }
}

const fieldsOf = (doc) => Object.fromEntries(Object.entries(doc).filter(([field]) => !field.startsWith('_')));
