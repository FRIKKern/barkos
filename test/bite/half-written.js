/** Faults in keeping what is only half written, and in signing out. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const halfWritten = (plant) => [
  ...plant('half-written', 'apps/sheets/half.js', [
    ['half a number is gone with the page', 'drafts.write(numbers.length ? { numbers } : null);', ''],
    ['a number that is saved or let go lies there still', "    if (!this.kept.all.delete(id)) return;\n    keep(this.kept);", '    if (!this.kept.all.delete(id)) return;'],
    ['a market that is gone takes the number with it, and nobody is told', 'if (words && !market) note(', 'if (false) note('],
    ['the line goes on asking about a number somebody else has saved', '(market && asStock(words) !== market.stock)', 'market'],
    ['a number nobody has changed is told as news', 'was === market.stock ?', 'false ?'],
    ['nobody is told that it isn’t saved', 'fill(this.element, inside);', ''],
  ]),
  ...plant('half-written', 'apps/sheets/number.js', [
    ['a press somewhere else puts in the number that was left', '    if (isOpenOnly) return;\n', ''],
    ['⌘S puts in a number nobody has touched', 'const isOpenOnly = this.halves.of(id)?.isLeft && !this.isTouched;', 'const isOpenOnly = this.halves.of(id)?.isLeft && !this.isTouched && !(stay && this.host.document.activeElement === this.field());'],
    ['she has seen his number, and is asked about it once more', '(this.halves.of(this.editing)?.isLeft && this.host.content.one(\'market\', this.editing)) || this.began', 'this.began'],
    ['the field waits for somebody to open it', '    this.openField(id);\n', ''],
  ]),
  ...plant('half-written', 'apps/sheets/sheet.js', [
    ['Enter does nothing with what was left', '      this.isTouched = true;\n      return this.finish', '      return this.finish'],
    ['the buttons under the table save before they are asked', "'.cell input, .half'", "'.cell input'"],
  ]),
  ...plant('half-written', 'apps/tasks/new.js', [['a task under the other name is not on its line', '    takes(this.host.writing.drafts(BEFORE));\n', '']]),
  ...plant('half-written', 'store/drafts.js', [['half a number is taken for a page', '.filter((page) => !isHalf(page))', '']]),
  ...plant('half-written', 'apps/barkbot/talking.js', [
    ['half a question is gone with the page', '    this.kept.keep();\n', ''],
    ['you come back to another conversation than the one you wrote in', '    kept.id = known(id);\n', ''],
  ]),
  ...plant('half-written', 'main.js', [
    ['the demo forgets what is half written', '(storage && isHalf(page) ?', '(false ?'],
    ['the demo leaves it behind for the next one', 'storage = window.sessionStorage;', 'storage = window.localStorage;'],
  ]),
  ...plant('signing-out', 'desk/signout.js', [
    ['she is not asked', '    if (any) this.ask();\n    else this.leave();', '    this.leave();'],
    ['what is on its way is asked about', 'if (any && canArrive) return', 'if (false) return'],
    ['the keys are on the button that deletes', `focus(this.element.querySelector('[data-do="stay"]'));`, `focus(this.element.querySelector('[data-do="sign-out"]'));`],
    ['it says that it isn’t saved when it is', 'this.asked = this.unsaved().any ? LOST : SAVED;', 'this.asked = LOST;'],
    ['Esc does nothing', "event.key === 'Escape' || ", ''],
    ['a key that is held down answers, and then saves or lets go of the number', '    this.holdStill();\n', ''],
  ]),
  ...plant('signing-out', 'store/signed-in.js', [
    ['her drafts are left for the next one', '    this.storage.removeItem(this.name);\n    this.sweep();', '    this.storage.removeItem(this.name);'],
    ['the other tabs stay signed in', '    this.storage.removeItem(this.name);\n    this.sweep();', '    for (const one of this.names(UNSAVED)) this.storage.removeItem(one);'],
    ['another tab is asked about as if it were on its way', "const UNSAVED = ['draft', 'waiting'];", "const UNSAVED = ['waiting'];"],
    ['what waits for the net isn’t counted', "const UNSAVED = ['draft', 'waiting'];", "const UNSAVED = ['draft'];"],
  ]),
  ...plant('other-tabs', 'store/signed-in.js', [
    ['what Mateo hasn’t saved is hers to answer for', 'name.startsWith(`barkos ${kind} ${this.person} `)', 'name.startsWith(`barkos ${kind} `)'],
    ['a tab without a mark writes her words here', 'if (this.mark !== null) return storage;', 'return storage;'],
    ['a tab without a mark writes what she has been told', 'return this.isOn && this.mark !== null;', 'return this.isOn;'],
  ]),
  ...plant('other-tabs', 'desk/hosts.js', [['nobody hears that it can’t be kept', 'if (isLoose && !isSaid) ', 'if (false) ']]),
  ...plant('other-tabs', 'gate/enter.js', [['the gate promises what it couldn’t keep', '(signed.keeps ? ENDED : GONE)', 'ENDED']]),
  ...plant('other-tabs', 'desk/connection.js', [
    ['without a net it promises what it can’t keep', 'this.desk.keeps() ? isKept', 'true ? isKept'],
    ['when the sign-in ends it promises what it can’t keep', "this.desk.keeps() ? 'What you", "true ? 'What you"],
  ]),
  ...plant('signing-out', 'desk/hosts.js', [['a press on the answer saves the number she deletes', 'desk.signOut?.element || ', '']]),
  ...plant('signing-out', 'desk/connection.js', [['the first press on Sign in again is lost', "this.element && state === 'offline'", 'this.element']]),
  ...plant('signing-out', 'store/barkpark/doors.js', [['a tab that wakes sends what she deleted', ' || !this.isOn()', '']]),
  ...plant('signing-out', 'desk/told.js', [['a tab that wakes writes back what she has been told', '    if (!this.desk.keeps()) return;\n', '']]),
  ...plant('signing-out', 'store/drafts.js', [['the page writes her words back as it goes', '      if (!isOn()) return false;\n', '']]),
  ...plant('signing-out', 'store/barkpark/keep.js', [['what waited is written back as the page goes', '      if (!isOn()) return;\n', '']]),
  ...plant('signing-out', 'gate/enter.js', [
    ['a sign-in that ends by itself deletes everything', 'again: () => goes(),', 'again: () => goes(() => signed.end()),'],
    ['what she deleted is sent when the net is back', "    if (forget) store.close(); // or what waits would be sent all the same\n", ''],
    ['a tab that waits for Barkpark doesn’t hear of it', "    window.addEventListener('storage', hear);\n    hear();\n", ''],
    ['a tab that slept is still signed in', 'if (session && !markOf(session).isOn) {', 'if (false) {'],
  ]),
];
