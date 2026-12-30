// A stand-in for Barkpark on the wire: the addresses we use, answering as its code at b40239d92c answers.
// It is not Barkpark. What running it on a real one showed is at the end of docs/BARKPARK.md.

import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Documents, No } from './fake-documents.js';

export const ORIGIN = 'http://127.0.0.1:18960';
/** What a page from another address may send, from dataset_cors.ex. */
const LET_THROUGH = ['x-bp-contract', 'authorization', 'content-type', 'x-requested-with', 'accept', 'if-match', 'if-none-match', 'idempotency-key', 'last-event-id'];

const SCOPE = '/w/kelvin/p/default/v1';
const HISTORY = '/w/kelvin/p/default/v2021-10-21/data/history/production/documents/';
const soon = () => new Promise((go) => setTimeout(go, 2));

export class FakeBarkpark {
  /** @param {{ start?: object[], floors?: object }} options `start` is documents as `create` takes them */
  constructor({ start = [], floors = {} } = {}) {
    this.people = new Map([
      ['nora@kelvin.example', { id: randomUUID(), name: 'Nora Lind', password: 'nora-in-the-test' }],
      ['mateo@kelvin.example', { id: randomUUID(), name: 'Mateo Cruz', password: 'mateo-in-the-test' }],
      ['priya@kelvin.example', { id: randomUUID(), name: 'Priya Nair', password: 'priya-in-the-test', guest: true }],
    ]);
    this.sessions = new Map();
    this.store = new Documents(floors);
    this.log = randomUUID();
    this.number = 0;
    this.events = [];
    this.streams = new Set();
    this.answers = new Map();
    /** What has been asked: [method, path without the question, status]. */
    this.asked = [];
    /** Things to do instead of saving, first come first served: (person) => No | null. */
    this.instead = [];
    this.saves = 0;
    if (start.length) this.announce(this.store.apply(start.map((create) => ({ create }))).events);
    this.server = createServer((ask, answer) => this.answer(ask, answer));
  }

  async open() {
    await new Promise((ready) => this.server.listen(0, '127.0.0.1', ready));
    this.site = `http://127.0.0.1:${this.server.address().port}`;
    return this;
  }

  async close() {
    this.server.closeAllConnections();
    await new Promise((done) => this.server.close(done));
  }

  async answer(ask, answer) {
    const url = new URL(ask.url, this.site);
    if (ask.method === 'OPTIONS') {
      const allowed = ask.headers.origin === ORIGIN && { 'access-control-allow-origin': ORIGIN, 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'access-control-allow-headers': LET_THROUGH.join(', ') };
      return answer.writeHead(204, allowed || {}).end();
    }
    const say = (status, body, headers = {}) => {
      this.asked.push([ask.method, url.pathname, status]);
      answer.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': ORIGIN, ...headers });
      answer.end(JSON.stringify(body));
    };
    try {
      let text = '';
      for await (const piece of ask) text += piece;
      const person = this.sessions.get(ask.headers.authorization?.replace('Bearer ', ''));
      const { status = 200, body, headers } = await this.route(ask, url, text && JSON.parse(text), person, answer);
      if (body) say(status, body, headers);
    } catch (no) {
      if (!(no instanceof No)) throw no;
      const { status, code, message, details, wait } = no;
      say(status, { error: { code, message, ...(details && { details }) } }, wait && { 'retry-after': String(wait) });
    }
  }

  async route(ask, url, body, person, answer) {
    const { pathname } = url;
    if (pathname === '/v1/auth/login') return this.signIn(body);
    if (!person) throw new No(401, 'unauthorized', 'missing or invalid token');
    if (pathname === '/v1/auth/me') return { body: { user: { id: person.id, email: person.email, confirmed: true, mfa: false, display_name: person.name } } };
    if (pathname === '/v1/auth/logout') return this.signOut(person);
    if (person.guest) throw new No(403, 'forbidden', 'caller is not a member of this workspace');
    if (pathname.startsWith(HISTORY)) return { body: await this.past(pathname.slice(HISTORY.length).split(',').map(decodeURIComponent), url.searchParams.get('time')) };
    const [door, , type, id] = pathname.slice(`${SCOPE}/data/`.length).split('/');
    if (pathname === `${SCOPE}/search/production`) return { body: this.search(url.searchParams.get('q')) };
    if (door === 'query') return { body: { result: this.page(type, url.searchParams) } };
    if (door === 'doc') {
      const doc = this.store.read(type, decodeURIComponent(id));
      if (!doc) throw new No(404, 'not_found', 'document not found');
      return { body: { result: doc } };
    }
    if (door === 'listen') return this.listen(ask, url, answer, person);
    if (door === 'mutate') return this.save(ask, body, person);
    throw new No(404, 'not_found', `the stand-in has no door ${pathname}`);
  }

  /** Things as they were. This door leaves out a title that is null, where the others say so. An empty one stays (`history_controller.ex:271`). */
  past(ids, time) {
    if (ids.length > 100) throw new No(400, 'malformed', 'request body is malformed');
    return { documents: this.store.asOf(ids, time).map(({ _draft, _publishedId, title, ...doc }) => ({ ...doc, ...(title !== null && { title }) })) };
  }

  signIn({ email, password }) {
    const person = this.people.get(email);
    if (person?.password !== password) throw new No(401, 'invalid_credentials', 'email or password is incorrect');
    const token = randomUUID();
    this.sessions.set(token, { ...person, email, token });
    return { status: 201, body: { token, user: { id: person.id, email } } };
  }

  signOut({ token }) {
    this.sessions.delete(token);
    for (const stream of this.streams) if (stream.person.token === token) stream.end('event: unauthorized\ndata: {}\n\n');
    return { body: { ok: true, revoked: 1 } };
  }

  page(type, asked) {
    const all = this.store.list(type);
    const [offset, limit] = [Number(asked.get('offset') ?? 0), Number(asked.get('limit') ?? 100)];
    const documents = all.slice(offset, offset + limit);
    return { perspective: 'published', documents, count: documents.length, limit, offset, hasMore: offset + limit < all.length };
  }

  search(words) {
    const hits = [...this.store.docs.values()].filter((doc) => JSON.stringify(doc).toLowerCase().includes(words.toLowerCase()));
    return { query: words, results: { documents: { hits: hits.map(({ _id, _type, title }) => ({ _id, _type, title })), total: hits.length } }, searchEventId: null };
  }

  /** The same key: the same answer, a refusal too. The same key with another question: no. */
  async save(ask, body, person) {
    const key = ask.headers['idempotency-key'];
    const known = key && this.answers.get(`${person.id} ${key}`);
    if (known && !isDeepStrictEqual(known.body, body)) throw new No(422, 'idempotency_key_reused', 'this key was used for another request');
    if (known?.busy) throw new No(409, 'idempotency_key_in_use', 'a request with this key is still running');
    if (known) return { ...known.said, headers: { ...known.said.headers, 'idempotency-replay': 'true' } };
    const mark = { body, busy: true };
    if (key) this.answers.set(`${person.id} ${key}`, mark);
    this.saves += 1;
    await this.slow?.();
    const said = this.judge(body, person);
    if (said.status >= 500 || said.status === 429) this.answers.delete(`${person.id} ${key}`);
    Object.assign(mark, { busy: false, said });
    return said;
  }

  judge({ mutations }, person) {
    try {
      const no = this.instead.shift()?.(person);
      if (no) throw no;
      const { results, events } = this.store.apply(mutations);
      this.announce(events, person);
      return { status: 200, body: { transactionId: randomUUID(), results } };
    } catch (no) {
      if (!(no instanceof No)) throw no;
      const { status, code, message, details, wait } = no;
      return { status, body: { error: { code, message, details } }, headers: wait && { 'retry-after': String(wait) } };
    }
  }

  /** Each document is told of by itself, one after the other, and nothing says which belong together. */
  async announce(events, person) {
    const numbered = events.map((event) => ({ ...event, eventId: (this.number += 1) }));
    this.events.push(...numbered);
    for (const event of numbered) {
      await this.between?.(event);
      if (this.swallow?.(event)) continue;
      for (const stream of this.streams) stream.tell(event, person);
    }
  }

  async listen(ask, url, answer, person) {
    const types = url.searchParams.get('types')?.split(',');
    const after = ask.headers['last-event-id'];
    const frame = ({ last, at, ...event }) =>
      `id: ${event.eventId}\nevent: mutation\ndata: ${JSON.stringify({ ...event, result: this.store.read(event.type, event.documentId) ?? last })}\n\n`;
    const wanted = (event) => !types || types.includes(event.type);
    answer.writeHead(200, { 'content-type': 'text/event-stream', 'access-control-allow-origin': ORIGIN });
    const head = this.number;
    answer.write(`id: ${head}\nevent: welcome\ndata: ${JSON.stringify({ type: 'welcome', eventLogId: this.log })}\n\n`);
    if (this.stumble?.()) return answer.end();
    const missed = after === undefined ? [] : this.events.filter((event) => event.eventId > Number(after) && event.eventId <= head);
    for (const event of missed.filter(wanted)) answer.write(frame(event));
    answer.write(`event: replay-finished\ndata: ${JSON.stringify({ type: 'replay-finished', lastEventId: missed.at(-1)?.eventId ?? Number(after ?? head) })}\n\n`);
    const stream = {
      person,
      tell: (event) => event.eventId > head && wanted(event) && answer.write(frame(event)),
      end: (text) => this.streams.delete(stream) && answer.end(text),
    };
    this.streams.add(stream);
    answer.on('close', () => this.streams.delete(stream));
    await soon();
    return {};
  }

  /** The machine blinks: every stream ends in the middle of nothing. */
  breakStreams(text = '') {
    for (const stream of this.streams) stream.end(text);
  }
}
