import { html, icon } from './html.js';

/** Each desk asks its own browser. An iPhone and an iPad have the keys of a Mac, and so has one that says nothing. @param {Document} document */
function isMac(document) {
  const platform = document.defaultView?.navigator.platform;
  return !platform || /^(Mac|iP)/.test(platform);
}

/** AltGr can arrive as Ctrl and Alt. During composition even Enter belongs to the keyboard.
 * Z is still recognised then, only to keep the browser from undoing something behind the letter.
 * @param {KeyboardEvent} event
 */
export function keys(event) {
  const mac = isMac(/** @type {Element} */ (event.target).ownerDocument);
  const { metaKey, ctrlKey, altKey, shiftKey } = event;
  const composing = event.isComposing || event.keyCode === 229;
  const plain = !composing && !metaKey && !ctrlKey && !altKey;
  const held = !altKey && (mac ? metaKey && !ctrlKey : ctrlKey && !metaKey);
  const command = held && !composing;
  const letter = event.key?.toLowerCase(); // a browser that fills in a field sends a key without a name
  const z = held && letter === 'z';
  const redo = command && (shiftKey ? z : !mac && letter === 'y');
  return { plain, command, composing, z, redo };
}

/** In a sentence, or drawn as a small icon beside a button. @param {Document} document @param {boolean} [shift] @param {number} [size] */
export function prefix(document, shift = false, size = 0) {
  if (!isMac(document)) return shift ? 'Ctrl+Shift+' : 'Ctrl+';
  const first = shift ? '⇧' : '';
  return size ? html`${first}${icon('command', size)}` : first + '⌘';
}
