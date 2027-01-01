/**
 * Moving a window by its title bar, and changing its size by its edges.
 *
 * One to one with the hand from where the picture is, also when it is caught in flight. It stands where it is let go, or in the part
 * of the desk it was shown at the edge (halves.js). One that lies in such a part stays there until it is drawn loose.
 *
 * @typedef {import('./frame.js').Frame} Frame
 * @typedef {{ w: number, h: number }} Size
 */

/** The menu bar's height: no window goes above it. */
export const TOP = 32;
const KEEP_IN_REACH = { x: 80, y: 48 }; // px of a window that always stays on the desk
const SLACK = 5; // px a hand can slip in a double click. So much it has to go before a window comes loose, and before anything is offered

/** Calls back for every move until the finger lets go, wherever it is by then. */
function follow(event, element, { move, end }) {
  element.setPointerCapture?.(event.pointerId);
  const lift = (last) => {
    if (last.type === 'pointerup') move(last);
    element.removeEventListener('pointermove', move);
    element.removeEventListener('pointerup', lift);
    element.removeEventListener('pointercancel', lift);
    end(last.type === 'pointerup');
  };
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', lift);
  element.addEventListener('pointercancel', lift);
}

const between = (low, x, high) => Math.max(low, Math.min(high, x));

/** @param {PointerEvent} event @param {Frame} frame @param {Size} desk @param {import('./halves.js').Landing} landing @param {() => void} laid it has been let go */
export function dragWindow(event, frame, desk, landing, laid) {
  const { motion } = frame;
  let isHeld = false;
  let isFar = false;
  let left = 0;
  let top = 0;
  let slack = { x: 0, y: 0 };

  const hold = () => {
    isHeld = true;
    frame.x.stop();
    frame.y.stop();
    left = frame.place.x + frame.x.now;
    top = frame.place.y + frame.y.now;
  };
  /** It has its own size again, and the hand has it by the same place in the title bar. */
  const loosen = () => {
    const size = landing.loosen();
    if (!size) return hold();
    const seen = frame.seen();
    const share = between(0, (event.clientX - seen.x) / seen.w, 1);
    isHeld = true;
    left = Math.round(event.clientX - share * size.w);
    top = Math.round(seen.y);
    frame.inHand({ x: left, y: top, w: size.w, h: size.h }, share);
  };
  if (!landing.isLaid) hold();
  motion.begin('drag');

  const move = (now) => {
    const went = { x: now.clientX - event.clientX, y: now.clientY - event.clientY };
    const far = Math.hypot(went.x, went.y);
    isFar ||= far > SLACK;
    if (!isHeld) {
      if (!isFar) return;
      slack = { x: (went.x / far) * SLACK, y: (went.y / far) * SLACK }; // or it would jump this far when it comes loose
      loosen();
    }
    const [across, down] = [went.x - slack.x, went.y - slack.y];
    const { place } = frame;
    frame.x.set(between(KEEP_IN_REACH.x - place.w, left + across, desk.w - KEEP_IN_REACH.x) - place.x);
    frame.y.set(between(TOP, top + down, desk.h - KEEP_IN_REACH.y) - place.y);
    if (isFar) landing.over(now);
  };
  const end = (isDone) => {
    if (!landing.end(isDone) && isHeld) frame.stay();
    motion.end('drag');
    laid();
  };
  follow(event, /** @type {HTMLElement} */ (event.target.closest('[data-drag]')), { move, end });
}

/**
 * A press alone changes nothing, and a window on its way goes on. It is caught when the hand first moves.
 * @param {PointerEvent} event @param {Frame} frame @param {Size} least @param {() => void} moved @param {() => void} laid it has been let go
 */
export function resizeWindow(event, frame, least, moved, laid) {
  const handle = event.target.closest('[data-edge]');
  const edge = handle.dataset.edge;
  const { window } = frame.motion.clock;
  let last = event;
  let asked = 0;
  /** @type {import('./frame.js').Place | null} what was seen when it was caught */
  let from = null;

  const caught = () => {
    const { place } = frame;
    const seen = frame.seen();
    // on its way out of the Dock it can be smaller than any window may stay
    const whole = (side) => Math.round(Math.max(seen[side], Math.min(least[side], place[side])));
    const now = { x: Math.round(seen.x), y: Math.round(seen.y), w: whole('w'), h: whole('h') };
    frame.holdAt(now);
    return now;
  };
  const draw = () => {
    asked = 0;
    from ??= caught();
    const { x, y, w, h } = from;
    const across = last.clientX - event.clientX;
    const down = last.clientY - event.clientY;
    const place = { x, y, w, h };
    if (edge.includes('e')) place.w = Math.max(least.w, w + across);
    if (edge.includes('s')) place.h = Math.max(least.h, h + down);
    if (edge.includes('w')) place.w = Math.max(least.w, w - across);
    if (edge.includes('n')) place.h = Math.max(least.h, Math.min(y + h - TOP, h - down));
    place.x = edge.includes('w') ? x + w - place.w : x;
    place.y = edge.includes('n') ? y + h - place.h : y;
    frame.place = place;
    frame.put();
  };
  const move = (now) => {
    if (last === event && now.clientX === event.clientX && now.clientY === event.clientY) return;
    last = now;
    moved();
    asked ||= window.requestAnimationFrame(draw); // laid out once for each picture, however fast the hand is
  };
  const end = () => {
    if (asked) window.cancelAnimationFrame(asked);
    if (last !== event) draw();
    laid();
  };
  follow(event, handle, { move, end });
}
