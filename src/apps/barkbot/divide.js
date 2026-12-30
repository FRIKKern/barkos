import { keys } from '../../keyboard.js';

/** The line between the conversation and the file beside it: drawn with the hand, moved with ← and →, and put back with a double-click. */

const LEAST = { talk: 440, file: 520 }; // px. The style sheet holds them too, in a window that is made narrower
const STEP = 8;

/** @param {{ split: HTMLElement, talk: HTMLElement, pane: HTMLElement, set(width: number | null): void }} parts */
export function divide({ split, talk, pane, set }) {
  const wide = () => pane.offsetWidth;
  const to = (width) => set(Math.round(Math.max(LEAST.file, Math.min(wide() + talk.offsetWidth - LEAST.talk, width))));
  /** @type {{ id: number, from: number } | null} */
  let grip = null;
  split.addEventListener('pointerdown', (event) => {
    if (event.button) return;
    event.preventDefault();
    split.setPointerCapture(event.pointerId);
    grip = { id: event.pointerId, from: event.clientX + wide() };
  });
  split.addEventListener('pointermove', (event) => grip?.id === event.pointerId && to(grip.from - event.clientX));
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) split.addEventListener(name, () => (grip = null));
  split.addEventListener('dblclick', () => set(null));
  split.addEventListener('keydown', (event) => {
    const way = { ArrowLeft: STEP, ArrowRight: -STEP }[event.key];
    if (!way || !keys(event).plain) return;
    event.preventDefault();
    to(wide() + way);
  });
}
