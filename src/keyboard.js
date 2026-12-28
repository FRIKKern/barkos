import { html, icon } from './html.js';

/** Each desk asks its own browser. An iPhone and an iPad have the keys of a Mac, and so has one that says nothing. @param {Document} document */
function isMac(document) {
  const platform = document.defaultView?.navigator.platform;
  return !platform || /^(Mac|iP)/.test(platform);
}

/** The keys that undo and redo, by the number a browser knows them by where the letters are Greek or Russian. */
const NUMBERS = { 89: 'y', 90: 'z' };

/** AltGr can arrive as Ctrl and Alt. During composition even Enter belongs to the keyboard.
 * Z is still recognised then, only to keep the browser from undoing something behind the letter.
 * `old`: Alt+Backspace, which undoes on Windows, and with Shift does again.
 * @param {KeyboardEvent} event
 */
export function keys(event) {
  const document = /** @type {Element} */ (event.target).ownerDocument;
  const mac = isMac(document);
  const { metaKey, ctrlKey, altKey, shiftKey } = event;
  const composing = event.isComposing || event.keyCode === 229;
  const plain = !composing && !metaKey && !ctrlKey && !altKey;
  const held = !altKey && (mac ? metaKey && !ctrlKey : ctrlKey && !metaKey);
  const command = held && !composing;
  const name = event.key?.toLowerCase(); // a browser that fills in a field sends a key without a name
  const letter = /^[a-z]$/.test(name) ? name : NUMBERS[event.keyCode];
  const z = held && letter === 'z';
  const redo = command && (shiftKey ? z : !mac && letter === 'y');
  const old = altKey && !metaKey && !ctrlKey && event.key === 'Backspace' && /^Win/.test(document.defaultView?.navigator.platform);
  return { plain, command, composing, z, redo, old };
}

/** In a sentence, or drawn as a small icon beside a button. @param {Document} document @param {boolean} [shift] @param {number} [size] */
export function prefix(document, shift = false, size = 0) {
  if (!isMac(document)) return shift ? 'Ctrl+Shift+' : 'Ctrl+';
  const first = shift ? '⇧' : '';
  return size ? html`${first}${icon('command', size)}` : first + '⌘';
}
