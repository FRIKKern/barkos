/** Faults in writing a task of your own, and in taking it back. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const tasks = (plant) => [
  ...plant('new-task', 'apps/tasks/new.js', [
    ['a press somewhere else throws the words away', '!this.host.keepsField(event) && this.finish();', '!this.host.keepsField(event) && this.close(false);'],
    ['Esc throws the words away', "if (!asTitle(this.kept.words)) this.note('');", "this.note('');"],
    ['Enter closes the line, and the next task needs another press', 'if (!stay && !(byKeys && title)) this.close(byKeys);', 'if (!stay) this.close(byKeys);'],
    ['the words stand on the line and in the list, and are saved twice', "if (!isLong) this.note('');", ''],
    ['a task with nothing in it is made', 'else if (title) this.add(title);', 'else this.add(title);'],
    ['what is too long is saved all the same', 'const isLong = title.length > MOST;', 'const isLong = false;'],
    ['what is too long is cut', 'const title = asTitle(this.kept.words);', 'const title = asTitle(this.kept.words).slice(0, MOST);'],
    ['Enter in the middle of a letter makes a task', "!keys(event).plain || !['Enter'", "!['Enter'"],
    ['on a phone Enter only breaks the line', '/^insert(LineBreak|Paragraph)$/.test(event.inputType)', 'false'],
    ['a second line of words hides the first', 'this.field.parentElement.dataset.words = this.field.value;', ''],
    ['Tab leaves half a task behind', 'if (this.byTab) return void motion.after(0, () => this.finish());', ''],
    ['Done on a phone leaves half a task with nobody', 'if (document.activeElement === document.body) this.finish();', ''],
    ['the page goes, and the half written task with it', 'this.kept.save = () => this.finish({ stay: true });', ''],
    ['a crash takes the words', 'kept.drafts.write(words ? { words } : null);', ''],
    ['nobody is told that the window saved what was on the line', 'if (title && !stay) this.host.note(', 'if (false) this.host.note('],
    ['somebody else’s task takes the keys from the one who writes', '    focus(had);\n', ''],
  ]),
  ...plant('new-task', 'apps/tasks/index.js', [
    ['a task from somebody else isn’t seen until the list is opened again', 'if (ids.length !== this.tasks.length || !ids.every(isThere)) return this.comeAndGo();', ''],
    ['a task you have just written can’t be ticked', 'rev: task.rev ?? this.host.content.one(\'task\', task.id)?.rev', 'rev: task.rev'],
    ['a task you wrote fades in after you have read it', 'if (this.isWritten) change();', 'if (false) change();'],
    ['a task that comes sorts those that were ticked elsewhere', '      this.stood = stood;\n', ''],
    ['undo takes away what somebody else has ticked, and says something else', 'if (mine === null) return {', 'if (false) return {'],
    ['⌘K finds no task by its words', '    ...tasks.map((task) => line(desk, task)),\n', ''],
    ['the closed window takes the words', '      save: (how) => list.line.save(how),\n', ''],
    ['whoever stands on a task loses the keys when another one comes', "if (at && at !== PLUS) focus(carrying(list, 'task', at));", ''],
  ]),
  ...plant('new-task-press', 'apps/tasks/index.js', [
    ['ticking a task leaves the half written one on the line', 'if (button || !isOnLine) this.line.finish();', ''],
    ['marking what is written, and letting go beside it, saves it half done', "this.isMarking || event.target.closest('.tkn')", "event.target.closest('.tkn')"],
  ]),
  ...plant('new-task', 'styles/apps.css', [['on a phone the field is lower than its words', ' .tkn span[data-words] { line-height: 20px; }', '']]),
  ...plant('new-task', 'desk/editing.js', [['⌘Z after Enter does nothing', "field?.dataset.letsGo !== undefined && !field.value", 'false && !field.value']]),
  ...plant('new-task', 'desk/clash.js', [
    ['a refused task is gone, and only the reason is said', 'if (!file && !words) return false;', 'if (!file) return false;'],
    ['Try Again on a task does nothing', '(missed() && desk.commit(change))', 'missed()'],
  ]),
  ...plant('new-task', 'desk/hosts.js', [['the task of somebody without a name is yours on every desk', 'author: desk.me === ANYBODY ? desk.store.me.id : desk.me,', 'author: desk.me,']]),
  ...plant('new-task', 'store/edits.js', [['a task that is taken back leaves an empty line', 'return values.length > 0 && values.every((value) => value === null);', 'return false;']]),
  ...plant('new-task', 'store/barkpark/usable.js', [['on a Barkpark a task that is taken back stays on the other desks', '  if (empty) return empty;\n', '']]),
  ...plant('new-task', 'store/barkpark/usable.js', [['on a Barkpark a task that is taken back can’t be had again', ', who: null, state: null, order: null }', ' }']]),
  ...plant('new-task', 'store/barkpark/shape.js', [['on a Barkpark the clock stops for the day when a task is brought back', 'return takenBack(doc) ?? doc;', 'return doc;']]),
];
