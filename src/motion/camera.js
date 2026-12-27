/**
 * For the camera and the stopwatch, behind ?camera=1.
 *
 * `__motion.pause()`, `.seek(ms)`, `.play()` and `.now`: hold the clock, do something, then step to `now + 16.67` for each
 * picture. Fades made by the style sheets are held and stepped with it.
 *
 * It also names what happens in the browser's own timeline: `press`, `press:shown`, and from start to end `move`, `undo`,
 * `ask-open` … A turn on the way is `name:turn`.
 */

const PICTURE = 1000 / 120;

/** @param {import('./clock.js').Clock} clock */
export function createCamera(clock) {
  const { document } = clock.window;
  const animations = () => document.getAnimations?.() ?? [];
  /** @type {WeakMap<Animation, number>} when each fade began */
  const began = new WeakMap();

  const hold = (animation, at) => {
    if (!began.has(animation)) began.set(animation, at - Number(animation.currentTime ?? 0));
    animation.pause();
  };
  const stepFades = (from, to) => {
    for (const animation of animations()) {
      hold(animation, from);
      animation.currentTime = Math.max(0, to - began.get(animation));
      const end = Number(animation.effect?.getComputedTiming().endTime);
      if (Number.isFinite(end) && animation.currentTime >= end) animation.finish();
    }
  };

  const camera = {
    get now() {
      return clock.now();
    },
    pause() {
      if (clock.held === null) {
        clock.held = clock.now();
        for (const animation of animations()) hold(animation, clock.held);
      }
      return camera;
    },
    /** @param {number} ms */
    seek(ms) {
      camera.pause();
      const from = clock.held;
      for (let t = from; t < ms; ) {
        t = Math.min(ms, t + PICTURE);
        clock.held = t;
        clock.step(t);
      }
      stepFades(from, ms);
      return camera;
    },
    play() {
      if (clock.held === null) return camera;
      clock.origin = clock.window.performance.now() - clock.held;
      clock.last = clock.held;
      clock.held = null;
      for (const animation of animations()) {
        began.delete(animation);
        animation.play();
      }
      clock.wake();
      return camera;
    },
  };
  return camera;
}

/** @param {Performance} performance */
export function createMarks(performance) {
  const open = new Set();
  const mark = (name, detail) => performance.mark(name, detail === undefined ? undefined : { detail });
  return {
    mark,
    /** @param {string} name */
    begin(name) {
      mark(open.has(name) ? `${name}:turn` : `${name}:start`);
      open.add(name);
    },
    /** @param {string} name */
    end(name) {
      if (!open.delete(name)) return;
      mark(`${name}:end`);
      performance.measure(name, `${name}:start`, `${name}:end`);
    },
  };
}
