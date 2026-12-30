import { docsOf, keyOf } from './contract.js';
import { sameContent } from './edits.js';

/**
 * What is true, and what the eye has come to.
 *
 * The store is true at once. This stands between it and the apps, and lets the picture follow: in a change the amounts
 * travel, and every word in it turns in the one frame where they land. Because every app watches through here, a figure in
 * a table, a bar on a page and a sentence that counts them are always the same number.
 *
 * `listen({ value, truth, moment })`:
 *   start  the first answer, once the store knows; value and truth are the same
 *   clear  the way is clear: a longer text may begin to change to what is true
 *   count  the amounts in value have moved on, once for every picture
 *   near   it lands in a moment: what will turn may step back. Not told when it lands at once
 *   land   value is what is true. Nothing moves in it after this
 *
 * @typedef {'start' | 'clear' | 'count' | 'near' | 'land'} Moment
 * @typedef {{ value: any, truth: any, moment: Moment }} Seen
 * @typedef {{ listen(seen: Seen): void, value: any, truth: any, started: boolean, stop(): void }} Watcher
 * @typedef {{ value: import('../motion/value.js').Value, seen: number, goal: number, close: number }} Amount an amount on its way.
 *   `close`: how near its goal it has landed
 */

/** Which fields of which type are amounts: numbers a person follows with their eyes. */
const AMOUNTS = { market: ['stock'] };

export class Pace {
  /** @param {import('./contract.js').Store} store @param {import('../motion/motion.js').Motion} motion */
  constructor(store, motion) {
    this.store = store;
    this.motion = motion;
    /** @type {Set<Watcher>} */
    this.watchers = new Set();
    /** @type {Set<Watcher>} those who have been told something new and haven't seen it land */
    this.behind = new Set();
    /** @type {Map<string, Amount>} */
    this.amounts = new Map();
    this.clearAt = 0;
    this.acting = false;
    this.told = false;
    /** @type {import('../motion/clock.js').Due[]} */
    this.steps = [];
    /** @type {(() => void) | undefined} */
    this.whenLanded = undefined;
    /** Called each time everything has landed. */
    this.onLand = () => {};
  }

  /** @param {import('./contract.js').Query} query @param {(seen: Seen) => void} listen @returns {() => void} */
  watch(query, listen) {
    const watcher = { listen, value: undefined, truth: undefined, started: false, stop() {} };
    this.watchers.add(watcher);
    watcher.stop = this.store.watch(query, ({ value }) => this.arrive(watcher, value));
    return () => {
      watcher.stop();
      this.watchers.delete(watcher);
      this.behind.delete(watcher);
    };
  }

  /** Only a button shows the next change for this long. @param {number} ms */
  hold(ms) {
    this.clearAt = this.motion.now() + ms;
  }

  /**
   * @param {import('./contract.js').Change} change
   * @param {{ landed?: () => void, back?: boolean, written?: boolean }} [how] `landed`: called when the eye has come to it.
   *   `back`: it takes something back, so the words turn at once and the amounts follow.
   *   `written`: somebody wrote the number here and has seen it already, so everything lands at once
   */
  commit(change, { landed, back = false, written = false } = {}) {
    return this.act(() => this.store.commit(change), { back, written }, landed);
  }

  /** @param {string} id the change to take back */
  undo(id) {
    return this.act(() => this.store.undo(id), { back: true });
  }

  /** @template R @param {() => R} make @param {{ back?: boolean, written?: boolean }} how @param {() => void} [whenLanded] @returns {R} */
  act(make, how, whenLanded) {
    this.acting = true;
    const made = make();
    this.acting = false;
    this.whenLanded = whenLanded;
    if (this.told) this.follow(how);
    return made;
  }

  /** @param {Watcher} watcher @param {any} truth */
  arrive(watcher, truth) {
    if (truth === undefined) return;
    const same = watcher.started && sameContent(truth, watcher.truth);
    watcher.truth = truth;
    if (!watcher.started) {
      watcher.started = true;
      watcher.value = this.asSeen(truth);
      if (this.amounts.size) this.behind.add(watcher); // it opened in the middle of something, and follows from here
      return watcher.listen({ value: watcher.value, truth, moment: 'start' });
    }
    if (same) return;
    this.behind.add(watcher);
    // from somewhere else: the watchers are told one after the other, so wait until all of them know
    if (!this.acting && !this.told) this.motion.after(0, () => this.told && this.follow());
    this.told = true;
  }

  /** A new change takes over whatever was still on its way. @param {{ back?: boolean, written?: boolean }} [how] */
  follow({ back = false, written = false } = {}) {
    const { after, now, T } = this.motion;
    const wait = back || written ? 0 : Math.max(0, this.clearAt - now());
    this.told = false;
    this.clearAt = 0;
    for (const step of this.steps) step.off();
    // from now on every amount is where the eye has it, also for a window that opens before they start
    const goals = written ? new Map() : this.goals();
    for (const key of [...this.amounts.keys()]) if (!goals.has(key)) this.drop(key);
    const starts = [...goals].map(([key, { from, goal }]) => {
      // it leaves the way it landed: the first twentieth is taken at once, so what the amount decides turns with the words
      const skipped = back && !this.amounts.get(key)?.value.live ? (goal - from) * T.landed : 0;
      return this.prepare(key, from + skipped, goal, back ? T.rest.away : T.rest.carry);
    });
    const clear = () => this.tell('clear');
    const near = () => this.tell('near');
    const travel = () => {
      this.steps = [];
      if (back) this.tell('land');
      this.motion.begin('move');
      for (const start of starts) start();
      if (!this.amounts.size) return this.land();
      if (!back) this.steps = [after(Math.max(0, this.landsIn() - T.land.out), near)];
    };
    this.steps = wait ? [after(Math.max(0, wait - T.word.out), clear), after(wait, travel)] : [];
    if (wait && !goals.size) this.steps.push(after(Math.max(0, wait - T.land.out), near));
    if (wait) return;
    clear();
    travel();
  }

  /** An amount stops travelling, and nothing it was told to do comes later. @param {string} key @returns {boolean} whether it was on its way */
  drop(key) {
    const amount = this.amounts.get(key);
    if (!amount) return false;
    this.amounts.delete(key);
    amount.value.show = () => {};
    amount.value.set(amount.goal);
    return true;
  }

  /** Every amount that isn't yet where it is true. None at all is not an amount: a market with nothing waits for customs, and has never been a little short. */
  goals() {
    const goals = new Map();
    for (const watcher of this.behind) {
      const old = new Map(docsOf(watcher.value).map((doc) => [doc.id, doc]));
      for (const doc of docsOf(watcher.truth))
        for (const field of AMOUNTS[doc.type] ?? []) {
          const key = `${keyOf(doc)} ${field}`;
          const from = this.amounts.get(key)?.seen ?? old.get(doc.id)?.[field] ?? doc[field];
          if (from && doc[field] && from !== doc[field]) goals.set(key, { from, goal: doc[field] });
        }
    }
    return goals;
  }

  /** Makes an amount ready where it is, and gives back what sends it off. @param {string} key @param {number} from @param {number} goal @param {number} rest */
  prepare(key, from, goal, rest) {
    const amount = this.amounts.get(key) ?? { value: this.motion.value(from), seen: from };
    const { value } = amount;
    if (!value.live) value.set(from);
    Object.assign(amount, { goal, close: Math.abs(goal - from) * this.motion.T.landed });
    // turned round, it runs on a little the way it was going, but never past anything that was true
    const ends = [from, goal, value.goal];
    const low = Math.min(...ends);
    const high = Math.max(...ends);
    const land = () => {
      if (this.drop(key) && !this.amounts.size) this.land();
    };
    this.amounts.set(key, amount);
    value.show = (x) => {
      amount.seen = Math.min(high, Math.max(low, x));
      if (Math.abs(goal - amount.seen) <= amount.close) land();
      else this.count();
    };
    return () => value.to(goal, { rest, done: land });
  }

  /** ms until the last amount lands. A movement is known in advance, so this only looks ahead along it. */
  landsIn() {
    const now = this.motion.now();
    const isThere = (t) => [...this.amounts.values()].every(({ value, goal, close }) => Math.abs(goal - value.at(t)) <= close);
    let ms = 0;
    while (ms < 2000 && !isThere(now + ms)) ms += 4;
    return ms;
  }

  /** However many amounts moved, everybody is told once for each picture. */
  count() {
    if (this.counting) return;
    this.counting = true;
    this.motion.clock.drawn(() => {
      this.counting = false;
      if (this.amounts.size) this.tell('count');
    });
  }

  land() {
    const { whenLanded } = this;
    this.whenLanded = undefined;
    this.tell('land');
    this.behind.clear();
    this.onLand();
    this.motion.end('move');
    whenLanded?.();
  }

  /** @param {Moment} moment */
  tell(moment) {
    for (const watcher of [...this.behind]) {
      if (!this.watchers.has(watcher)) continue;
      if (moment !== 'clear') watcher.value = this.asSeen(moment === 'land' ? watcher.truth : watcher.value);
      watcher.listen({ value: watcher.value, truth: watcher.truth, moment });
    }
  }

  /** The same things, with the amounts the eye has come to. */
  asSeen(value) {
    if (!this.amounts.size) return value;
    const see = (doc) => {
      const fields = (AMOUNTS[doc.type] ?? []).filter((field) => this.amounts.has(`${keyOf(doc)} ${field}`));
      if (!fields.length) return doc;
      return { ...doc, ...Object.fromEntries(fields.map((field) => [field, this.amounts.get(`${keyOf(doc)} ${field}`).seen])) };
    };
    return Array.isArray(value) ? value.map(see) : value && see(value);
  }
}
