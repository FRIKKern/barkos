/** Faults in what can be taken back in a field, and what must stand behind it. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const fields = (plant) => [
  ...plant('fields', 'desk/fields.js', [
    ['undo in a field takes words from the page', 'Boolean(isMine) && ', ''],
    ['back in a field at once after writing on the page, it still has what was done in it', '(relatedTarget ? leave() : queueMicrotask(leave))', 'queueMicrotask(leave)'],
    ['redo in a field does again what was undone on the page', "last !== 'undo') : last;", "last !== 'undo') : true;"],
    ['what she emptied herself can’t be had back', " || (last && last !== 'undo')", ''],
    ['back at the beginning, the next ⌘Z takes words from the page', " && last !== 'undo'", ''],
    ['emptied once more with ⇧⌘Z, it can’t be had back', "last !== 'undo'", "last === 'write'"],
    ['a helper writes in the field she has come to, and undo goes on into the page', "on('focusin', (_, field) => field && this.see(field));", ''],
    ['she has been away and written on the page, and undo in the field takes that', '(this.at = null)', 'false'],
    ['⌘Z in a field goes on into the page', 'if (!z && !redo) return;', 'return;'],
    ['⌘Z changes a field nobody is in', 'else if (!isWriting(event.target)) event.preventDefault();', ''],
    ['Ctrl+Y changes a field nobody is in', 'if (!z && !redo) return;', 'if (!z) return;'],
    ['the browser’s own Undo goes on into the page', 'if (mine && mine !== field) this.stop(event);', 'if (false) this.stop(event);'],
    ['the page hears of an undo that was stopped in a field', '    event.stopPropagation();\n', ''],
    ['the browser’s own Undo in a field isn’t watched', 'else if (field) this.guard(event, field, what);', 'else if (field) this.see(field);'],
    ['what the browser filled in is taken for something written', ' && event.inputType !== undefined', ''],
    ['undo takes away what the browser filled in', ' || this.at.is !== value', ''],
    ['what is taken back in a field can’t be done again', 'is: field.value, last, ', 'is: field.value, '],
    ['⌘Z breaks a letter that is being put together', 'if (composing) event.preventDefault();', 'if (composing) return;'],
  ]),
  ...plant('fields', 'desk/fields.js', [['Alt+Backspace changes a field nobody is in', 'if (old && ', 'if (false && ']]),
  ...plant('fields', 'keyboard.js', [
    ['where the letters are Russian, undo and redo change a field nobody is in', ' : NUMBERS[event.keyCode]', ' : name'],
    ['a Latin letter is taken for another key', '/^[a-z]$/.test(name) ? name : NUMBERS[event.keyCode]', 'NUMBERS[event.keyCode] ?? name'],
    ['Alt+Backspace takes no word away on a Mac', " && /^Win/.test(document.defaultView?.navigator.platform)", ''],
  ]),
  ...plant('fields', 'desk/editing.js', [
    ['Undo in the menu goes on into the page', "canUndo: fields.can(field, 'undo')", "canUndo: document.queryCommandEnabled('undo')"],
  ]),
  ...plant('gate', 'start.js', [['undo in the password takes letters from the email', '  const fields = new Fields(window.document); // before anybody signs in, for those are fields too\n  const opening = open({ window, motion, theme });', '  const opening = open({ window, motion, theme });\n  await opening;\n  const fields = new Fields(window.document);']]),
  ...plant('fields', 'gate/gate.js', [
    ['the field a password was sent from is emptied and used again', '    password.replaceWith(draw(this.document, this.passwordHtml())); // a new field for the next try\n', ''],
    ['after a refusal the caret goes to the field that is gone', `Try again.', this.part('[name="password"]'));`, "Try again.', password);"],
  ]),
  ...plant('table', 'keyboard.js', [
    ['Enter and Escape finish the number in the middle of a digit', 'event.isComposing || ', ''],
    ['the key that ends a composition also saves the number', ' || event.keyCode === 229', ''],
  ]),
  ...plant('table', 'apps/sheets/sheet.js', [
    ['Done leaves the new number unsaved', 'if (relatedTarget || target !== this.field()) return;', 'return;'],
    ['changing tabs saves a half-written number', 'document.hidden || ', ''],
    ['changing windows saves a half-written number', ' || document.hasFocus?.() === false', ''],
    ['search saves a half-written number', 'document.activeElement === document.body && ', ''],
  ]),
  ...plant('table', 'apps/sheets/half.js', [['only the narrow digits count', ".replace(/[０-９]/g, (digit) => digit.normalize('NFKC'))", '']]),
  ...plant('table', 'apps/sheets/number.js', [['a double-click in the field saves half a number', 'if (id === this.editing) return this.field().focus();', '']]),
  ...plant('table', 'store/memory.js', [
    ['the number disappears on Enter in a browser without Promise.withResolvers', 'let yes, no;', 'Promise.withResolvers(); let yes, no;'],
  ]),
  ...plant('memory-store', 'store/memory.js', [
    ['a refusal sounds like a yes', 'no = reject;', 'no = resolve;'],
  ]),
];
