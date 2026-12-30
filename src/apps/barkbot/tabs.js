import { all, carrying, focus } from '../../desk/dom.js';
import { isWriting } from '../../desk/editing.js';
import { draw, fill, html, icon } from '../../html.js';
import { keys } from '../../keyboard.js';
import { divide } from './divide.js';
import { Shelf } from './shelf.js';

/**
 * The files beside the conversation. What stands in a tab is the app itself: it only has another host (`host.within`). A file that
 * has a window of its own is let go of here, and comes back when that window is closed, so nobody changes one thing in two places.
 *
 * Only the one in front is on the page. The others are kept as they were, and one that stands beside no conversation any more
 * follows nothing.
 *
 * @typedef {import('./shelf.js').Tab} Tab
 * @typedef {{ file: string, element: HTMLElement, work: any, words: string, row?: string, isOwn: boolean, stop?: () => void }} Spot where a file stands
 */

const ROOM = { under: 960, to: 1120 }; // px. In a narrower window only one of the two has room (apps.css), and then it wants this much

export class Tabs {
  /** @param {any} host @param {HTMLElement} root @param {() => void} leave gives the keys to the conversation */
  constructor(host, root, leave) {
    Object.assign(this, { host, root, leave });
    const { like } = host;
    /** @type {Shelf} */
    this.shelf = like ? likeThen(like) : host.lasting('barkbot tabs', () => new Shelf());
    /** @type {Map<string, Spot>} */
    this.spots = new Map();
    /** @type {Tab | null} the one that is on the page */
    this.seen = null;
    /** Whether the last press was in the file, and the keys belong there. */
    this.isIn = false;
    const part = (name) => /** @type {HTMLElement} */ (root.querySelector(name));
    [this.pane, this.strip, this.panel, this.words, this.switch] = ['.pane', '.tabs', '.spot', '.strip .sub', '.follow'].map(part);
    for (const type of ['file', 'page']) host.watch({ type }, () => this.id && this.drawStrip());
    this.lay(this.shelf.width);
    if (like) return;
    this.shelf.view = this;
    this.pane.addEventListener('click', (event) => this.click(event));
    this.strip.addEventListener('dblclick', (event) => this.keep(this.tabAt(event.target)));
    this.strip.addEventListener('keydown', (event) => this.key(event));
    this.panel.addEventListener('input', () => this.keep(this.seen));
    root.addEventListener('pointerdown', ({ target }) => (this.isIn = this.panel.contains(target)));
    divide({ split: part('.split'), talk: part('.talk'), pane: this.pane, set: (width) => this.lay(width) });
  }

  static html() {
    return html`<div class="split" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width of the file"></div>
      <section class="pane" aria-label="Files beside the conversation"><div class="strip"><button class="bt back" data-act="back" aria-label="Conversation">${icon('chevron-right')}<span>Conversation</span></button><div class="seg tabs" role="tablist" aria-label="Files"></div><button class="add" data-act="add" aria-haspopup="menu" aria-expanded="false" aria-label="Open a file">${icon('plus', 14)}</button><span class="sub"></span></div>
        <div class="spot" role="tabpanel" id="beside"></div></section>`;
  }

  get side() {
    return this.shelf.side(this.id);
  }

  get front() {
    return this.shelf.front(this.id);
  }

  /** What the app in front gave back. */
  get work() {
    return this.seen && this.spots.get(this.seen.file).work;
  }

  /** Also those that are not in front, or they would say what is no longer so when they come. */
  viewed() {
    for (const { work } of this.spots.values()) work?.viewed?.();
  }

  get hasKeys() {
    return this.pane.contains(this.host.document.activeElement);
  }

  /** @param {number | null} width */
  lay(width) {
    this.shelf.width = width;
    this.root.style.setProperty('--file', width ? `${width}px` : '56%');
    const share = width && (100 * width) / (width + this.root.querySelector('.talk').offsetWidth);
    this.root.querySelector('.split').setAttribute('aria-valuenow', String(Math.round(share || 56)));
  }

  // ---------- drawing ----------

  /** Another conversation has its own. @param {string} id */
  turnTo(id) {
    this.id = id;
    this.isIn = false;
    this.draw();
  }

  draw() {
    const { front, root, side } = this;
    root.classList.toggle('with', Boolean(front));
    root.classList.toggle('reading', Boolean(front) && side.isReading);
    this.switch.setAttribute('aria-checked', String(side.follows));
    if (this.seen !== (front ?? null)) {
      this.putAway();
      if (front) this.bring(front);
    }
    this.drawStrip();
  }

  drawStrip() {
    const { front, host, strip } = this;
    const tabs = this.shelf.tabs(this.id).map((tab) => {
      const { kind, title = host.like ? 'Not made yet' : 'Gone' } = host.content.one('file', tab.file) ?? {};
      const isOn = tab === front;
      return html`<div class="tab${isOn && ' on'}${tab.isPreview && ' preview'}${tab.isPinned && ' pinned'}" role="presentation" data-tab="${tab.file}"><button role="tab" aria-selected="${String(isOn)}" aria-controls="beside" tabindex="${isOn ? 0 : -1}" title="${title}">${icon(host.appFor(kind)?.mark ?? 'document', 14)}<span>${title}</span></button><button class="nail" data-act="pin" tabindex="-1" aria-pressed="${String(tab.isPinned)}" aria-label="${tab.isPinned ? 'Unpin' : 'Pin'} ${title}">${icon('pin', 12)}</button><button data-act="shut" tabindex="-1" aria-label="Close ${title}">${icon('cross', 12)}</button></div>`;
    });
    const inside = html`${tabs}`;
    if (front) this.words.textContent = this.spots.get(front.file)?.words ?? '';
    if (inside.text === this.drawn) return;
    this.drawn = inside.text;
    const had = strip.contains(host.document.activeElement) && this.tabAt(host.document.activeElement);
    fill(strip, inside);
    if (had) focus(this.button(had));
    if (front) this.button(front).parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** @param {Tab} tab */
  button(tab) {
    return /** @type {HTMLElement | undefined} */ (carrying(this.strip, 'tab', tab.file)?.firstElementChild);
  }

  /** @param {Element} element */
  tabAt(element) {
    const file = element.closest('[data-tab]')?.getAttribute('data-tab');
    return this.shelf.tabs(this.id).find((tab) => tab.file === file) ?? null;
  }

  // ---------- the file ----------

  /** What is half written is saved, and where you were is remembered. */
  putAway() {
    const { seen } = this;
    if (!seen) return;
    this.work?.save?.();
    seen.scrolled = all(this.panel, '[data-scrolls]').map((box) => box.scrollTop);
    this.seen = null;
    this.panel.replaceChildren();
  }

  /** @param {Tab} tab */
  bring(tab) {
    const { file } = tab;
    const spot = this.spots.get(file) ?? { file, element: draw(this.host.document, html`<div class="place"></div>`), work: null, words: '', isOwn: false };
    const isNew = !spot.work;
    this.spots.set(file, spot);
    this.panel.replaceChildren(spot.element);
    this.seen = tab;
    if (!spot.stop) spot.stop = this.host.ownWindow(file, (isOwn) => this.isOwn(spot, isOwn));
    else if (isNew) this.fill(spot);
    else spot.work.reopen?.();
    const at = tab.at ?? (tab.row && tab.row !== spot.row && { row: tab.row });
    if (at) this.quietly(() => spot.work?.show?.(at));
    if (tab.at) return void (tab.at = undefined);
    all(this.panel, '[data-scrolls]').forEach((box, i) => tab.scrolled?.[i] && (box.scrollTop = tab.scrolled[i]));
  }

  /** @param {Spot} spot @param {boolean} isOwn */
  isOwn(spot, isOwn) {
    spot.isOwn = isOwn;
    this.unmount(spot);
    if (this.seen?.file === spot.file) this.fill(spot);
  }

  /** @param {Spot} spot */
  unmount(spot) {
    const { work } = spot;
    spot.work = null; // first, or what it saves now would keep the tab
    work?.save?.();
    work?.unmount?.();
    spot.words = '';
  }

  /** The app itself, or where to find it. @param {Spot} spot */
  fill(spot) {
    const { element, file } = spot;
    const { host } = this;
    if (spot.isOwn) {
      fill(element, html`<div class="own"><span>${host.content.one('file', file)?.title ?? 'It'} is open in its own window</span><button class="bt" data-act="window">Show Window</button></div>`);
    } else if (!host.like && !host.content.one('file', file)) fill(element, html`<div class="empty">That file is gone</div>`);
    else {
      fill(element, html`<div class="tools"><span class="slot"></span></div><div class="app"></div>`);
      spot.work = host.within({
        element: element.lastElementChild,
        file,
        like: host.like?.beside.work,
        bar: (control) => element.querySelector('.slot').replaceWith(control),
        saved: (words) => this.saved(spot, words),
        at: (row) => {
          spot.row = row;
          if (this.seen?.file === file) this.seen.row = row;
        },
        changed: () => spot.work && this.keep(this.seen),
      }) ?? null;
    }
    this.words.textContent = spot.words;
  }

  /** @param {Spot} spot @param {string} words */
  saved(spot, words) {
    spot.words = words;
    if (this.seen?.file !== spot.file) return;
    this.words.textContent = words;
    if (words && isWriting(this.host.document.activeElement) && this.panel.contains(this.host.document.activeElement)) this.keep(this.seen);
  }

  /** Files that stand beside no conversation any more. */
  sweep() {
    for (const [file, spot] of this.spots) if (!this.shelf.has(file)) this.drop(spot);
  }

  /** @param {Spot} spot */
  drop(spot) {
    spot.stop?.();
    this.unmount(spot);
    this.spots.delete(spot.file);
  }

  // ---------- what can be done ----------

  /** Whatever happens in there, the keys stay where they are. @param {() => void} run */
  quietly(run) {
    const { activeElement } = this.host.document;
    this.panel.inert = true;
    run();
    this.panel.inert = false;
    if (activeElement.isConnected) focus(activeElement); // it may have been in there
  }

  /**
   * A file at a place in it. If it has a window of its own, that comes to the front.
   * @param {string} file @param {any} [at] @param {{ isPreview?: boolean, isQuiet?: boolean }} [how]
   */
  open(file, at, { isPreview = true, isQuiet = false } = {}) {
    if (this.hasWindow(file) || !this.host.content.one('file', file)) return this.host.open(file, at);
    this.side.isReading = true;
    this.put(file, isPreview);
    const show = () => at && this.work?.show?.(at);
    if (isQuiet) this.quietly(show);
    else show();
    this.isIn = !isQuiet;
  }

  /** @param {string} file @param {boolean} isPreview */
  put(file, isPreview) {
    if (!this.front) this.host.widen(ROOM);
    this.shelf.open(this.id, file, isPreview);
    this.draw();
    this.sweep();
  }

  /** @param {string} file */
  hasWindow(file) {
    let isOwn = false;
    this.host.ownWindow(file, (is) => (isOwn = is))();
    return isOwn;
  }

  /** @param {Tab} tab */
  choose(tab) {
    this.side.front = tab.file;
    this.draw();
  }

  /** It is no longer one that the next thing cited takes the place of. @param {Tab | null} tab */
  keep(tab) {
    if (!tab?.isPreview) return;
    tab.isPreview = false;
    this.drawStrip();
  }

  /** @param {Tab} tab */
  pin(tab) {
    this.shelf.pin(this.id, tab);
    this.draw();
  }

  /** Whoever closes what the chat has shown doesn’t want to be shown more. @param {Tab} tab */
  close(tab) {
    const { hasKeys } = this;
    if (tab.isPreview) this.side.follows = false;
    if (this.shelf.tabs(this.id).length === 1) this.host.narrow();
    this.shelf.close(this.id, tab);
    this.draw();
    this.sweep();
    if (!hasKeys) return;
    if (this.front) focus(this.button(this.front));
    else this.leave();
  }

  /** What `+` offers: the same as Files. */
  files() {
    const { appFor, content, files } = this.host;
    const isThere = ({ id, kind }) => !appFor(kind).own && (!appFor(kind).holds || content.one(appFor(kind).holds, id));
    return files().filter(isThere).map(({ id, title, kind }) => ({ text: title, icon: appFor(kind).mark, run: () => (this.open(id, undefined, { isPreview: false }), this.focus()) }));
  }

  /** The keys go to the file, as when a window of its own comes to the front. */
  focus() {
    this.isIn = true;
    const { work } = this;
    if (work?.write) work.write();
    else if (work?.focus) work.focus();
    else if (this.front) focus(this.button(this.front));
  }

  click(event) {
    const button = event.target.closest('button');
    if (!button || !(this.strip.parentElement.contains(button) || button.dataset.act === 'window') || !this.host.press.counts(event, button)) return;
    const { act } = button.dataset;
    const tab = this.tabAt(button);
    if (act === 'back') this.toTalk();
    else if (act === 'add') this.host.menu(button, this.files());
    else if (act === 'window') this.host.open(this.front.file);
    else if (act === 'pin') this.pin(tab);
    else if (act === 'shut') this.close(tab);
    else if (tab) this.choose(tab);
  }

  /** Where there is room for only one of the two. */
  toTalk() {
    this.uncover();
    this.isIn = false;
    this.leave();
  }

  /** The conversation is seen. Whoever has the keys keeps them. */
  uncover() {
    this.side.isReading = false;
    this.draw();
  }

  toFile() {
    this.side.isReading = true;
    this.draw();
    if (!this.host.press.byFinger) this.focus();
  }

  key(event) {
    const tab = this.tabAt(event.target);
    if (!tab || !keys(event).plain) return;
    const tabs = this.shelf.tabs(this.id);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (step) focus(this.button(tabs.at((tabs.indexOf(tab) + step) % tabs.length)));
    else if (event.key === 'Backspace') this.close(tab);
    else return;
    event.preventDefault();
  }

  // ---------- Follow chat ----------

  turnFollowing() {
    this.side.follows = !this.side.follows;
    this.draw();
  }

  /**
   * An answer is whole, and the first thing it cites is shown, in the conversation it was given in. It takes no keys and touches
   * nothing you are writing in, and where only one of the two has room it is the conversation you go on seeing.
   * @param {string} id @param {{ file: string, at: any }} place
   */
  show(id, { file, at }) {
    const { view } = this.shelf;
    if (this.isClosed && view !== this) return view.show(id, { file, at }); // the window has been opened again since
    if (!this.shelf.side(id).follows || this.hasWindow(file) || this.shelf.tabs(id).some((tab) => tab.file === file && !tab.isPreview)) return;
    if (id !== this.id || this.isClosed) return void (this.shelf.open(id, file, true).at = at);
    if (isWriting(this.host.document.activeElement) && this.panel.contains(this.host.document.activeElement)) return;
    this.put(file, true);
    this.quietly(() => this.work?.show?.(at));
  }

  // ---------- the window ----------

  /** The window is closed. What stands beside each conversation is there when it is opened again. */
  stop() {
    this.putAway();
    this.isClosed = true;
    for (const spot of [...this.spots.values()]) this.drop(spot);
  }

  stands() {
    const { front, side } = this;
    return { tabs: this.shelf.tabs(this.id).map((tab) => ({ ...tab })), side: { ...side }, front: front?.file ?? null, width: this.shelf.width, work: this.work?.stands?.() };
  }
}

/** The shelf as it stood, with only the conversation you were in. @param {any} like */
function likeThen({ id, beside: { tabs, side, front, width } }) {
  const shelf = new Shelf();
  shelf.pins = tabs.filter(({ isPinned }) => isPinned);
  shelf.sides.set(id, { ...side, front, tabs: tabs.filter(({ isPinned }) => !isPinned) });
  shelf.width = width;
  return shelf;
}
