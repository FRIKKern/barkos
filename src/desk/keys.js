import { isWriting } from './editing.js';

/** The keys that belong to the desk, whatever is in front. @param {import('./desk.js').Desk} desk @param {KeyboardEvent} event */
export function pressKey(desk, event) {
  const { motion, palette, about } = desk;
  const command = event.metaKey || event.ctrlKey;
  const letter = event.key.toLowerCase();
  if (command && letter === 'k') {
    event.preventDefault();
    if (event.repeat) return;
    motion.pressed('⌘K');
    return palette.isOpen ? palette.leave() : palette.open();
  }
  if (command && letter === 'w' && desk.isInstalled) {
    event.preventDefault(); // or BarkOS itself would close
    return event.repeat || closeFront(desk);
  }
  if (palette.key(event) || about.key(event)) return;
  if (command && letter === 'z' && !isWriting(/** @type {Element} */ (event.target))) {
    event.preventDefault();
    motion.pressed(event.shiftKey ? '⇧⌘Z' : '⌘Z');
    if (event.shiftKey) desk.redo();
    else desk.editing.onDesk().undo();
  }
}

/** What is in front goes, whether it is a window or only says what this is. @param {import('./desk.js').Desk} desk */
function closeFront({ motion, about, palette, windows }) {
  motion.pressed('⌘W');
  const front = windows.front();
  if (about.element) about.hide();
  else if (!palette.isOpen && front) windows.close(front.id);
}
