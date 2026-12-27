import { T } from './tokens.js';

const DAMPING = T.damping;
const SWING = Math.sqrt(1 - DAMPING * DAMPING) / DAMPING;
const TO_ONE_PERCENT = Math.log(100);

/**
 * The curve for light, cubic-bezier(start, 0, .2, 1). `start` is .2 unless something asks for a softer or steeper beginning.
 * @param {number} k how much of the time has gone, 0 to 1
 * @param {number} [start]
 */
export function curve(k, start = 0.2) {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  let low = 0;
  let high = 1;
  let u = k;
  for (let i = 0; i < 18; i++) {
    const x = 3 * (1 - u) * (1 - u) * u * start + 3 * (1 - u) * u * u * 0.2 + u * u * u;
    if (x < k) low = u;
    else high = u;
    u = (low + high) / 2;
  }
  return 3 * (1 - u) * u * u + u * u * u;
}

/**
 * A number that moves. It is solved, not stepped: place and speed are known exactly at any moment, so a movement can be
 * turned round from where it is, at the speed it has.
 *
 * @typedef {object} Way
 * @property {number} [rest] go by the spring; ms until 1 % is left
 * @property {number} [light] go by the curve for light; ms for a whole fade
 * @property {number} [full] what counts as a whole fade, when it is less than from 0 to 1
 * @property {number} [start] the beginning of the curve
 * @property {number} [speed] leave at this speed (per second) and not at the one it has
 * @property {() => void} [done] when it has come to rest
 * @property {() => void} [near] when 2 % is left
 */
export class Value {
  /**
   * @param {import('./clock.js').Clock} clock
   * @param {number} at
   * @param {(x: number) => void} [show]
   * @param {number} [eps] how close is close enough
   */
  constructor(clock, at, show = () => {}, eps = 0.001) {
    this.clock = clock;
    this.from = this.to_ = this.now = at;
    this.show = show;
    this.eps = eps;
    this.live = false;
  }

  /** Where it is going, or stands. */
  get goal() {
    return this.to_;
  }

  /** @param {number} [t] */
  at(t = this.clock.now()) {
    if (!this.live) return this.to_;
    if (this.fade) return this.from + (this.to_ - this.from) * curve((t - this.since) / this.fade, this.start);
    if (t >= this.until) return this.to_;
    const s = Math.max(0, t - this.since) / 1000;
    const turn = this.swing * s;
    return this.to_ + Math.exp(-this.pull * s) * ((this.from - this.to_) * Math.cos(turn) + this.side * Math.sin(turn));
  }

  /** Per second. @param {number} [t] */
  speed(t = this.clock.now()) {
    if (!this.live) return 0;
    if (this.fade) return (this.at(t + 1) - this.at(t - 1)) * 500;
    if (t >= this.until) return 0;
    const s = Math.max(0, t - this.since) / 1000;
    const turn = this.swing * s;
    const off = this.from - this.to_;
    return (
      Math.exp(-this.pull * s) *
      ((this.side * this.swing - this.pull * off) * Math.cos(turn) - (off * this.swing + this.pull * this.side) * Math.sin(turn))
    );
  }

  /** Send it somewhere from wherever it is. @param {number} goal @param {Way} way */
  to(goal, way = {}) {
    const t = this.clock.now();
    const place = this.at(t);
    const speed = way.speed ?? (way.light ? 0 : this.speed(t));
    const gap = goal - place;
    this.from = place;
    this.to_ = goal;
    this.since = t;
    this.done = way.done;
    this.near = way.near;
    this.start = way.start;
    this.gap = Math.abs(gap) || 1;
    if (way.light) {
      if (Math.abs(gap) < this.eps) return this.rest_();
      this.fade = Math.max(1, way.light * Math.min(1, Math.abs(gap) / (way.full || 1)));
      this.until = t + this.fade;
    } else {
      if (this.clock.calm) return this.rest_(); // reduced motion: things don't travel, only light does
      this.fade = 0;
      this.pull = TO_ONE_PERCENT / ((way.rest ?? T.rest.short) / 1000);
      this.swing = this.pull * SWING;
      this.side = (speed - this.pull * gap) / this.swing;
      const reach = Math.hypot(gap, this.side);
      if (reach < this.eps) return this.rest_();
      this.until = t + (Math.log(reach / this.eps) / this.pull) * 1000;
    }
    this.live = true;
    this.clock.add(this);
    return this;
  }

  /** Put it somewhere, now. @param {number} x */
  set(x) {
    this.live = false;
    this.done = this.near = undefined;
    this.from = this.to_ = this.now = x;
    this.clock.drop(this);
    this.show(x);
    return this;
  }

  /** Caught by the hand. */
  stop() {
    return this.set(this.at());
  }

  rest_() {
    const { near, done } = this;
    this.live = false;
    this.done = this.near = undefined;
    this.now = this.to_;
    this.clock.drop(this);
    this.show(this.to_);
    near?.();
    done?.();
    return this;
  }

  /** Called by the clock, once for every picture. @param {number} t */
  frame(t) {
    if (t >= this.until) return void this.rest_();
    this.now = this.at(t);
    this.show(this.now);
    if (this.live && this.near && Math.abs(this.now - this.to_) <= this.gap * 0.02) {
      const { near } = this;
      this.near = undefined;
      near();
    }
  }
}
