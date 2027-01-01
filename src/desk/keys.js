import { keys, prefix } from '../keyboard.js';
import { fieldOf, isWriting } from './editing.js';

/** The keys that belong to the desk, whatever is in front. @param {import('./desk.js').Desk} desk @param {KeyboardEvent} event */
export function pressKey(desk, event) {
  const { motion, palette, about, document } = desk;
  const { plain, command, composing, z, redo } = keys(event);
  const target = /** @type {Element} */ (event.target);
  const letter = event.key?.toLowerCase();
  if (composing || desk.signOut?.key(event)) return;
  if (command && event.shiftKey && ['a', 'o', 's'].includes(letter)) return; // with Shift they are the browser’s own
  if (command && (letter === 'k' || letter === 'o')) {
    event.preventDefault();
    if (event.repeat) return;
    motion.pressed(prefix(document) + letter.toUpperCase());
    return palette.isOpen ? palette.leave() : palette.open();
  }
  if (command && letter === 's') {
    event.preventDefault();
    desk.windows.front()?.work.save?.({ stay: true });
    return desk.saveAll();
  }
  if (command && letter === 'a' && !isWriting(target)) return event.preventDefault();
  if (command && letter === 'w' && desk.isInstalled) {
    event.preventDefault(); // or BarkOS itself would close
    return event.repeat || closeFront(desk);
  }
  if (palette.key(event) || about.key(event)) return;
  if (plain && !event.repeat && target === document.body && !about.element && /^\S$/u.test(event.key)) {
    const front = desk.windows.front();
    front?.work.letter?.(event, front.isTapped); // a finger gave nobody the keys, and the letter would be lost
  }
  const isBack = z || redo;
  if ((isBack && !fieldOf(target)) || (isBack && desk.editing.letsGo(fieldOf(target), redo ? 'redo' : 'undo'))) {
    event.preventDefault();
    motion.pressed(prefix(document, event.shiftKey) + letter.toUpperCase());
    const hand = desk.editing.hand();
    if (redo) hand.redo();
    else hand.undo();
  }
}

/** What is in front goes, whether it is a window or only says what this is. @param {import('./desk.js').Desk} desk */
function closeFront({ motion, about, palette, windows, document }) {
  motion.pressed(prefix(document) + 'W');
  const front = windows.front();
  if (about.element) about.hide();
  else if (!palette.isOpen && front && !front.work.closeInside?.()) windows.close(front.id); // a tab goes first, if the keys are in it
}
