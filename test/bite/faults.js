/**
 * Faults a person would notice, each with the one place in the code that would make it, and the tests that must see it.
 * Written as what would be seen, so the list also says what the desk promises.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { barkbot } from './barkbot.js';
import { fields } from './fields.js';
import { files } from './files.js';
import { fits } from './fits.js';
import { mac } from './mac.js';
import { speed } from './speed.js';
import { then } from './then.js';
import { theme } from './theme.js';
import { trial } from './trial.js';
import { writing } from './writing.js';

/** @typedef {{ name: string, tests: string, file: string, find: string, put: string }} Fault */

/** @param {string} tests @param {string} file @param {[string, string, string][]} list name, what stands there, what is put there @returns {Fault[]} */
const plant = (tests, file, list) => list.map(([name, find, put]) => ({ name, tests, file: file.startsWith('styles/') || file.startsWith('tools/') ? file : `src/${file}`, find, put }));

/** @type {Fault[]} */
export const faults = [
  // ---------- how things move ----------
  ...plant('motion', 'motion/value.js', [
    ['turned round, it loses its speed', 'way.speed ?? (way.light ? 0 : this.speed(t))', 'way.speed ?? 0'],
    ['turned round, it jumps to where it was going', 'const place = this.at(t);', 'const place = this.to_;'],
    ['a fade that is turned round takes as long as a whole one', 'Math.max(1, way.light * Math.min(1, Math.abs(gap) / (way.full || 1)))', 'way.light'],
  ]),
  ...plant('motion', 'motion/clock.js', [
    ['the camera can’t hold the clock', 'return this.held ?? Math.max(', 'return Math.max('],
    ['the clock never sleeps', 'if (this.busy || this.pictures.length) this.wake();', 'this.wake();'],
  ]),
  ...plant('desk', 'motion/value.js', [['with reduced motion things still travel', 'if (this.clock.calm) return this.rest_();', '']]),
  ...plant('windows', 'motion/moves.js', [['the browser is never told that a movement is over', 'if (hints.has(what) === on) return;', 'if (!on || hints.has(what)) return;']]),
  ...plant('table', 'motion/rows.js', [
    ['new rows come in on top of the old ones', 'if (!ms) return come();', 'if (ms) return come();'],
    ['a row that is called back on its way out jumps to full light', 'if (was.light < 1 &&', 'if (false &&'],
  ]),
  // ---------- under the finger ----------
  ...plant('desk', 'motion/press.js', [
    ['a button acts though the finger let go somewhere else', '(verdict.done && verdict.button === button)', 'verdict.button === button'],
    ['a button stays down when the finger drags off it', '    else this.up(under.button);\n', ''],
    ['the last move decides, and not where the finger let go', 'done: done && isIn(under.box, event)', 'done: done && under.inside'],
    ['a button that can’t be used doesn’t shake its head', "this.moves.value(button, 'x').to(0, { rest: this.T.rest.freed, speed: this.T.refuse });", ''],
  ]),
  ...plant('deciding', 'motion/press.js', [['the button says what it did a little late', 'button.appendChild(said);', 'this.motion.after(40, () => button.appendChild(said));']]),
  ...plant('desk', 'motion/tokens.js', [['the icon under the pointer grows out of the tray', 'dock: { grow: 0.15, lift: 1,', 'dock: { grow: 0.2, lift: 5,']]),

  // ---------- one value, one frame ----------
  ...plant('pace', 'store/pace.js', [
    ['the figure ticks on after the words have turned', 'if (Math.abs(goal - amount.seen) <= amount.close) land();\n      else this.count();', 'this.count();'],
    ['undo waits before its words turn', "if (back) this.tell('land');", ''],
    ['undo turns its words before what the amount decides', '(goal - from) * T.landed : 0', '0 : 0'],
    ['a window opened in the middle shows another figure', 'if (this.amounts.size) this.behind.add(watcher);', ''],
    ['the place’s answer starts the figures too early', '    if (same) return;\n', ''],
    ['the figure runs past what is true', 'amount.seen = Math.min(high, Math.max(low, x));', 'amount.seen = x * 1.02;'],
    ['the figures don’t wait for the button', 'const wait = back || written ? 0 : Math.max(0, this.clearAt - now());', 'const wait = 0;'],
    ['a number you wrote yourself waits for a button', 'back || written ? 0', 'back ? 0'],
    ['what was on its way cuts the next journey short', '    amount.value.show = () => {};\n    amount.value.set(amount.goal);\n', ''],
  ]),
  ...plant('table', 'store/pace.js', [
    ['the old number comes back after Enter', 'written ? new Map() : this.goals()', 'this.goals()'],
    ['Switzerland is a little short on its way out of customs', 'if (from && doc[field] && from', 'if (doc[field] && from'],
    ['Switzerland is a little short on its way back to customs', 'if (from && doc[field] && from', 'if (from && from'],
  ]),
  ...plant('deciding', 'apps/document/page.js', [
    ['the words on the page turn a little after the figures', 'if (say(count, notReady(value))) moves.turned([count]);', 'this.host.motion.after(40, () => say(count, notReady(value)));'],
    ['the market leaves the page the moment it is ready', 'if (row) followStock(row, market, moves);', 'if (row && market.stock >= market.orders) row.remove();\n      else if (row) followStock(row, market, moves);'],
    ['the market doesn’t come back when it is undone', 'if (missing) this.reshape(() => {});', ''],
    ['Undo comes while the page is still closing up', 'else this.whenStill(() => this.showDecision());', 'else this.showDecision();'],
    ['the choice that isn’t taken still looks as if it could be', 'this.stepBack(button);', ''],
    ['the old sentences stay after the decision', '        this.say(STORY);\n', ''],
  ]),
  ...plant('deciding', 'apps/document/writing/paras.js', [['what somebody has written is written over', ' && text === this.content.get(id);', ';']]),
  ...plant('deciding', 'motion/moves.js', [
    ['the landing is a cut', 'light.to(1, { light: ms, full: 1 - low });', 'light.set(1);'],
    ['the words turn in full light', '      this.value(element, \'o\').to(low, { light: this.T.land.out, full: 1 - low, start: 0.5 });\n', ''],
    ['undone just before it lands, words stay pale', 'this.turned(this.turning);', ''],
  ]),
  ...plant('deciding', 'motion/tokens.js', [
    ['a sentence is empty for a moment as it changes', 'low: 0.45, up: 0.5,', 'low: 0, up: 0,'],
    ['the button can’t be read before everything moves', 'hold: 200,', 'hold: 120,'],
    ['the figures move behind the words of ⌘K', 'clear: 100,', 'clear: 0,'],
  ]),
  ...plant('deciding', 'apps/shared/deciding.js', [['anybody can decide', 'isMine: () => desk.who() === desk.me,', 'isMine: () => true,']]),
  ...plant('deciding', 'launch/words.js', [['it says 100 % while something is missing', 'part < 1 ? Math.min(99, whole) : whole', 'whole']]),
  ...plant('table', 'apps/shared/stock.js', [['Switzerland has no gap', "const ready = standing({ stock, orders }) === 'ready';", "const ready = standing({ stock, orders }) !== 'short';"]]),
  ...plant('table', 'launch/markets.js', [
    ['what Germany has over helps the United Kingdom', 'covered: orders - gap', 'covered: Math.min(orders, add((market) => market.stock))'],
    ['what waits at customs is counted as missing', 'missing: gap - customs', 'missing: gap'],
    ['the table says two markets where the page says one', "const short = those(markets, 'short').length;", 'const short = waiting(markets).length;'],
  ]),
  ...plant('table', 'apps/sheets/sheet.js', [
    ['a press somewhere else loses the number you wrote', '&& this.finish(true);', '&& this.finish(false);'],
    ['a number you wrote counts up to itself', ', { written: true });', ');'],
    ['what waits at customs is never told', "    say(this.sum.querySelector('[data-papers]'), papers);\n", ''],
  ]),

  // ---------- ⌘K ----------
  ...plant('question', 'desk/palette.js', [
    ['the desk is dark before the panel is there', 'panel.style.opacity = opacity(part / SOLID);', 'panel.style.opacity = opacity((part - 0.3) / 0.7);'],
    ['the panel is empty for a moment as it leaves', 'words.style.opacity = opacity(part / WORDS);', 'words.style.opacity = opacity((part - 0.4) / 0.6);'],
    ['the words of ⌘K lie clear over the desk’s', 'words.style.opacity = opacity(part / WORDS);', "words.style.opacity = '';"],
    ['the panel jumps away at the end', '{ light: this.T.light.close, start: 0.5, done }', '{ light: 30, done }'],
    ['asked again on its way out, it begins from nothing', '    this.leaving?.off();\n', '    this.leaving?.off();\n    this.light.set(0);\n'],
    ['the keys stay with a question that has been left', '    this.giveBack();\n', ''],
  ]),
  ...plant('question', 'desk/desk.js', [['“Moved” stands beside “1,615 short”', 'if (asked && button) this.palette.agree();', '']]),
  ...plant('question', 'desk/backdrop.js', [
    ['the ground is painted in one go, and a frame is lost', '(!spare || spare.timeRemaining() > SPARE)', 'true'],
    ['the ground isn’t painted before it is asked for', 'this.timer = window.setTimeout(() => this.whenQuiet(), QUIET);', ''],
    ['the ground shows the desk as it was before', 'changes.some((change) => this.matters(change)) && this.stale()', 'false'],
  ]),

  // ---------- windows ----------
  ...plant('windows', 'scenes.js', [['side by side, the windows hang off a laptop’s screen', 'w - 64 - gap', 'w']]),
  ...plant('windows', 'desk/frame.js', [
    ['a window jumps off towards the Dock', 'light: this.T.light.dock, start: 0.5,', 'light: this.T.light.dock, start: 0.05,'],
    ['a window dissolves above its icon', 'until: 0.95, gone: 0.99', 'until: 0.4, gone: 0.9'],
    ['called back on its way in, it starts from the Dock again', 'if (fresh) for (const name of OFF)', 'for (const name of OFF)'],
    ['a window slides on when it is let go', 'this.x.set(0);\n    this.y.set(0);\n    this.home(left);', 'this.x.set(60);\n    this.home(300);'],
    ['a window stops growing where the hand let it go', 'this.home(left);\n  }', '}'],
    ['a window fills the desk from the wrong size', 'this.wide.set(w / place.w);', 'this.wide.set(1);'],
    ['two sets of words while a window changes size', 'this.moves.rows.wait(words, out,', 'this.moves.rows.wait(words, 0,'],
  ]),
  ...plant('windows', 'desk/drag.js', [
    ['a window can be lost under the menu bar', 'between(TOP, top + down,', 'between(-9999, top + down,'],
    ['a window can be pulled off the side of the desk', 'between(KEEP_IN_REACH.x - place.w, left + across, desk.w - KEEP_IN_REACH.x)', 'left + across'],
  ]),
  ...plant('windows', 'desk/windows.js', [['a smaller screen leaves windows out of reach', 'Math.max(80 - w, Math.min(x, size.w - 80))', 'x']]),

  ...barkbot(plant), ...fields(plant),
  ...files(plant),
  ...fits(plant),

  // ---------- light and dark ----------
  ...theme(plant),
  ...speed(plant),
  ...then(plant),

  // ---------- two people at once ----------
  ...plant('together', 'store/edits.js', [['somebody else’s number is written over in silence', 'rev: doc.rev,', 'rev: Infinity,']]),
  ...plant('together', 'desk/clash.js', [
    ['a clash is met with silence', 'return this.ask(`${type} ${id} ${field}`, change, how, seen);', 'return;'],
    ['your own last change is held against you', 'if (tries > TRIES || !this.isUntouched(change, clash))', 'if (true)'],
    ['somebody loses the window that was shared with them', '[...new Set([...file.people, ...edit.set.people])]', '[...edit.set.people]'],
    ['the question goes on saying what stood there before', 'store.watch({ type, id }, follow)', '() => {}'],
  ]),
  ...plant('meanwhile', 'desk/clash.js', [
    ['your own change on top hides somebody else’s', 'if (tries > TRIES || !this.isUntouched(change, clash))', "if (tries > TRIES || this.desk.whoDid(this.desk.changesTo(clash[0])[0]) !== 'you')"],
    ['the question names you, though somebody else was there', 'const other = since.find((one) => one.by !== store.me.id);', 'const other = since[0]?.by === store.me.id ? undefined : since[0];'],
    ['somebody who did nothing since is blamed', 'if (saw && sameContent(value, saw[field])) break;', ''],
    ['a window that somebody else has shared since can’t be taken back', '    if (how.back) {\n      const undone', '    if (false) {\n      const undone'],
    ['it asks though what you wanted stands there', '(this.isAsWanted(change) ? notes.unask(key) : notes.redraw(key))', 'notes.redraw(key)'],
  ]),
  ...plant('meanwhile', 'store/memory.js', [['a question is gone after a reload, and your number with it', '...this.told, ', '']]),
  ...plant('meanwhile', 'desk/clash.js', [['what settled itself is asked about after a reload', 'this.together(change, how)) return seen();', 'this.together(change, how)) return;']]),
  ...plant('meanwhile', 'store/memory.js', [['what you have undone comes back, or is asked about', 'const isWanted = ended.length % 2 === 1;', 'const isWanted = true;']]),
  ...plant('question', 'desk/palette.js', [['⌘K answers about something else the second time', 'this.lastAnswer = null;', '']]),
  ...plant('gate', 'desk/clash.js', [
    ['what was refused after a reload is never said', 'desk.store.refused((list) => this.seeLate(list));', ''],
    ['what you have answered is asked again', 'const seen = () => desk.store.seen(one.id);', 'const seen = () => {};'],
    ['a question is gone before it is answered, if you load the page again', 'late.set(one.id, () => desk.notes.unask(one.id));', 'late.set(one.id, () => desk.notes.unask(one.id)); seen();'],
  ]),
  ...plant('gate', 'desk/content.js', [['whoever is told something new still finds the old', '  for (const type of types) store.watch({ type }, ({ value }) => kept.set(type, value));', '  for (const type of types) store.watch({ type }, ({ value }) => (kept.has(type) ? setTimeout(() => kept.set(type, value), 1) : kept.set(type, value)));']]),
  ...plant('together', 'desk/desk.js', [
    ['a refused number is said to have been saved', '      this.notes.clear();\n      const seen', '      const seen'],
  ]),
  ...plant('together', 'desk/notes.js', [['the question goes away before it is answered', "    this.fadeOut(this.note);\n    this.note = null;", "    this.element.replaceChildren();\n    this.note = null;\n    this.questions = [];\n    this.question = null;"]]),
  ...plant('together', 'desk/time.js', [['two people move the same units twice', '${this.now().toISOString()} ${number}', '2027-01-14T14:20:00.000Z']]),
  ...plant('memory-store', 'store/place.js', [
    ['the same thing is taken back twice from two windows', 'if (undone?.undone) return null;', ''],
    ['a number written over somebody’s counting gets no question', 'Object.keys({ ...edit.set, ...edit.add })', 'Object.keys({ ...edit.set })'],
    ['only the last thing can be taken back', 'return (mark, edit, field, theirs) => sameContent(theirs, put(edit, field));', 'return (mark) => mark.change === undone.id;'],
  ]),
  ...plant('windows', 'store/pace.js', [['a closed window goes on listening', '      watcher.stop();\n      this.watchers.delete(watcher);', '']]),
  ...plant('gate', 'gate/enter.js', [
    ['the key lives on after you have signed out', 'signOut(place, mine).catch(() => {})', 'Promise.resolve()'],
    ['signing out on a dead line keeps you waiting', 'Promise.race([done, new Promise((go) => window.setTimeout(go, ms))]);', 'done;'],
  ]),

  // ---------- words stay words ----------
  ...plant('markup', 'html.js', [
    ['what somebody writes comes alive as markup', "return String(value).replace(/[&<>\"']/g, (mark) => MARKS[mark]);", 'return String(value);'],
    ['a quote in a name opens an attribute', `'"': '&quot;'`, `'"': '"'`],
    ['forgotten markup slips through', 'if (!(inside instanceof Html)) throw', 'if (false) throw'],
  ]),
  ...plant('markup', 'desk/people.js', [['a strange id writes its own style', "(/^[a-z][\\w-]*$/i.test(id) ? `var(--${id}, var(--scout))` : 'var(--scout)')", '`var(--${id})`']]),

  // ---------- what can be read ----------
  ...plant('look', 'styles/base.css', [
    ['the quiet words can’t be read in the light theme', '--fg3: #6b6b6b;', '--fg3: #8b8b8b;'],
    ['a menu is too pale for its words', '--menu: #2a2a2b;', '--menu: #6a6a6b;'],
  ]),
  ...plant('look', 'styles/apps.css', [
    ['the page’s own words don’t wrap', '.col p { font-size: 16px;', '.col p { white-space: nowrap; font-size: 16px;'],
  ]),
  ...plant('look', 'styles/palette.css', [['something goes on by itself with reduced motion', '.awake:not(.calm) .mir', '.awake .mir']]),
  ...plant('look', 'styles/base.css', [['the style sheets have a time of their own', 'opacity var(--t-ring, 120ms) linear', 'opacity 200ms linear']]),

  // ---------- keeping what people do ----------
  ...plant('memory-store', 'store/place.js', [
    ['a change that is sent twice counts twice', 'if (!this.answers.has(sent.id)) this.answers.set', 'this.answers.set'],
    ['half of a refused change is kept', 'const docs = new Map(this.docs);', 'const { docs } = this;'],
    ['somebody else’s words are written over without a word', 'if (clash.length) return', 'if (false) return'],
  ]),
  ...plant('memory-store', 'store/memory.js', [
    ['a reload loses what was waiting', 'this.keep.write(', 'void ('],
    ['units are counted twice while an answer is on its way', 'if (saved.length) for (const one of saved) this.settle(one, null);\n    else this.refresh();', 'this.refresh();'],
  ]),

  // ---------- the lent Barkpark ----------
  ...trial(plant),
  ...plant('gate', 'gate/gate.js', [
    ['the password stays in the page', "    password.value = '';\n", ''],
    ['a password that was shown stays shown', '    this.show(false);\n', ''],
    ['a wrong password is met with silence', "    say(why, words);\n    why.classList.add('no');", ''],
    ['the desk pops up when the gate goes', 'this.T.light.theme, () => this.element.remove()', '1, () => this.element.remove()'],
    ['empty fields are sent', 'if (empty) return', 'if (false) return'],
  ]),
  ...plant('gate', 'gate/enter.js', [
    ['every reload asks for the password', 'kept.setItem(KEPT, JSON.stringify(session));', ''],
    ['the password is kept for next time', 'kept.setItem(KEPT, JSON.stringify(session));', "kept.setItem(KEPT, JSON.stringify({ ...session, again: gate.part('.card')?.html, password: `${session.me.name.split(' ')[0].toLowerCase()}-in-the-test` }));"],
    ['signing out signs nobody out', '        kept.removeItem(KEPT);\n        const within', '        const within'],
    ['an ended sign-in waits for ever', "if (state === 'stuck') yes(false);", "if (state === 'stuck') return;"],
    ['the page is silent while Barkpark doesn’t answer', "else if (state === 'offline') gate.waits(NO_ANSWER, true);", ''],
  ]),
  ...plant('gate', 'desk/menubar.js', [['the menu bar is silent about the trial', "const lent = trial ? ", "const lent = false ? "]]),
  ...plant('gate', 'gate/gate.js', [['there is no dog at the gate', '<path d="${DOG}"/>', '<path d="BarkOS"/>']]),
  ...plant('gate', 'desk/menus.js', [
    ['the whole sentence can’t be read again', '<p class="says">${trial.says}</p>', ''],
    ['“Sign out” hangs in the air, where an icon would have been', 'this.lines.some((one) => one?.icon) &&', 'true &&'],
  ]),
  ...plant('gate', 'desk/connection.js', [
    ['nobody is told that the net is gone', "if (state === 'offline') this.timer = window.setTimeout(() => this.show(), SOON);\n      else this.show();", "if (state !== 'offline') this.show();"],
    ['a blink of the net is shouted about', 'const SOON = 700;', 'const SOON = 1;'],
    ['“Offline” stays when the net is back', "if (!this.element) return old && moves.fade(old, null, 0, moves.T.light.shut, () => old.remove());", 'if (!this.element) return;'],
    ['nobody is told that the sign-in has ended', "if (state === 'stuck') notes.say(", "if (false) notes.say("],
  ]),
  ...plant('gate', 'desk/desk.js', [
    ['a refused change is said to have been done', 'refused || how.landed?.()', 'how.landed?.()'],
    ['a refused change goes back without a word', "this.notes.say(no.say ?? 'That could not be saved.');", 'this.notes.clear();'],
    ['you meet yourself on your own desk', 'id !== this.me && id !== ANYBODY', 'id !== ANYBODY'],
    ['Nora is a stranger on her own desk', 'people.find(({ user }) => user === account) ?? ', ''],
  ]),
  ...plant('gate', 'apps/shared/deciding.js', [['“Decided by you” though somebody else did', 'const decider = () => desk.whoDid(', "const decider = () => 'you' ?? desk.whoDid("]]),
  ...writing(plant),

  ...mac(plant),

  // ---------- the menus, and nothing hollow ----------
  ...plant('menus', 'desk/commands.js', [
    ['a line in a menu does nothing', "run: () => desk.look.to('light')", 'run: () => {}'],
    ['a menu offers what belongs to an app behind', 'const front = windows.front();\n  return front?.app.menu', "const front = windows.get('markets');\n  return front?.app.menu"],
    ['a menu shows a key that the browser keeps for itself', "key: isInstalled ? 'W' : undefined", "key: 'W'"],
    ['Sign Out is offered where nobody has signed in', '...(desk.leave ? [null, signOut(desk)] : [])', 'null, signOut(desk)'],
  ]),
  ...plant('menus', 'desk/desk.js', [
    ['a name with nothing behind it is shown', '!file.empty && this.appFor(file.kind)', 'true'],
    ['somebody signed in is offered to be somebody else', 'this.here.areOthers ? [] : this.others', 'false ? [] : this.others'],
  ]),
  ...plant('menus', 'desk/keys.js', [['⇧⌘Z takes back one more', 'if (redo) hand.redo();', 'if (redo) hand.undo();']]),
  ...plant('menus', 'desk/done.js', [
    ['something new is done, and redo brings back the old', 'if (!change.undoes) return undefined;', ''],
    ['what is done again can’t be taken back again', '!change.undone && isDoing(changes, change));', '!change.undone && !change.undoes);'],
  ]),
  ...plant('menus', 'apps/shared/ticked.js', [['what is done again is nobody’s', 'isDoing(changes, change)', '!change.undoes']]),
  ...plant('menus', 'desk/windows.js', [
    ['a hidden app is still in front', '!window.away && !window.hidden).sort', '!window.away).sort'],
    ['Show All puts you somewhere else', 'if (front) front.z = this.highest() + 1;', ''],
    ['the number goes with the app that is quit', 'this.letGo(window);\n    this.list', 'this.list'],
    ['the number goes with the app that is hidden', '    work.save?.();\n', ''],
    ['a menu takes the caret away', '!event.target.closest(TAKES)', 'false'],
  ]),
  ...plant('menus', 'desk/menus.js', [
    ['Escape in a menu throws away the number, too', 'this.key(event) && event.stopPropagation()', 'this.key(event)'],
    ['pointer and keys light a line each', "this.lit?.classList.remove('at');", ''],
    ['nothing says which line was chosen', "      button.classList.add('at');\n      if (menu)", '      if (menu)'],
    ['what is chosen waits for the blink', '    line?.run?.();\n', '    motion.after(100, () => line?.run?.());\n'],
    ['letters never make a word', 'this.typed = longer ? this.typed + letter : letter;', "this.typed = '';"],
  ]),
  ...plant('menus', 'apps/sheets/sheet.js', [
    ['View throws away the number you wrote', "this.finish(true); // a press in a menu", "this.editing = null; // a press in a menu"],
    ['a column throws away the number you wrote', "      this.finish(true);\n      this.sort", "      this.editing = null;\n      this.sort"],
  ]),
  ...plant('menus', 'apps/document/by-menu.js', [
    ['pasting leaves what was chosen', 'if (chosen) hand.replace(null, chosen, words', 'if (chosen) hand.replace(null, { start: chosen.end, end: chosen.end }, words'],
    ['words are cut that were never copied', "if (!chosen || !document.execCommand('copy')) return false;", ''],
  ]),
  ...plant('menus', 'desk/editing.js', [
    ['the browser says no to pasting, and nobody is told', "return this.refused('paste', 'V');", 'return;'],
    ['Undo in the words takes back what was done on the desk', 'return written?.isHere() ? written : this.onDesk();', 'return this.onDesk();'],
  ]),
  ...plant('clock', 'desk/time.js', [
    ['the clock stands still', '      window.setTimeout(look, Math.min(', '      Math.min(1, Math.min('],
    ['the clock turns some seconds late', 'Math.min(LONGEST, MINUTE - (this.now().getTime() % MINUTE))', 'LONGEST'],
    ['after a night with the lid closed the clock is wrong', 'const LONGEST = 5_000;', 'const LONGEST = 60_000;'],
    ['whoever comes back sees the old time', "window.document.addEventListener('visibilitychange', tell);", "window.document.addEventListener('visibilitychange', () => {});"],
    ['the camera’s time goes', 'this.painted?.time ?? ', ''],
  ]),
  ...plant('clock', 'desk/time.js', [
    ['yesterday looks like today', 'if (then >= this.morning()) return time;', 'return time;'],
    ['on a desk that stands open, yesterday looks like today', '      day = this.date;\n      tell();', '      day = this.date;'],
  ]),
  ...plant('told', 'desk/told.js', [
    ['you are told of what you did yourself', 'change.by !== store.me.id && ', ''],
    ['you are told of what was taken back', ' && !change.undone && isDoing(changes, change)', ''],
    ['you are told again after a reload', 'window.localStorage.setItem(this.key, JSON.stringify(all));', ''],
    ['three things are a pile', 'const APART = 2;', 'const APART = 9;'],
    ['you are told behind another tab, where you don’t see it', 'if (this.desk.document.hidden) return;', ''],
    ['a browser that remembers nothing says it all again', '({ at }) => at <= last', '() => false'],
    ['it says that somebody is told who has no account', 'return user ?', 'return true ?'],
    ['it says that somebody is told where nobody else can be', "if (!here.areOthers) return 'nobody else can be on this desk';", "if (!here.areOthers) return '';"],
  ]),
  ...plant('told', 'apps/pictures/index.js', [['you are reminded of what is done already', ' && !isApproved() && picture().approver', ' && picture().approver']]),
  ...plant('clock', 'apps/pictures/index.js', [['reminded at a time that was painted', 'reminded: desk.time.moment()', "reminded: '14:20'"]]),

  // ---------- the last word before the tab is closed ----------
  ...plant('keeping', 'store/barkpark/doors.js', [
    ['the last word goes with the tab', "'idempotency-key': key }, keepalive, isLeft", "'idempotency-key': key }, isLeft"],
    ['closing stops the save that is on its way', 'isLeft: true });', 'isLeft: false });'],
  ]),
  ...plant('store/doors', 'store/barkpark/doors.js', [
    ['too much is asked to outlive the page, and the browser refuses all of it', 'const keepalive = this.outliving + size <= OUTLIVES;', 'const keepalive = true;'],
    ['what outlives the page is counted in letters', 'const size = bytes(body);', 'const size = body.length;'],
    ['what is on its way is never counted out again', '      if (keepalive) this.outliving -= size;', ''],
    ['a closed store goes on sending', "if (this.closing.signal.aborted) throw new NoAnswer('closed');", ''],
  ]),

  // ---------- who is here ----------
  ...plant('faces', 'desk/here.js', [
    ['people the content speaks of are drawn as if they were here', 'if (!this.areOthers) return desk.others(desk.workspace.here);', 'return desk.others(desk.workspace.here);'],
    ['faces stay when nobody knows any more', 'this.list = list;', 'this.list = list ?? this.list;'],
    ['somebody the content doesn’t know isn’t seen at all', "desk.personOf(id) ?? stranger(id, name || 'Somebody')), at }));", 'desk.personOf(id)), at })).filter((one) => one.id);'],
  ]),
  ...plant('faces', 'desk/desk.js', [
    ['nobody sees what you have in front of you', 'this.here.turnTo(front?.id, front?.row);', ''],
    ['you are still here for the others when you have left the page', 'this.store.close(); // the others', '// the others'],
  ]),
  ...plant('faces', 'store/memory.js', [['a hand that still moves as the page goes breaks it', '    this.faces = unknown; //', '    //']]),
  ...plant('faces', 'desk/people.js', [['the face of whoever has gone stays', 'for (const gone of standing.values()) {', 'for (const gone of []) {']]),
  ...plant('faces', 'apps/sheets/sheet.js', [['nobody sees which row you are in', '    this.host.at(id);\n', '']]),
  ...plant('faces', 'desk/people.js', [
    ['whoever the content doesn’t know has no colour', ', var(--scout))`', ')`'],
    ['a name that begins with an emoji shows half of it', '[...new Intl.Segmenter().segment(name)][0]?.segment', 'name[0]'],
  ]),
  ...plant('faces', 'gate/enter.js', [
    ['she signs out, and the others go on seeing her', 'await within(GOODBYE, store.goodbye());', ''],
  ]),
  ...plant('faces', 'desk/desk.js', [['a window that lies behind says where you are', 'if (this.windows.front() === window) this.here.turnTo', 'this.here.turnTo']]),
  ...plant('windows', 'apps/sheets/index.js', [['a table that is closed goes on listening', '        sheet.stop();\n', '']]),
  ...plant('faces', 'apps/document/page.js', [['two people who aren’t here have their cursors on the page', 'const isScenery = !this.host.here.areOthers;', 'const isScenery = true;']]),

  ...plant('cursors', 'apps/document/writing/cursors.js', [
    ['a cursor stands in words its person isn’t at', 'if (!para || para.base.text.length !== waits.long) return;', 'if (!para) return;'],
    ['a cursor is left behind by the words its person writes', 'spot.base !== base.text;', 'false;'],
    ['a cursor is one space off after a word', 'slid.at === offset ? slid :', 'false ? slid :'],
    ['places are told as fast as the caret moves', 'const SELDOM = 1000;', 'const SELDOM = 0;'],
    ['the last place is never told', 'return void (this.telling = motion.after(left, () => this.tell()));', 'return;'],
    ['the cursor stays when its person has gone', 'if (!on.has(id)) this.leave(id, cursor);', '{}'],
    ['the cursor stays when its person has left the text', "hand.box.addEventListener('focusout', () => host.motion.after(0, tell));", ''],
    ['a cursor hangs in the air where a line was', 'if (!para || para.gone) this.hide(cursor);', 'if (!para) this.hide(cursor);'],
    ['the name lies over the words for ever', 'cursor.naming = motion.after(moves.T.named,', 'cursor.naming = motion.after(1e9,'],
  ]),

  // ---------- who did it ----------
  ...plant('together', 'desk/desk.js', [['undo takes away what somebody else has done again', 'if (theirs) return clash({ clash: [theirs] });', '']]),
  ...plant('together', 'desk/clash.js', [['undo asks about what somebody has taken back again', 'find((change) => !change.undone && isDoing(all, change))', 'find(() => true)']]),
  ...plant('together', 'apps/pictures/index.js', [['the still is approved by whoever was asked to', 'approvedBy: () => tickedBy(desk, task().id)', 'approvedBy: () => desk.person(picture().approver).short']]),
  ...plant('together', 'apps/tasks/index.js', [['a task somebody else ticked carries the name of the one it was for', "const by = done && tickedBy(this.host, id);", "const by = '';"]]),
  ...plant('together', 'apps/shared/ticked.js', [['taking back what you undid makes it yours', '&& isDoing(changes, change) ', '']]),

  // ---------- what somebody has deleted ----------
  ...plant('missing/work', 'desk/desk.js', [['an id that leads to nobody stops the window', "?? { id, title: name, short: name, role: '' }", '']]),
  ...plant('missing/deleted', 'desk/desk.js', [['without its workspace the desk doesn’t open', '[this.workspace = NOWHERE]', '[this.workspace]']]),
  ...plant('missing', 'desk/desk.js', [['a line to a file that is gone breaks', "if (!this.content.one('file', file)) return this.notes.say('That file is gone');", '']]),
  ...plant('missing/files', 'desk/lines.js', [['with nobody to look as, ⌘K breaks', '    other && {', '    {']]),
  ...plant('missing/deleted', 'start.js', [['without one file the desk doesn’t open', "if (desk.content.one('file', file)) ", '']]),
  ...plant('missing', 'apps/tasks/index.js', [
    ['a task that is gone can still be ticked', 'if (!this.tasks.some(({ id }) => id === line.dataset.task)) line.remove();', '{}'],
  ]),
  ...plant('missing', 'apps/shared/deciding.js', [['a decision that is gone can still be taken', "!decision() ? 'The decision is gone' : ", '']]),
  ...plant('missing', 'apps/sheets/sheet.js', [
    ['a market that is gone keeps its row', "this.rearrange('gone');", '{}'],
    ['a half-written number is lost when another market goes', 'field.value = half.value;', ''],
    ['a half-written number loses the keys when another market goes', 'field.focus();\n    field.setSelectionRange', 'focus(this.rows);\n    field.setSelectionRange'],
    ['the table is stuck when the market you write in goes', "!value.some(({ id }) => id === this.editing)) this.giveUp();", 'false) this.giveUp();'],
  ]),
  ...plant('missing', 'launch/decision.js', [['without its task nobody can decide', '...(task ? [onTopOf(task', '...(true ? [onTopOf(task']]),
  ...plant('store/barkpark', 'store/barkpark/stream.js', [['a change that comes late, just as the line breaks, is never asked for', 'this.last - this.since[0].at >= this.pace.settled', 'true']]),
  ...plant('store/barkpark', 'store/barkpark/line.js', [['half a change before a break is counted twice, and everything is fetched again', 'this.gather.empty(); // half', '// half']]),
  ...plant('check', 'tools/check.js', [
    ['a mend that isn’t committed hides that what is committed is broken', "says('Changed and not committed", "if (false) says('Changed and not committed"],
    ['a test that somebody has deleted is never missed', "says('Deleted here", "if (false) says('Deleted here"],
  ]),
  ...plant('serve', 'tools/serve.js', [
    ['the file system changes the slashes in the address', 'posix.normalize(', 'posix.win32.normalize('],
    ['a backslash from an address reaches the file system', String.raw`[^\\]*`, '[^]*'],
    ['the trial is served without its Barkpark', 'barkpark ? `<meta', 'false ? `<meta'],
    ['everything in the folder is served', 'kind && OURS.test(path) ?', 'kind ?'],
    ['Chrome isn’t told what kind of file the app is in', 'application/manifest+json', 'application/json'],
    ['one bad address stops the server', '  } catch {\n    return null;\n  }', '  } finally {\n  }'],
    ['a file that goes away stops the server', '.catch(() => null) : null;', ' : null;'],
    ['the trial opens on another address than its own', 'if (barkpark && ask.headers.host', 'if (false && ask.headers.host'],
  ]),
];

/** Faults whose place in the code has changed. Until they are moved, they prove nothing. */
export function misplaced() {
  const text = (file) => readFileSync(join(import.meta.dirname, '../..', file), 'utf8');
  return faults.filter(({ file, find }) => text(file).split(find).length !== 2);
}
