/**
 * A window whose app wants more room for a while: it grows by itself, and is as it was when the room isn't needed any more. What
 * somebody has done with it meanwhile stands.
 *
 * @typedef {import('./desk.js').Desk} Desk
 * @typedef {import('./windows.js').Open} Open
 */

const BESIDE = 8; // px of the desk that are left at each side

/** It goes to the left only as far as it must. A phone, or a tablet that stands up, has no room to give, and a window nobody sees stays as it is. @param {Desk} desk @param {Open} window @param {{ under: number, to: number }} room px: one that is not narrower than `under` has enough */
export function widen(desk, window, { under, to: w }) {
  const { size } = desk;
  const { frame: { place }, laid } = window;
  if (window.before || window.turned || window.away || window.hidden || size.phone || size.w < size.h || place.w >= under || w > size.w - 2 * BESIDE) return;
  const wide = { ...place, x: Math.min(place.x, size.w - BESIDE - w), w };
  laid.widened = { from: place, to: wide };
  become(desk, window, wide);
}

/** @param {Desk} desk @param {Open} window */
export function narrow(desk, window) {
  const { frame: { place }, laid } = window;
  const { from, to } = laid.widened ?? {};
  laid.widened = undefined;
  if (!from || window.before || window.turned || place.w !== to.w || place.h !== to.h) return;
  const isMoved = place.x !== to.x || place.y !== to.y;
  become(desk, window, isMoved ? { ...place, w: from.w } : from);
}

/** It takes another place and size, as when it fills the desk. @param {Desk} desk @param {Open} window @param {import('./frame.js').Place} place */
export function become({ motion, notes }, window, place) {
  motion.begin('fill');
  window.frame.becomes(place, () => motion.end('fill'));
  notes.giveWay();
}
