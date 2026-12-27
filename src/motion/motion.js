import { createCamera, createMarks } from './camera.js';
import { Clock } from './clock.js';
import { T } from './tokens.js';
import { Value } from './value.js';

const silent = { mark() {}, begin() {}, end() {} };

/**
 * What the rest of the program knows about time.
 * @param {Window} window
 * @param {{ calm?: boolean, camera?: boolean }} [options]
 */
export function createMotion(window, { calm = false, camera = false } = {}) {
  const clock = new Clock(window);
  const marks = camera ? createMarks(window.performance) : silent;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const listeners = new Set();

  const listen = () => {
    clock.calm = calm || !!reduced?.matches;
    for (const tell of listeners) tell(clock.calm);
  };
  reduced?.addEventListener?.('change', listen);
  listen();
  if (camera) window.__motion = createCamera(clock);

  return {
    T,
    clock,
    /** Reduced motion is its own design: nothing travels or changes size, things change place in a short fade. */
    get calm() {
      return clock.calm;
    },
    /** @param {(calm: boolean) => void} tell */
    onCalm(tell) {
      listeners.add(tell);
      tell(clock.calm);
    },
    get busy() {
      return clock.busy;
    },
    now: () => clock.now(),
    /** @param {number} at @param {(x: number) => void} [show] @param {number} [eps] */
    value: (at, show, eps) => new Value(clock, at, show, eps),
    /** @param {number} ms @param {() => void} run */
    after: (ms, run) => clock.after(ms, run),
    begin: marks.begin,
    end: marks.end,
    /** Something was pressed; the next picture shows it. @param {string} what */
    pressed(what) {
      marks.mark('press', what);
      clock.drawn(() => marks.mark('press:shown', what));
    },
  };
}

/** @typedef {ReturnType<typeof createMotion>} Motion */
