/**
 * Time that the tests own: a window with a clock and frames, 60 pictures a second, and nothing else.
 */

export const PICTURE = 1000 / 60;

export function clockwork() {
  let now = 1000;
  let asked = [];
  let timers = [];
  let count = 0;
  let every = 1;
  let left = 1;
  const window = {
    setTimeout: (run, ms) => (timers.push({ id: ++count, at: now + ms, run }), count),
    clearTimeout: (id) => (timers = timers.filter((timer) => timer.id !== id)),
    performance: { now: () => now, mark() {}, measure() {} },
    requestAnimationFrame(run) {
      asked.push(run);
      return asked.length;
    },
    document: {},
  };
  /** One picture later. */
  const frame = (ms = PICTURE) => {
    now += ms;
    const due = timers.filter((timer) => timer.at <= now);
    timers = timers.filter((timer) => timer.at > now);
    for (const { run } of due) run();
    if (--left > 0) return;
    left = every;
    for (const run of asked.splice(0)) run(now);
  };
  return {
    window,
    frame,
    get now() {
      return now;
    },
    get idle() {
      return !asked.length;
    },
    /** A window behind others gets a picture only now and then. @param {number} n one in so many */
    getsOneIn(n) {
      every = left = n;
    },
    /** As many pictures as fit, and the last moment on its own. @param {number} ms */
    run(ms) {
      for (const end = now + ms - 0.01; now < end; ) frame(Math.min(PICTURE, end + 0.01 - now));
    },
    /** Until nothing moves. */
    settle() {
      for (let i = 0; asked.length; i++) {
        if (i > 900) throw new Error('it never comes to rest');
        frame();
      }
    },
  };
}
