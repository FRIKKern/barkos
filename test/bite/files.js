/** Faults in Files, and in what keeps one page apart from another. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const files = (plant) => [
  ...plant('touch', 'apps/files/index.js', [
    ['scrolling Files chooses a file', " && event.pointerType !== 'touch'", ''],
    ['one tap in Files opens nothing', 'if (!host.press.byFinger || !event.detail) return;', 'return;'],
  ]),
  ...plant('touch', 'motion/press.js', [
    ['after a tap a key is taken for a finger', "    desk.ownerDocument.addEventListener('keydown', () => (this.byFinger = false), true);", ''],
    ['a mouse is still a finger after a tap', "this.byFinger = event.pointerType === 'touch';", "this.byFinger ||= event.pointerType === 'touch';"],
  ]),
  ...plant('touch', 'desk/desk.js', [['a tap puts the keys on a page', 'else if (!this.press.byFinger) window.work.write?.();', 'else window.work.write?.();']]),
  ...plant('touch', 'desk/windows.js', [['a tap brings the keyboard back with the page', ' && !(this.desk.press.byFinger && window.work.write)', '']]),
  ...plant('touch', 'desk/palette.js', [['a tap in search sends the keys back to the page', "if (this.desk.press.byFinger && this.before?.closest('[contenteditable]')) this.before = null;", '']]),
  ...plant('file-keys', 'apps/files/index.js', [
    ['Files ignores the letters of the name', 'this.find(event.key.toLowerCase())', 'false'],
    ['only the last letter of the name counts', 'this.typed + letter', 'letter'],
    ['⌘↓ opens nothing', "command && event.key === 'ArrowDown'", 'false'],
    ['Delete gives no answer', "this.host.note('Files can’t be deleted yet')", 'false'],
  ]),
  ...plant('file-keys', 'desk/keys.js', [['the first ⌘Z after New Page takes back an older number', 'else hand.undo();', 'else desk.undo();']]),
  ...plant('file-keys', 'desk/editing.js', [
    ['Undo in Edit goes past the new page', 'desk.mine(true)', 'desk.mine()'],
    ['Undo says the page stays every time', 'this.explained = last.id;', ''],
  ]),
  ...plant('file-keys', 'desk/clash.js', [
    ['a refusal says the name from before the person wrote', 'The ${file.set.kind} you made', '${change.label}'],
    ['there is no way to put the question away', "{ text: 'Not Now' }, ", ''],
    ['Not Now loses the way back to the page', "{ text: 'Not Now' }", "{ text: 'Not Now', run: seen }"],
    ['the question comes back even after Try Again', '      seen();\n      if (!desk.content.one', '      if (!desk.content.one'],
  ]),
  ...plant('file-keys', 'desk/palette.js', [
    ['Share opens search on a refused page', "if (!file) return this.desk.notes.say('That file is gone');", "if (!file) return this.open();"],
    ['Share offers a name with nothing behind it', 'if (holds && !this.desk.content.one(holds, id))', 'if (false)'],
  ]),
  ...plant('files', 'apps/files/index.js', [
    ['a name with nothing behind it stands in Files', '(!app.holds || content.one(app.holds, id))', 'true'],
    ['two presses do no more than one', 'this.open(this.at(event))', 'this.at(event)'],
    ['Enter opens nothing', "if (event.key === 'Enter') this.open(this.chosen);", "if (event.key === 'Enter') return;"],
    ['what others make isn’t seen until Files is opened again', " || moment === 'land'", ''],
  ]),
  ...plant('files', 'apps/document/index.js', [['the name of a new page isn’t chosen, and has to be taken away first', 'desk.open(id).work.name();', 'desk.open(id);']]),
  ...plant('files', 'apps/document/page.js', [
    ['every new page speaks of the launch', 'STORY.some((name) => this.written[name])', 'true'],
    ['a new page breaks when it is seen as somebody else', 'if (this.blocks.decide && become(', 'if (become('],
  ]),
  ...plant('files', 'apps/document/writing/begin.js', [
    ['all pages are one paper, with one undo', '`writing ${host.file.id}`', "'writing'"],
    ['a clash after a reload leaves no choice on the page', 'paper.away.parted =', 'paper.away.missed ='],
    ['what wasn’t saved comes back on another page', 'drafts: drafts(file.id)', "drafts: drafts('launch')"],
  ]),
  ...plant('files', 'apps/document/writing/paper.js', [['a refused page sends its words alone', 'if (!this.hasStood) return [];', '']]),
  ...plant('files', 'apps/document/page.js', [['a page opened during a save says nothing about it', 'this.face.status();', '']]),
  ...plant('files', 'start.js', [['drafts wait for somebody to open their page after a reload', 'pending ?? []', '[]']]),
  ...plant('files', 'apps/document/writing/there.js', [['the words of one page stand on another too', 'page === this.page', 'page']]),
  ...plant('files', 'desk/content.js', [['a page is still called what it was called when it was made', 'page?.title?.trim() || file.title', 'file.title']]),
  ...plant('files', 'desk/windows.js', [['the title bar keeps the old name', "desk.store.watch({ type: 'page' }, () => this.showTitles());", '']]),
  ...plant('files', 'desk/desk.js', [['⌘Z on the desk takes a page away, with everybody’s words', ' && (withFiles || !madeFile(change))', '']]),
  ...plant('files', 'desk/content.js', [['Files comes before the stored files in Window', '[...list.map(named), ...own]', '[...own, ...list.map(named)]']]),
  ...plant('files', 'desk/desk.js', [['a page opens without the keys', 'window.work.write?.();', 'window.work.focus?.();']]),
  ...plant('files', 'apps/document/index.js', [
    ['the first letter goes into the title', "one.type === 'passage'", "one.id === 'title'"],
    ['the launch opens for writing', 'page.isStory || ', ''],
  ]),
  ...plant('files', 'desk/editing.js', [
    ['the browser undoes on the page behind', 'if (!writing?.isHere()) return;', 'return;'],
    ['the browser takes back one more on Redo', 'else writing.redo();', 'else writing.undo();'],
  ]),
  ...plant('files', 'desk/desk.js', [
    ['a refused page has no way back', 'if (this.clashes.retryFile(made.id, change, no.say, seen)) return;', ''],
    ['others see you looking in Files', 'if (front?.app.own) return this.here.turnTo(undefined);', ''],
  ]),
  ...plant('files', 'desk/clash.js', [
    ['a reload loses the way back to a refused page', 'if (this.retryFile(one.id, change, one.say, seen)) continue;', ''],
    ['Try Again makes no file for the draft', "if (!desk.content.one('file', file.id)) desk.commit(change);", ''],
    ['a second tab tries to make a file that has been saved', "if (!desk.content.one('file', file.id)) ", ''],
  ]),
  ...plant('files', 'apps/document/writing/hand.js', [['a late input reads the other title', 'if (!this.column.contains(node)) return null;', '']]),
  ...plant('files', 'apps/document/writing/places.js', [['each sees their own first line first', 'a.place - b.place || (a.id < b.id ? -1 : Number(a.id > b.id))', 'a.place - b.place']]),
];
