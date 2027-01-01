import { big, dim, facts, go, tale, top } from '../../desk/answer.js';
import { all, become, carrying, focus, looksLike, onPress, point } from '../../desk/dom.js';
import { draw, fill, html, icon } from '../../html.js';
import { capital } from '../../launch/words.js';
import { onTopOf } from '../../store/edits.js';
import { tickedBy } from '../shared/ticked.js';
import { inShort, NewTask, PLUS } from './new.js';

/**
 * Tasks: what is open, and what is done.
 *
 * A task you tick yourself travels to its new place. One that is done by something you did elsewhere is ticked where it
 * stands, and the list is sorted when it is opened again: nothing moves that you didn't move.
 *
 * What is written on the last line under Open (new.js) is a task of its own, with your name on it. Those that others write come up where
 * they belong, and the ones below make room.
 */

const FILE = 'tasks';

/** The height the seven tasks need, and the line for the next one. */
const tall = (low) => (low ? 388 : 422);

const groupOf = ({ state }) => (state === 'done' ? 'done' : 'open');

class Tasks {
  /** @param {any} host */
  constructor(host) {
    this.host = host;
    this.tasks = [];
    /** The task that has just been ticked here. @type {string | null} */
    this.ticked = null;
    /** The task somebody was sent here to see. @type {string | null} */
    this.shown = null;
    /** Where each task stood before the list was drawn anew. @type {Map<string, { is: string, stands: string }> | null} */
    this.stood = null;
    /** The task that is being saved from the line it was written on: it is on the screen already. */
    this.isWritten = false;
    /** The press began on the line. Letters are marked with it, and it may end anywhere. */
    this.isMarking = false;
    this.line = new NewTask(host, (title) => this.add(title));
    fill(host.element, html`<div class="list" data-scrolls></div>`);
    host.watch({ type: 'task' }, (seen) => this.see(seen));
    onPress(host.element, ({ target }) => (this.isMarking = Boolean(target.closest('.tkn'))));
    host.element.addEventListener('click', (event) => this.click(event));
    host.offer(host.element, (target) => this.offer(target));
  }

  /** @param {import('../../store/pace.js').Seen} seen */
  see({ value, truth, moment }) {
    this.tasks = moment === 'near' ? truth : value;
    if (moment === 'start') return this.draw();
    if (moment === 'near') return this.host.moves.near(this.outdated().map(({ line }) => line));
    if (moment !== 'land') return;
    if (this.ticked) this.move(this.ticked);
    else this.follow();
    this.ticked = null;
  }

  draw() {
    const box = this.host.element.firstElementChild;
    fill(box, html`<div class="todo"></div>`);
    this.list = /** @type {HTMLElement} */ (box.firstElementChild);
    this.redraw();
  }

  /** Every line anew, but the one you may be writing on. Whoever had the keys has them still. */
  redraw() {
    const { list, line } = this;
    const { activeElement } = this.host.document;
    const at = list.contains(activeElement) && /** @type {HTMLElement} */ (activeElement.closest('[data-task]'))?.dataset.task;
    line.keep(() => {
      fill(list, this.listHtml());
      list.querySelector('.tkn').replaceWith(line.element);
    });
    if (at && at !== PLUS) focus(carrying(list, 'task', at));
  }

  /** @param {boolean} [isWhole] with the name of a group that has nothing in it */
  listHtml(isWhole = false) {
    const group = (name, state) => {
      const tasks = this.tasks.filter((task) => this.groupOf(task) === state);
      const count = this.tasks.filter((task) => groupOf(task) === state).length;
      const head = html`<div class="gl" data-task="${state}"><span>${name}</span><span class="n">${count}</span></div>`;
      return (isWhole || tasks.length > 0) && [head, ...tasks.map((task) => this.taskHtml(task))];
    };
    return html`${group('Open', 'open')}<i class="tkn"></i>${group('Done', 'done')}`;
  }

  /** Each task that has a line: whether it is done, and the group it stands in. */
  stands() {
    let group;
    const line = ({ dataset: { task }, classList }) => (classList.contains('gl') && (group = task), [task, group]);
    const groups = new Map(all(this.list, '[data-task]').map(line));
    return new Map(this.tasks.filter(({ id }) => groups.has(id)).map((task) => [task.id, { is: groupOf(task), stands: groups.get(task.id) }]));
  }

  /** In the past a task that was as it is now stands where it stands now, also when it was ticked from elsewhere. So it does when another one comes or goes. */
  groupOf(task) {
    const now = (this.stood ?? this.host.like)?.get(task.id);
    return now?.is === groupOf(task) ? now.stands : groupOf(task);
  }

  /** What is done carries the name of whoever did it, as far as anybody knows, and what is open the one it is for. */
  taskHtml({ id, title, who, state }) {
    const done = state === 'done';
    const by = done && tickedBy(this.host, id);
    const mine = (by ? by === 'you' && this.host.who() === this.host.me : this.host.isYours(who)) && ' me';
    return html`<button class="tk1${done && ' done'}${id === this.shown && ' on'}" data-task="${id}" data-name="task"${id === this.shown && html` aria-current="true"`}><span class="ic">${icon(done ? 'task' : 'circle')}</span><span class="tx">${title}</span><span class="ow${mine}">${by ? capital(by) : this.host.nameOf(who)}</span></button>`;
  }

  /** Lines that no longer say what is so, each with what it should look like. */
  outdated() {
    const fresh = draw(this.host.document, html`<div>${this.listHtml(true)}</div>`);
    const now = (line) => carrying(fresh, 'task', line.dataset.task);
    return all(this.list, '[data-task]:not(.tkn)')
      .map((line) => ({ line, now: now(line) }))
      .filter(({ line, now }) => now && !looksLike(line, now));
  }

  /** Every line says what is true, where it stands. */
  follow() {
    const ids = all(this.list, '.tk1').map((line) => line.dataset.task);
    const isThere = (id) => this.tasks.some((task) => task.id === id);
    if (ids.length !== this.tasks.length || !ids.every(isThere)) return this.comeAndGo();
    const lines = this.outdated();
    for (const { line, now } of lines) become(line, now);
    this.host.moves.turned(lines.map(({ line }) => line));
  }

  /** Somebody has written a task, or taken one away. The others stand in the group they stood in. */
  comeAndGo() {
    const stood = this.stands();
    const change = () => {
      this.stood = stood;
      this.redraw();
      this.stood = null;
    };
    if (this.isWritten) change();
    else this.shift(change);
  }

  /** @param {string} id */
  move(id) {
    this.shift(() => this.redraw(), id);
  }

  /** @param {() => void} change @param {string} [lead] the one that goes first */
  shift(change, lead) {
    const list = { box: this.list, rows: '[data-task]', key: (line) => line.dataset.task };
    this.host.moves.rows.shift(list, change, { name: 'task', ...(lead && { lead }) });
  }

  /** It stands last, with the name of whoever wrote it. @param {string} title */
  add(title) {
    const { author, content } = this.host;
    const order = Math.max(-1, ...content.all('task').map((task) => task.order ?? 0)) + 1;
    this.isWritten = true;
    this.host.commit({ label: `Add “${inShort(title)}”`, edits: [{ type: 'task', id: crypto.randomUUID(), set: { title, who: author, state: 'open', order } }] }, { written: true });
    this.isWritten = false;
  }

  /** In sight, and marked until something is ticked here. @param {string} id */
  show(id) {
    this.shown = id;
    this.mark();
    carrying(this.list, 'task', id)?.scrollIntoView({ block: 'nearest' });
  }

  mark() {
    for (const line of all(this.list, '.tk1')) {
      line.classList.toggle('on', line.dataset.task === this.shown);
      point(line, line.dataset.task === this.shown);
    }
  }

  click(event) {
    const button = event.target.closest('button');
    if (button && !this.host.press.counts(event, button)) return;
    if (button?.dataset.task === PLUS) return this.line.write();
    const isOnLine = this.isMarking || event.target.closest('.tkn');
    if (button || !isOnLine) this.line.finish(); // not as the press began: the tasks below would have moved from under it
    if (!button) return;
    this.tick(this.tasks.find(({ id }) => id === button.dataset.task));
  }

  /** What can be done with the task under the pointer. Somebody else may do it while the menu is open, and then it isn’t done the other way. @param {Element} target @returns {import('../../desk/menus.js').Thing | null} */
  offer(target) {
    const find = (id) => this.tasks.find((task) => task.id === id);
    const task = find(/** @type {HTMLElement | null} */ (target.closest('.tk1'))?.dataset.task);
    if (!task) return null;
    const { id, title } = task;
    const run = () => {
      const now = find(id);
      if (now && groupOf(now) === groupOf(task)) this.tick(now);
    };
    return { title, of: [{ type: 'task', id }], lines: [{ text: groupOf(task) === 'done' ? 'Open Again' : 'Tick', run }] };
  }

  /** Or opens it again. @param {any} task as it is seen */
  tick(task) {
    // nobody is told when a new one is saved, for nothing in it is another. But then it has got its version
    const seen = { ...task, rev: task.rev ?? this.host.content.one('task', task.id)?.rev };
    const done = task.state === 'done';
    this.ticked = task.id;
    this.shown = null;
    this.mark();
    this.host.commit({ label: done ? `Open “${task.title}” again` : `Tick “${task.title}”`, edits: [onTopOf(seen, { state: done ? 'open' : 'done' })] });
  }
}

/** One has ticked what the other has opened. @param {any} desk @param {import('../../desk/clash.js').Met} met */
function met(desk, { type, id, field, mine, theirs, who, isUndo, again }) {
  if (type !== 'task' || field !== 'state' || mine === theirs) return;
  const { title } = desk.content.one('task', id);
  const did = theirs === 'done' ? 'ticked' : 'opened';
  if (mine === null) return { says: `${who} ${did} “${title}” after you wrote it. Undo would take it away for everybody.`, choices: [{ text: 'Keep it' }, { text: 'Take it away', run: again }] };
  return {
    says: `${who} ${did} “${title}” ${isUndo ? `after you. Undo would ${mine === 'done' ? 'tick it' : 'open it'} again.` : 'while you did the opposite.'}`,
    choices: [{ text: 'Leave it so' }, { text: mine === 'done' ? 'Tick it' : 'Open it', run: again }],
  };
}

/**
 * One has taken the task away while the other ticked it. Nothing stands there to put a tick on, so what comes back is the whole task, as it was.
 * @param {any} desk @param {import('../../desk/clash.js').Met} met
 */
function gone(desk, { type, id, field, mine, rev, who, isUndo }) {
  if (type !== 'task' || field !== 'state' || mine === null) return;
  const ofIt = (edits) => edits.find((edit) => edit.type === type && edit.id === id)?.set ?? {};
  const was = ofIt(desk.content.all('change').find(({ edits }) => ofIt(edits).title === null)?.back ?? []);
  if (!was.title) return;
  const ticks = (mine === 'done') !== isUndo;
  const back = () => desk.commit({ label: `Put “${inShort(was.title)}” back`, edits: [onTopOf({ type, id, rev }, { ...was, state: mine })] });
  return {
    says: `${who} took “${was.title}” away ${isUndo ? 'after' : 'while'} you ${ticks ? 'ticked it' : 'opened it again'}.`,
    choices: [{ text: 'Leave it so' }, { text: 'Put it back', run: back }],
  };
}

/** A new task that was refused, or one that couldn’t be put back, is nowhere but in what was refused: its words. @param {any} desk @param {import('../../store/contract.js').Change & { undoes?: string }} change */
const missed = (desk, { undoes, edits: [edit] }) => !undoes && edit?.type === 'task' && !desk.content.one('task', edit.id) && edit.set?.title;

/** Each task is found by its words, and by whose it is. @param {any} desk @param {any} task @returns {import('../../desk/lines.js').Line} */
function line(desk, { id, order, title, who, state }) {
  const isDone = state === 'done';
  const by = isDone && tickedBy(desk, id);
  const name = by ? capital(by) : desk.nameOf(who);
  const answer = () => [top('Task', dim(isDone ? 'Done' : 'Open')), tale(title), facts([[by ? 'Ticked by' : 'For', name]]), go(desk, 'enter', 'Show in Tasks', { soft: true })];
  return { group: 'Tasks', order: order ?? 0, title, about: `${isDone ? 'Done' : 'Open'} · ${name}`, icon: isDone ? 'task' : 'circle', answer, enter: () => desk.open(FILE, { task: id }) };
}

/** @param {any} desk @returns {import('../../desk/lines.js').Line[]} */
function lines(desk) {
  const file = desk.content.one('file', FILE);
  if (!file) return [];
  const tasks = desk.content.all('task');
  const answer = () => [
    top('Tasks'),
    big(tasks.filter((task) => task.state !== 'done').length, 'open'),
    go(desk, 'enter', 'Open Tasks', { soft: true }),
  ];
  const write = () => [top('New Task'), tale('Puts the keys on the last line under Open. Enter adds what you write there, with your name on it.'), go(desk, 'enter', 'New Task', { soft: true })];
  return [
    { group: 'Files', order: file.order, title: file.title, about: `${tasks.length} tasks`, icon: 'task', first: true, answer, enter: () => desk.open(file.id) },
    { group: 'Actions', order: 5, title: 'New Task', about: 'Write one in Tasks', icon: 'plus', words: 'add', answer: write, enter: () => desk.open(FILE, { write: true }) },
    ...tasks.map((task) => line(desk, task)),
  ];
}

export const tasks = {
  id: 'tasks',
  name: 'Tasks',
  icon: 'tasks',
  mark: 'task',
  opens: [FILE],
  size: (low) => [400, tall(low)],
  least: { w: 320, h: 240 },
  lines,
  met,
  gone,
  missed,
  mount(host) {
    const list = new Tasks(host);
    return {
      stands: () => list.stands(),
      show: ({ task, write }) => (write ? list.line.write() : list.show(task)),
      save: (how) => list.line.save(how),
      reopen: () => list.draw(),
      viewed: () => list.follow(),
      unmount: () => {
        list.line.stop();
        host.stop();
      },
    };
  },
};
