/**
 * One clock for everything that moves. It sleeps when nothing does.
 *
 * What falls due happens at its own moment, also between two pictures, and then every moving value is shown as it is now.
 * A camera can hold the clock and step it picture by picture (see camera.js).
 */

/** @typedef {{ frame(t: number): void, live: boolean }} Moving */
/** @typedef {{ at: number, run(): void, off(): void }} Due */

export class Clock {
  /** @param {Window} window */
  constructor(window) {
    this.window = window;
    this.origin = window.performance.now();
    this.last = 0;
    /** @type {number | null} the moment the clock is held at, or null while it runs */
    this.held = null;
    this.calm = false;
    /** @type {Set<Moving>} */
    this.moving = new Set();
    /** @type {Set<Due>} */
    this.waiting = new Set();
    /** @type {(() => void)[]} */
    this.pictures = [];
    this.asked = false;
  }

  now() {
    return this.held ?? Math.max(this.last, this.window.performance.now() - this.origin);
  }

  get busy() {
    return this.moving.size + this.waiting.size > 0;
  }

  /** @param {Moving} value */
  add(value) {
    this.moving.add(value);
    this.wake();
  }

  /** @param {Moving} value */
  drop(value) {
    this.moving.delete(value);
  }

  /** Do something later. @param {number} ms @param {() => void} run @returns {Due} */
  after(ms, run) {
    const due = { at: this.now() + ms, run, off: () => void this.waiting.delete(due) };
    this.waiting.add(due);
    this.wake();
    return due;
  }

  /** Do something when the next picture has been drawn. @param {() => void} run */
  drawn(run) {
    this.pictures.push(run);
    this.wake();
  }

  wake() {
    if (this.asked || this.held !== null) return;
    this.asked = true;
    this.window.requestAnimationFrame((stamp) => this.tick(stamp));
  }

  /** @param {number} stamp */
  tick(stamp) {
    this.asked = false;
    if (this.held !== null) return;
    this.last = Math.max(this.last, stamp - this.origin);
    this.step(this.last);
    if (this.busy || this.pictures.length) this.wake();
  }

  /** @param {number} t */
  step(t) {
    for (let guard = 0; guard < 500; guard++) {
      const due = this.next(t);
      if (!due) break;
      this.waiting.delete(due);
      const { held } = this;
      this.held = due.at;
      try {
        due.run();
      } finally {
        this.held = held;
      }
    }
    for (const value of [...this.moving]) if (value.live) value.frame(t);
    for (const run of this.pictures.splice(0)) run();
  }

  /** The first thing that falls due by t. @param {number} t */
  next(t) {
    let first = null;
    for (const due of this.waiting) if (due.at <= t && (!first || due.at < first.at)) first = due;
    return first;
  }
}
