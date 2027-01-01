import { go, tale, top } from '../../desk/answer.js';
import { all, focus, onBar } from '../../desk/dom.js';
import { draw, fill, html, icon } from '../../html.js';
import { keys } from '../../keyboard.js';

/**
 * Files: everything that can be opened, by the name it has now. What has only a name, and nothing behind it, isn’t shown,
 * and neither is an app’s own window.
 *
 * A tap opens. With a mouse one press chooses and two open, and so do the arrows and Enter. The second button chooses too, and
 * brings up what can be done with the file. What somebody else makes or names is seen as they do it.
 */

class Files {
  /** @param {any} host */
  constructor(host) {
    this.host = host;
    /** @type {string | null} */
    this.chosen = host.like ?? null; // the past has the file you have chosen now
    this.typed = '';
    this.drawn = '';
    fill(host.element, html`<div class="rows" tabindex="0" role="listbox" aria-label="Files" data-scrolls></div>`);
    this.list = /** @type {HTMLElement} */ (host.element.firstElementChild);
    const types = ['file', ...host.apps.flatMap(({ holds }) => holds ?? [])];
    for (const type of types) host.watch({ type }, ({ moment }) => (moment === 'start' || moment === 'land') && this.show());
    const makers = host.apps.filter(({ makes }) => makes);
    const bar = draw(host.document, html`<div>${makers.map(({ id, makes }) => html`<button class="bt" data-makes="${id}">New ${makes.name}</button>`)}</div>`);
    bar.addEventListener('click', (event) => this.make(event));
    host.bar(bar);
    this.list.addEventListener('pointerdown', (event) => {
      if (!event.button && !event.ctrlKey && event.pointerType !== 'touch' && !onBar(event)) this.choose(this.at(event));
    });
    // A finger may be scrolling. Only a tap ends in a click.
    this.list.addEventListener('click', (event) => {
      if (!host.press.byFinger || !event.detail) return;
      this.choose(this.at(event));
      this.open(this.chosen);
    });
    this.list.addEventListener('dblclick', (event) => !host.press.byFinger && this.open(this.at(event)));
    this.list.addEventListener('keydown', (event) => this.key(event));
    host.offer(this.list, (target, isBehind) => this.offer(target, isBehind));
  }

  files() {
    const { appFor, content, files } = this.host;
    const all = files().map((one) => ({ ...one, app: appFor(one.kind) }));
    return all.filter(({ id, app }) => !app.own && (!app.holds || content.one(app.holds, id)));
  }

  /** What is there now. What is new comes in, and nothing else moves. */
  show() {
    const files = this.files();
    const inside = files.length ? html`${files.map((file) => this.row(file))}` : html`<div class="empty">There is nothing to open yet</div>`;
    if (inside.text === this.drawn) return;
    const change = () => fill(this.list, inside);
    if (this.drawn) this.host.moves.rows.shift({ box: this.list, rows: '.tr', key: (row) => row.dataset.opens }, change);
    else change();
    this.drawn = inside.text;
  }

  row({ id, title, app }) {
    const isChosen = id === this.chosen;
    return html`<div class="tr fl${isChosen && ' on'}" id="file-${id}" role="option" aria-selected="${String(isChosen)}" data-opens="${id}">${icon(app.mark)}<span class="tx">${title}</span><span class="dim">${app.name}</span></div>`;
  }

  /** @param {any} event @returns {string | null} the file under the pointer */
  at(event) {
    return event.target.closest('[data-opens]')?.dataset.opens ?? null;
  }

  /** What can be done with the file under the pointer. It is chosen first. @param {Element} target @param {boolean} isBehind @returns {import('../../desk/menus.js').Thing | null} */
  offer(target, isBehind) {
    const file = this.files().find(({ id }) => id === this.at({ target }));
    if (!file) return null;
    const { id, title, app } = file;
    this.choose(id, false, isBehind);
    const share = { text: 'Share…', run: () => this.host.share(id) };
    return { title, of: [{ type: 'file', id }, ...(app.holds ? [{ type: app.holds, id }] : [])], lines: [{ text: 'Open', run: () => this.open(id) }, ...(app.shares ? [share] : [])] };
  }

  /** @param {string | null} id @param {boolean} [stepped] with the arrows, and then the ring shows where @param {boolean} [isBehind] and then the keys stay where they are */
  choose(id, stepped = false, isBehind = false) {
    this.typed = '';
    this.chosen = id;
    this.list.classList.toggle('quiet', !stepped);
    this.list.setAttribute('aria-activedescendant', id ? `file-${id}` : '');
    for (const row of all(this.list, '.tr')) {
      const isChosen = row.dataset.opens === id;
      row.classList.toggle('on', isChosen);
      row.setAttribute('aria-selected', String(isChosen));
      if (isChosen) row.scrollIntoView({ block: 'nearest' });
    }
    if (!isBehind) focus(this.list);
  }

  key(event) {
    const { plain, command } = keys(event);
    if (!plain && !command) return;
    const ids = all(this.list, '.tr').map((row) => row.dataset.opens);
    const at = ids.indexOf(this.chosen);
    const to = { ArrowDown: Math.min(at + 1, ids.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: ids.length - 1 }[event.key];
    if (event.key === 'Enter') this.open(this.chosen);
    else if (command && event.key === 'ArrowDown') this.open(this.chosen);
    else if (ids[to] && plain) this.choose(ids[to], true);
    else if (this.chosen && ['Backspace', 'Delete'].includes(event.key)) this.host.note('Files can’t be deleted yet');
    else if (plain && event.key.length === 1) this.find(event.key.toLowerCase());
    else return;
    event.preventDefault();
  }

  /** As in a menu, add to the name while it matches, then start another one. */
  find(letter) {
    const files = this.files();
    const begins = (letters) => files.find(({ title }) => title.toLowerCase().startsWith(letters));
    const longer = this.typed + letter;
    const match = begins(longer);
    const file = match ?? begins(letter);
    if (file) this.choose(file.id, true);
    this.typed = match ? longer : letter;
  }

  /** @param {string | null} id */
  open(id) {
    if (id) this.host.open(id);
  }

  make(event) {
    const button = event.target.closest('button');
    if (button && this.host.press.counts(event, button)) this.host.apps.find(({ id }) => id === button.dataset.makes).makes.run(this.host);
  }
}

/** @param {any} desk @returns {import('../../desk/lines.js').Line[]} */
function lines(desk) {
  const answer = () => [top('Files'), tale('Everything that can be opened, by the name it has now.'), go(desk, 'enter', 'Open Files', { soft: true })];
  return [{ group: 'Files', order: -1, title: 'Files', about: 'Everything that can be opened', icon: 'folder', answer, enter: () => desk.open('files') }];
}

export const files = {
  id: 'files',
  name: 'Files',
  icon: 'files',
  mark: 'folder',
  opens: ['files'],
  own: { id: 'files', kind: 'files', title: 'Files', people: [] },
  size: () => [560, 356],
  least: { w: 320, h: 240 },
  lines,
  mount(host) {
    const files = new Files(host);
    return { stands: () => files.chosen, focus: () => focus(files.list), unmount: () => host.stop() };
  },
};
