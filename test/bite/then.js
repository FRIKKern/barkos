/** Faults in looking back. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const then = (plant) => [
  ...plant('past', 'then/past.js', [
    ['a thing leaves an empty one behind from before it was made', '.filter(([, doc]) => doc)', ''],
    ['what was taken back later is taken back already', '{ ...change, undone: false }', 'change'],
    ['a past that is wrong is shown', 'if (isAsSaid.includes(false) || now.size !== said.size || ![...now].every(isSo)) return null;', ''],
    ['nobody misses a change', 'if (!since && changes.some(({ count }, i) => count !== first + i)) return null;', ''],
    ['what is taken back today was taken back as the day began', 'undone: takenBack.has(change.id)', 'undone: change.undone'],
    ['a thing somebody has been at with another tool is taken for untouched', '[undefined, said.get(key).rev].includes(doc.rev) && ', ''],
    ['what a change says it found is never looked at', 'isAsSaid.includes(false) || ', ''],
  ]),
  ...plant('yesterday', 'then/past.js', [['a thing that lacks something leaves no past at all', 'doc: mend(doc) }]]', 'doc }]]']]),
  ...plant('yesterday', 'then/then.js', [
    ['a press before there is an answer stops the desk', 'if (!began) return false;', ''],
    ['after a day that couldn’t be proved the keys never come to the clock again', 'desk.time.eachDay(() => this.offer(true));', ''],
  ]),
  ...plant('clock', 'desk/time.js', [['a time that Barkpark wrote is told in another time zone', "moment.split(' ')[0]", 'moment.slice(0, 24)']]),
  ...plant('yesterday', 'start.js', [['nobody can look back on a Barkpark', "'began' in store", 'store.began']]),
  ...plant('yesterday', 'store/barkpark/open.js', [
    ['one time without an answer, and the clock is a clock all day', 'else this.morning = undefined;', ''],
    ['the new day never begins', 'if (this.morning === morning.getTime()) return;', 'if (this.morning) return;'],
    ['yesterday’s line is shown as today’s', 'this.began = null; //', '//'],
    ['an answer that comes a day late is taken for today’s', 'if (this.morning !== morning.getTime()) return;', ''],
  ]),
  ...plant('yesterday', 'store/barkpark/began.js', [['a move at midnight is torn in two', 'Math.abs(time - quiet) < QUIET', 'false']]),
  ...plant('yesterday', 'store/barkpark/usable.js', [['a paragraph that Barkpark says has no name leaves no past at all', 'if (isNameless(mended)) delete mended.title;', '']]),
  ...plant('store/began', 'store/barkpark/began.js', [
    ['what is saved while Barkpark answers was never there', 'later.has(doc)', 'isLater(doc)'],
    ['more is asked for than Barkpark tells of at once', 'const MOST = 100;', 'const MOST = 1000;'],
  ]),
  ...plant('then', 'then/then.js', [
    ['a clock that can prove nothing is still a handle', 'this.offer(Boolean(this.past));', ''],
    ['a press alone shows another time', 'Math.round(this.pull.now / this.step)', 'Math.floor(1 + this.pull.now / this.step)'],
    ['a press on the clock saves a number that is half written', 'event.stopPropagation();\n    this.clock', 'this.clock'],
    ['a press on a desk that is out of sight decides', '(menus.wasBeside = true), ', ''],
    ['⌘Z takes back what nobody can see', 'if (!isLetter || !isWriting(event.target)) swallow(event);', ''],
    ['a letter is lost on its way home', 'if (!isLetter || !isWriting(event.target)) swallow(event);', 'swallow(event);'],
    ['a space presses the button that has the keys', ' || !isWriting(event.target)', ''],
    ['the clock is held after it is let go of', 'if (!(buttons & 1)) return this.home();', ''],
    ['the clock takes the arrows from an open menu', ' && !this.desk.menus.open && plain', ' && plain'],
    ['the line moves when others write', 'const { chip, clock, desk, past, stops } = this;', 'this.past = pastOf(this.desk.store.began, this.desk.store.said);\n    const { chip, clock, desk, past } = this;\n    const { stops } = past;'],
    ['the mark never comes home', 'done: () => this.line.remove()', ''],
  ]),
  ...plant('then', 'then/windows.js', [
    ['what others do meanwhile changes a stop', 'like: window.like', "like: this.desk.windows.get(id).work.stands?.()"],
    ['one window stays behind', 'reads.add(what.type ?? what)', 'what'],
    ['a page is there before it is made', 'if (!file || (app.holds && !content.one(app.holds, id))) fill(', 'if (false) fill('],
  ]),
  ...plant('open', 'main.js', [['nobody can look back in the demo', 'Object.assign(new MemoryStore({ line, me }), { began: kelvin() })', 'new MemoryStore({ line, me })']]),
  ...plant('then', 'apps/sheets/sheet.js', [['the rows change places as soon as you look back', 'this.host.like ? standing(this.host.like.ids, right) : right', 'right']]),
  ...plant('then', 'apps/tasks/index.js', [['a task ticked from elsewhere moves as soon as you look back', 'this.tasks.filter((task) => this.groupOf(task) === state)', 'this.tasks.filter((task) => groupOf(task) === state)']]),
  ...plant('then', 'apps/tasks/index.js', [['the last open task is ticked from elsewhere, and one is still said to be open', 'this.listHtml(true)', 'this.listHtml()']]),
  ...plant('then', 'apps/files/index.js', [['the chosen file is let go of as soon as you look back', 'host.like ?? null', 'null']]),
  ...plant('then', 'then/page.js', [['a row that is ready goes as soon as you look back', ' || this.host.like?.some((one) => sameContent(one, market))', '']]),
  ...plant('then', 'then/page.js', [['people stand on a page where nobody knows that they were', 'return draw(this.host.document, html`<p>${text}</p>`);', 'return super.sentence(_name, text);']]),
  ...plant('then', 'then/page.js', [['where others can be, nobody can look back with a page open', 'here: { ...host.here, areOthers: false }', 'here: host.here']]),
];
