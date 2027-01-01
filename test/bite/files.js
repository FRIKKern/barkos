/** Faults in Files, and in what keeps one page apart from another. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const files = (plant) => [
  ...plant('touch', 'apps/files/index.js', [
    ['scrolling Files chooses a file', " && event.pointerType !== 'touch'", ''],
    ['one tap in Files opens nothing', 'if (!host.press.byFinger || !event.detail) return;', 'return;'],
  ]),
  ...plant('touch', 'motion/press.js', [
    ['after a tap a key is taken for a finger', "    desk.ownerDocument.addEventListener('keydown', () => (this.byFinger = false), true);", ''],
    ['a mouse is still a finger after a tap', "(this.byFinger = pointerType === 'touch')", "(this.byFinger ||= pointerType === 'touch')"],
    ['a tap opens nothing if the mouse was used before the finger was lifted', "['pointerdown', 'pointerup']", "['pointerdown']"],
  ]),
  ...plant('touch', 'desk/dom.js', [
    ['a finger that scrolls has pressed where it began', "began && event.type === 'pointerup'", 'began'],
    ['a finger beside an open menu saves the number behind it', 'listen(began.target.isConnected ? began : event);', 'listen({ ...began, defaultPrevented: false });'],
    ['a tap on words that were drawn anew under the finger is lost', 'began.target.isConnected ? began : event', 'began'],
    ['a second finger makes the first one’s tap count for nothing', 'down.set(event.pointerId, event);', 'down.clear(), down.set(event.pointerId, event);'],
    ['a window is behind the others while a finger moves it', " && !event.target.closest('[data-drag], [data-edge]')", ''],
    ['with a mouse a window waits until the button is let go', "event.pointerType === 'touch' && !event", '!event'],
  ]),
  ...plant('touch', 'desk/windows.js', [['a finger that scrolls brings a window to the front', 'onPress(desk.element, ', "desk.element.addEventListener('pointerdown', "]]),
  ...plant('touch', 'apps/sheets/sheet.js', [
    ['a row that has gone is chosen', '!this.ids.includes(row?.dataset.market)', '!row'],
    ['a finger that scrolls the table chooses a row and puts the keyboard away', 'onPress(element, ', "element.addEventListener('pointerdown', "],
  ]),
  ...plant('touch', 'apps/sheets/number.js', [['a number that is saved takes the keys from search', 'if (!isElsewhere) focus(this.rows);', 'focus(this.rows);']]),
  ...plant('touch', 'apps/sheets/number.js', [['a finger that scrolls saves a number that is half written', 'this.stopHearing = onPress(this.host.document, this.elsewhere, true);', "this.stopHearing = () => {};\n    this.host.document.addEventListener('pointerdown', this.elsewhere, true);"]]),
  ...plant('touch', 'desk/desk.js', [['a tap puts the keys on a page', 'else if (!this.press.byFinger) window.work.write?.();', 'else window.work.write?.();']]),
  ...plant('touch', 'desk/windows.js', [['a tap brings the keyboard back with the page', ' && !(this.desk.press.byFinger && window.work.write)', '']]),
  ...plant('touch', 'desk/windows.js', [['the first letter after a tap is lost', 'else if (window) window.isTapped = true;', '']]),
  ...plant('touch', 'desk/keys.js', [
    ['the first letter goes to the page that was opened last, and not to the one in front', 'const front = desk.windows.front();', "const front = desk.windows.list.filter(({ work }) => work.letter).at(-1);"],
    ['a letter goes through search to the page behind', 'palette.key(event) || about.key(event)', '(!plain && palette.key(event)) || about.key(event)'],
    ['a letter goes past About to the page behind', ' && !about.element', ''],
    ['a letter in a field is written on the page, too', ' && target === document.body', ''],
    ['a key that is held down writes on the next page, too', 'plain && !event.repeat && ', 'plain && '],
    ['Shift writes its own name on the page', '/^\\S$/u.test(event.key)', 'event.key'],
    ['a letter is written on a page nobody asked for', 'front.isTapped)', 'true)'],
  ]),
  ...plant('touch', 'apps/document/index.js', [
    ['the first letter comes twice', 'hand.replace(event, { start: end, end }', 'hand.replace(null, { start: end, end }'],
    ['the first letter takes away what was chosen before the tap', '{ start: end, end }', 'hand.caret.chosen()'],
    ['after a tap the letter goes to another place than the caret had', 'hand.goOn();\n        if (isAsked)', 'if (isAsked)'],
    ['a tap and a letter write on the launch', 'page.isStory || ', ''],
  ]),
  ...plant('touch', 'desk/palette.js', [['a tap in search sends the keys back to the page', ' && !(waits && press.byFinger)', '']]),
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
