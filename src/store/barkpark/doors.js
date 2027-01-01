/**
 * Barkpark's addresses, as they are at the version in docs/BARKPARK.md. Each function is one door.
 *
 * @typedef {object} Place
 * @property {string} site its address, without a stroke at the end
 * @property {string} [scope] the workspace and project
 * @property {string} [dataset]
 */

/** No answer came: the net is gone, or the answer got lost. The change may have been saved all the same. */
export class NoAnswer extends Error {}

/** Barkpark answered, and it wasn't yes. */
export class SaidNo extends Error {
  /** @param {number} status @param {{ code?: string, message?: string, details?: any }} error @param {number} wait ms, if it asked for that */
  constructor(status, error, wait) {
    super(error.message ?? `Barkpark answered ${status}`);
    this.status = status;
    this.code = error.code ?? '';
    this.details = error.details ?? {};
    this.wait = wait;
  }
}

/** How long an ordinary answer may take before we call it lost. */
const PATIENCE = 15_000;
/** Bytes. A browser lets 64 KB outlive the page, all in all, and refuses what goes beyond at once. A little is left over. */
const OUTLIVES = 60 * 1024;
const bytes = (text) => new TextEncoder().encode(text).length;

export class Doors {
  /** @param {Place & { token?: string, isOn?: () => boolean, fetch?: typeof fetch }} options `isOn`: whether they are still signed in. Nothing is saved for somebody who isn't */
  constructor({ site, scope = '/w/kelvin/p/default', dataset = 'production', token, isOn = () => true, fetch: ask = globalThis.fetch }) {
    this.site = site;
    this.data = (door) => `${scope}/v1/data/${door}/${dataset}`;
    this.history = `${scope}/v2021-10-21/data/history/${dataset}/documents`;
    this.search = `${scope}/v1/search/${dataset}`;
    this.token = token;
    this.isOn = isOn;
    this.fetch = (...all) => ask(...all);
    this.closing = new AbortController();
    /** Bytes on their way that will get there also if the page goes. */
    this.outliving = 0;
  }

  /** @param {string} path @param {{ method?: string, body?: string, headers?: Record<string, string>, signal?: AbortSignal, keepalive?: boolean, isLeft?: boolean }} [options] `isLeft`: it goes on when we close */
  async knock(path, { headers, signal, isLeft = false, ...rest } = {}) {
    const signals = [...(isLeft ? [] : [this.closing.signal]), signal ?? AbortSignal.timeout(PATIENCE)];
    const ours = { ...(this.token && { authorization: `Bearer ${this.token}` }), ...(rest.body && { 'content-type': 'application/json' }), ...headers };
    try {
      return await this.fetch(this.site + path, { ...rest, headers: ours, signal: AbortSignal.any(signals), cache: 'no-store' });
    } catch (error) {
      throw new NoAnswer(error.message);
    }
  }

  async ask(path, options) {
    const answer = await this.knock(path, options);
    const text = await answer.text().catch((error) => { throw new NoAnswer(error.message); });
    let body = {};
    try {
      body = JSON.parse(text);
    } catch {
      // A page from something on the way, not from Barkpark. Its status still says what we need.
    }
    if (!answer.ok) throw new SaidNo(answer.status, body.error ?? {}, 1000 * Number(answer.headers.get('retry-after') ?? 0));
    return body;
  }

  signIn = (email, password) => this.ask('/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  signOut = () => this.ask('/v1/auth/logout', { method: 'DELETE' });
  me = () => this.ask('/v1/auth/me');

  /** Whether anybody answers at all, whatever they say. @param {number} within ms */
  anybody(within) {
    return this.knock('/v1/auth/me', { signal: AbortSignal.timeout(within) }).then(() => true, () => false);
  }

  /** Everything of a type. @param {string} type */
  async list(type) {
    const docs = [];
    for (let offset = 0; ; offset = docs.length) {
      const { result } = await this.ask(`${this.data('query')}/${type}?perspective=published&limit=1000&offset=${offset}&order=_createdAt:asc`);
      docs.push(...result.documents);
      if (!result.hasMore || !result.documents.length) return docs;
    }
  }

  /** One document, or null. @param {string} type @param {string} id */
  read(type, id) {
    return this.ask(`${this.data('doc')}/${type}/${encodeURIComponent(id)}?perspective=published`).then(
      (answer) => answer.result,
      (error) => {
        if (error.status === 404) return null;
        throw error;
      },
    );
  }

  /**
   * Things as they were at a moment, a hundred at most. What wasn't there is left out. Barkpark goes by the id alone: of two
   * kinds with one id only the one that was saved last comes. The date in the address is what tells this door from another.
   * @param {string[]} ids @param {string} time
   */
  asOf(ids, time) {
    return this.ask(`${this.history}/${ids.map(encodeURIComponent).join(',')}?time=${encodeURIComponent(time)}`).then(({ documents }) => documents);
  }

  /** All of them or none. The same key with the same body gives the first answer again. @param {object[]} mutations @param {string} key */
  async save(mutations, key) {
    if (this.closing.signal.aborted || !this.isOn()) throw new NoAnswer('closed');
    const body = JSON.stringify({ mutations });
    // what somebody wrote just before they left gets there although they have gone, as far as the browser lets it
    const size = bytes(body);
    const keepalive = this.outliving + size <= OUTLIVES;
    if (keepalive) this.outliving += size;
    try {
      return await this.ask(this.data('mutate'), { method: 'POST', body, headers: { 'idempotency-key': key }, keepalive, isLeft: true });
    } finally {
      if (keepalive) this.outliving -= size;
    }
  }

  /** @param {string} words */
  find = (words) => this.ask(`${this.search}?surfaces=documents&view=brief&limit=20&disableSearchIntel=1&q=${encodeURIComponent(words)}`);

  /** The stream of changes. It stays open, so only the caller decides when to give up. */
  listen(types, after, signal) {
    const headers = { accept: 'text/event-stream', ...(after != null && { 'last-event-id': String(after) }) };
    return this.knock(`${this.data('listen')}?perspective=published&types=${types.join(',')}`, { headers, signal });
  }

  close() {
    this.closing.abort();
  }
}
