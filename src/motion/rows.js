/**
 * Rows that come, go and change places.
 *
 * Three beats, so no words ever lie on other words: first what leaves goes out; then the new order is drawn and what
 * stays closes up on the spring; then what is new comes in, when there is room for it.
 *
 * @typedef {object} List
 * @property {Element} box
 * @property {string} rows a selector
 * @property {(row: HTMLElement) => string} key what makes a row the same row, before and after
 */

const NEARLY = 5; // px a row may still have to go when a new one comes in beside it

export class Rows {
  /** @param {import('./moves.js').Moves} moves */
  constructor(moves) {
    this.moves = moves;
    this.motion = moves.motion;
    this.T = moves.T;
    /** @type {WeakSet<Element>} rows on their way out */
    this.going = new WeakSet();
    /** @type {WeakMap<Element, import('./clock.js').Due>} what a row, or a whole list, is waiting for */
    this.waits = new WeakMap();
    /** @type {WeakMap<Element, number>} new rows that aren't seen yet, and the moment there is room for them */
    this.unseen = new WeakMap();
  }

  /** @param {Element} element */
  forget(element) {
    this.waits.get(element)?.off();
    this.waits.delete(element);
    this.unseen.delete(element);
  }

  /** @param {Element} element @param {number} ms @param {() => void} run */
  wait(element, ms, run) {
    this.forget(element);
    this.waits.set(element, this.motion.after(ms, () => (this.waits.delete(element), run())));
  }

  /**
   * Can be asked again at any moment: a row that then stays after all gets its light back.
   * @param {List} list
   * @param {(row: HTMLElement) => boolean} leaves
   * @param {() => void} change draws the new order
   * @param {{ name?: string, lead?: string }} [more] `lead`: the one that travels far goes first, over the others
   */
  change(list, leaves, change, more = {}) {
    const rows = [...list.box.querySelectorAll(list.rows)];
    const out = rows.filter(leaves);
    if (more.name) this.motion.begin(more.name);
    this.forget(list.box);
    for (const row of rows)
      if (this.going.has(row) && !out.includes(row)) {
        this.going.delete(row);
        this.moves.fade(row, null, 1, this.T.light.goes);
      }
    const go = () => this.shift(list, change, more);
    if (!out.length) return go();
    for (const row of out) {
      this.forget(row);
      this.going.add(row);
      this.moves.fade(row, null, 0, this.T.light.goes);
    }
    this.wait(list.box, this.T.light.goes, go);
  }

  /**
   * Whatever `change` does to the order, everything is seen to go from where it stood.
   * @param {List} list @param {() => void} change @param {{ name?: string, lead?: string }} [more]
   */
  shift({ box, rows, key }, change, { name, lead } = {}) {
    const all = () => /** @type {HTMLElement[]} */ ([...box.querySelectorAll(rows)]);
    const before = new Map(all().map((row) => [key(row), this.standing(row)]));
    /** Still to come from the time before: they keep their moment, or a page that is changed all the time would never show them. */
    const late = new Map(all().filter((row) => this.unseen.has(row)).map((row) => [row, this.unseen.get(row)]));
    for (const row of all()) this.forget(row);
    change();
    let left = 1;
    const end = () => void (--left || !name || this.motion.end(name));
    let farthest = 0;
    const fresh = [];
    for (const row of all()) {
      const was = before.get(key(row));
      if (!was || was.going || late.has(row)) {
        fresh.push({ row, brandNew: !was });
        continue;
      }
      // drawn anew while it was on its way out, it comes up again from the light it had
      if (was.light < 1 && was.row !== row) this.moves.value(row, 'o').set(was.light).to(1, { light: this.T.light.goes });
      const y = this.moves.value(row, 'y');
      const from = was.top - (row.getBoundingClientRect().top - y.now);
      if (Math.abs(from) < 0.5 && !y.live) continue;
      left += 1;
      farthest = Math.max(farthest, Math.abs(from));
      this.send(row, from, was.speed, { first: key(row) === lead, waits: lead !== undefined, end });
    }
    const room = farthest && !this.motion.calm ? this.roomIn(farthest) : 0;
    for (const { row, brandNew } of fresh) {
      left += 1;
      this.comeIn(row, brandNew ? room : Math.max(0, (late.get(row) ?? 0) - this.motion.now()), end);
    }
    end();
  }

  /** @param {HTMLElement} row */
  standing(row) {
    const { y, o } = this.moves.held(row);
    return { row, top: row.getBoundingClientRect().top, speed: y?.speed() ?? 0, light: o?.at() ?? 1, going: this.going.has(row) };
  }

  send(row, from, speed, { first, waits, end }) {
    const y = this.moves.value(row, 'y');
    y.set(from);
    if (first) row.classList.add('over');
    const go = () => y.to(0, { rest: this.T.rest.up, speed, done: () => (row.classList.remove('over'), end()) });
    if (waits && !first && !this.motion.calm) this.wait(row, this.T.follow, go);
    else go();
  }

  /** ms until rows that have this far to go are out of the way, all but the last few px. @param {number} far */
  roomIn(far) {
    return Math.max(this.T.light.goes, (this.T.rest.up * Math.log(far / NEARLY)) / Math.log(100));
  }

  comeIn(row, ms, end) {
    this.moves.fade(row, 0, 0, 1);
    const come = () => this.moves.fade(row, null, 1, this.T.light.come, end);
    if (!ms) return come();
    this.wait(row, ms, () => (this.unseen.delete(row), come()));
    this.unseen.set(row, this.motion.now() + ms);
  }
}
