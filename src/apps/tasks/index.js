import { all, become, carrying, looksLike, point } from '../../desk/dom.js';
import { big, go, top } from '../../desk/answer.js';
import { draw, fill, html, icon } from '../../html.js';
import { capital } from '../../launch/words.js';
import { onTopOf } from '../../store/edits.js';
import { tickedBy } from '../shared/ticked.js';

/**
 * Tasks: what is open, and what is done.
 *
 * A task you tick yourself travels to its new place. One that is done by something you did elsewhere is ticked where it
 * stands, and the list is sorted when it is opened again: nothing moves that you didn't move.
 */

/** The height the seven tasks need. */
const tall = (low) => (low ? 356 : 386);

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
    fill(host.element, html`<div class="list" data-scrolls></div>`);
    host.watch({ type: 'task' }, (seen) => this.see(seen));
    host.element.addEventListener('click', (event) => this.click(event));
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
    fill(box, html`<div class="todo">${this.listHtml()}</div>`);
    this.list = /** @type {HTMLElement} */ (box.firstElementChild);
  }

  /** @param {boolean} [isWhole] with the name of a group that has nothing in it */
  listHtml(isWhole = false) {
    const group = (name, state) => {
      const tasks = this.tasks.filter((task) => this.groupOf(task) === state);
      const count = this.tasks.filter((task) => groupOf(task) === state).length;
      const head = html`<div class="gl" data-task="${state}"><span>${name}</span><span class="n">${count}</span></div>`;
      return (isWhole || tasks.length > 0) && [head, ...tasks.map((task) => this.taskHtml(task))];
    };
    return html`${group('Open', 'open')}${group('Done', 'done')}`;
  }

  /** Each task that has a line: whether it is done, and the group it stands in. */
  stands() {
    let group;
    const line = ({ dataset: { task }, classList }) => (classList.contains('gl') && (group = task), [task, group]);
    const groups = new Map(all(this.list, '[data-task]').map(line));
    return new Map(this.tasks.filter(({ id }) => groups.has(id)).map((task) => [task.id, { is: groupOf(task), stands: groups.get(task.id) }]));
  }

  /** In the past a task that was as it is now stands where it stands now, also when it was ticked from elsewhere. */
  groupOf(task) {
    const now = this.host.like?.get(task.id);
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
    return all(this.list, '[data-task]')
      .map((line) => ({ line, now: now(line) }))
      .filter(({ line, now }) => now && !looksLike(line, now));
  }

  /** Every line says what is true, where it stands. */
  follow() {
    for (const line of all(this.list, '.tk1')) if (!this.tasks.some(({ id }) => id === line.dataset.task)) line.remove(); // deleted, and there is nothing left to tick
    const lines = this.outdated();
    for (const { line, now } of lines) become(line, now);
    this.host.moves.turned(lines.map(({ line }) => line));
  }

  /** @param {string} id */
  move(id) {
    const list = { box: this.list, rows: '[data-task]', key: (line) => line.dataset.task };
    this.host.moves.rows.shift(list, () => fill(this.list, this.listHtml()), { name: 'task', lead: id });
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
    if (!button || !this.host.press.counts(event, button)) return;
    const task = this.tasks.find(({ id }) => id === button.dataset.task);
    const done = task.state === 'done';
    this.ticked = task.id;
    this.shown = null;
    this.mark();
    this.host.commit({ label: done ? `Open “${task.title}” again` : `Tick “${task.title}”`, edits: [onTopOf(task, { state: done ? 'open' : 'done' })] });
  }
}

/** One has ticked what the other has opened. @param {any} desk @param {import('../../desk/clash.js').Met} met */
function met(desk, { type, id, field, mine, theirs, who, isUndo, again }) {
  if (type !== 'task' || field !== 'state' || mine === theirs) return;
  return {
    says: `${who} ${theirs === 'done' ? 'ticked' : 'opened'} “${desk.content.one('task', id).title}” ${isUndo ? `after you. Undo would ${mine === 'done' ? 'tick it' : 'open it'} again.` : 'while you did the opposite.'}`,
    choices: [{ text: 'Leave it so' }, { text: mine === 'done' ? 'Tick it' : 'Open it', run: again }],
  };
}

/** @param {any} desk @returns {import('../../desk/lines.js').Line[]} */
function lines(desk) {
  const file = desk.content.one('file', 'tasks');
  if (!file) return [];
  const tasks = desk.content.all('task');
  const answer = () => [
    top('Tasks'),
    big(tasks.filter((task) => task.state !== 'done').length, 'open'),
    go(desk, 'enter', 'Open Tasks', { soft: true }),
  ];
  return [{ group: 'Files', order: file.order, title: file.title, about: `${tasks.length} tasks`, icon: 'task', first: true, answer, enter: () => desk.open(file.id) }];
}

export const tasks = {
  id: 'tasks',
  name: 'Tasks',
  icon: 'tasks',
  mark: 'task',
  opens: ['tasks'],
  size: (low) => [400, tall(low)],
  least: { w: 320, h: 240 },
  lines,
  met,
  mount(host) {
    const list = new Tasks(host);
    return {
      stands: () => list.stands(),
      show: ({ task }) => list.show(task),
      reopen: () => list.draw(),
      viewed: () => list.follow(),
      unmount: () => host.stop(),
    };
  },
};
