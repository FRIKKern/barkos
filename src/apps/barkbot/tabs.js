import { all, carrying, focus } from '../../desk/dom.js';
import { isWriting } from '../../desk/editing.js';
import { draw, fill, html } from '../../html.js';
import { divide } from './divide.js';
import { Shelf, likeThen } from './shelf.js';
import { tabAt, tabHtml, takeHands } from './strip.js';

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
  /** @param {any} host @param {HTMLElement} root @param {() => void} leave gives the keys to the conversation @param {() => void} marks what led here */
  constructor(host, root, leave, marks) {
    Object.assign(this, { host, root, leave, marks });
    const { like } = host;
    /** @type {Shelf} */
    this.shelf = like ? likeThen(like) : host.lasting('barkbot tabs', () => new Shelf());
    /** @type {Map<string, Spot>} */
    this.spots = new Map();
    /** @type {Tab | null} the one that is on the page */
    this.seen = null;
    /** Whether the last press was in the file, or the keys were there last, and they belong there. */
    this.isIn = false;
    /** Whether the file in front has still to be rolled to where you were in it. */
    this.waits = false;
    const part = (name) => /** @type {HTMLElement} */ (root.querySelector(name));
    [this.pane, this.strip, this.panel, this.words, this.switch, this.talk, this.list] = ['.pane', '.tabs', '.spot', '.strip .sub', '.follow', '.talk', '.talks'].map(part);
    for (const type of ['file', 'page']) host.watch({ type }, () => this.id && this.drawStrip());
    this.lay(this.shelf.width);
    if (like) return;
    this.shelf.view = this;
    takeHands(this);
    this.panel.addEventListener('input', () => this.keep(this.seen));
    this.panel.addEventListener('scroll', () => this.remember(), true);
    for (const type of ['pointerdown', 'focusin']) root.addEventListener(type, ({ target }) => (this.isIn = this.panel.contains(target)));
    divide({ split: part('.split'), talk: this.talk, pane: this.pane, set: (width) => this.lay(width) });
    const { ResizeObserver } = host.writing.window;
    this.watcher = ResizeObserver && new ResizeObserver(() => this.arrive()); // the window has been made wider, or is out of the Dock again
    this.watcher?.observe(this.pane);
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

  get isSeen() {
    return this.pane.offsetWidth > 0;
  }

  /** Whether the file is all there is to see. */
  get isAlone() {
    return this.isSeen && !this.talk.offsetWidth && !this.list.offsetWidth;
  }

  /** Whether you are in the file. Where only one of the two is seen, you are in that one. */
  get isInside() {
    return this.isAlone || (this.isIn && this.isSeen);
  }

  /** @param {number | null} width */
  lay(width) {
    this.shelf.width = width;
    this.root.style.setProperty('--file', width ? `${width}px` : '56%');
    const share = width && (100 * width) / (width + this.talk.offsetWidth);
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
      return tabHtml(tab, { isOn: tab === front, title, mark: host.appFor(kind)?.mark });
    });
    const inside = html`${tabs}`;
    if (front) this.words.textContent = this.spots.get(front.file)?.words ?? '';
    if (inside.text === this.drawn) return;
    this.drawn = inside.text;
    const had = strip.contains(host.document.activeElement) && tabAt(this, host.document.activeElement);
    fill(strip, inside);
    if (had) focus(this.button(had));
    if (front) this.button(front).parentElement.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** @param {Tab} tab */
  button(tab) {
    return /** @type {HTMLElement | undefined} */ (carrying(this.strip, 'tab', tab.file)?.firstElementChild);
  }

  // ---------- the file ----------

  /** What is half written is saved, and where you were is remembered. */
  putAway() {
    const { seen } = this;
    if (!seen) return;
    this.quietly(() => this.work?.save?.());
    this.remember();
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
    this.waits = true;
    this.arrive();
  }

  /** Where you were in the file, or what is to be shown there. A browser rolls nothing that isn’t seen, so until then it waits. */
  arrive() {
    const { seen, waits } = this;
    if (!seen || !waits || !(this.isSeen || this.host.like)) return;
    this.waits = false;
    if (seen.at) return this.quietly(() => this.reveal(seen.at));
    const { row, work } = this.spots.get(seen.file);
    if (seen.row && seen.row !== row) this.quietly(() => work?.show?.({ row: seen.row }));
    all(this.panel, '[data-scrolls]').forEach((box, i) => seen.scrolled?.[i] && (box.scrollTop = seen.scrolled[i]));
  }

  /** Where that is, is where you are now: nothing that has waited comes after it. @param {any} at */
  reveal(at) {
    [this.waits, this.seen.at] = [false, undefined];
    this.work?.show?.(at);
    this.remember();
  }

  /** What isn’t seen stands at the top, whatever the browser is asked. */
  remember() {
    if (this.seen && this.isSeen && !this.waits) this.seen.scrolled = all(this.panel, '[data-scrolls]').map((box) => box.scrollTop);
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
    const was = this.panel.inert;
    this.panel.inert = true;
    run();
    this.panel.inert = was;
    if (activeElement.isConnected) focus(activeElement); // it may have been in there
  }

  /**
   * A file at a place in it. If it has a window of its own, that comes to the front, and has the keys.
   * @param {string} file @param {any} [at] @param {{ isPreview?: boolean, isQuiet?: boolean }} [how] @returns {boolean} whether it stands here
   */
  open(file, at, { isPreview = true, isQuiet = false } = {}) {
    if (this.hasWindow(file) || !this.host.content.one('file', file)) {
      this.host.open(file, at);
      return false;
    }
    this.side.isReading = true;
    const show = () => {
      this.put(file, isPreview);
      if (at) this.reveal(at);
    };
    if (isQuiet) this.quietly(show);
    else show();
    this.isIn = !isQuiet;
    return true;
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

  /** The keys go to the file, as when a window of its own comes to the front. What you see of it stays where it is. */
  focus() {
    const { work } = this;
    this.arrive();
    const boxes = all(this.panel, '[data-scrolls]').map((box) => ({ box, top: box.scrollTop }));
    if (work?.focus) work.focus();
    else if (this.front) focus(this.button(this.front));
    work?.write?.();
    for (const { box, top } of boxes) box.scrollTop = top;
    this.isIn = true;
  }

  /** Where there is room for only one of the two. */
  toTalk() {
    this.uncover();
    this.leave();
  }

  /** The conversation is seen, and you are in it. */
  uncover() {
    this.side.isReading = false;
    this.isIn = false;
    this.draw();
  }

  toFile() {
    this.side.isReading = true;
    this.draw();
    if (!this.host.press.byFinger) this.focus();
  }

  // ---------- Follow chat ----------

  turnFollowing() {
    this.side.follows = !this.side.follows;
    this.draw();
  }

  /**
   * An answer is whole, and the first thing it cites is shown, in the conversation it was given in. It takes no keys. The file
   * you are in stays, and so does one with a number half written. Where only one has room, you go on seeing the conversation.
   * @param {string} id @param {{ file: string, at: any }} place @param {string} key what led there */
  show(id, { file, at }, key) {
    const { view } = this.shelf;
    if (this.isClosed && view !== this) return view.show(id, { file, at }, key); // the window has been opened again since
    if (!this.shelf.side(id).follows || this.hasWindow(file) || this.shelf.tabs(id).some((tab) => tab.file === file && !tab.isPreview)) return;
    const isHere = id === this.id && !this.isClosed;
    if (isHere && (this.isInside || this.panel.contains(this.host.document.activeElement) || this.panel.querySelector('input'))) return;
    this.shelf.side(id).cited = key;
    if (!isHere) return void (this.shelf.open(id, file, true).at = at);
    this.marks();
    this.quietly(() => {
      this.put(file, true);
      [this.seen.at, this.waits] = [at, true];
      this.arrive();
    });
  }

  // ---------- the window ----------

  /** The window is closed. What stands beside each conversation is there when it is opened again. */
  stop() {
    this.watcher?.disconnect();
    this.putAway();
    this.isClosed = true;
    for (const spot of [...this.spots.values()]) this.drop(spot);
  }

  stands() {
    const { front, side } = this;
    return { tabs: this.shelf.tabs(this.id).map((tab) => ({ ...tab })), side: { ...side }, front: front?.file ?? null, width: this.shelf.width, work: this.work?.stands?.() };
  }
}
