import { draw, html, icon } from '../html.js';
import { keys, prefix } from '../keyboard.js';
import { linesOf } from './commands.js';
import { all, focus } from './dom.js';
import { isWriting } from './editing.js';
import { DOCK, MENUS, TRIAL } from './menubar.js';

const HERE = 'here'; // under a button in a window, or on a thing in it
const SLIP = 12; // px down or up before a hand means a line, nearly to the middle of the first one

/** The second button, or ctrl with the only one. @param {any} event */
const isSecond = (event) => event.button === 2 || (event.ctrlKey && !event.button);

/**
 * @typedef {object} Thing something in a window that has a menu of its own
 * @property {string} title
 * @property {{ type: string, id: string }[]} of what it is made of. If any of that goes, so does the menu
 * @property {import('./commands.js').Lines} lines
 */

/**
 * The menus. One opens under the finger, not after it, so a single stroke can open it, slide and choose.
 *
 * An icon in the Dock has one too, on the second button, with ctrl, when it is held, and on arrow up. So has a thing in a
 * window, on the second button and with ctrl, if its app offers one.
 *
 * The keys stay where the person was: a menu is only a look away from the words, and the caret must be there afterwards. So
 * while a menu is open it hears the keys before anybody else does.
 */
export class Menus {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    /** @type {string | null} */
    this.open = null;
    /** @type {HTMLElement | null} the icon, the button or the thing whose menu is open */
    this.icon = null;
    /** @type {{ off(): void } | undefined} an icon that is held, and not long enough yet */
    this.holding = undefined;
    /** @type {import('./commands.js').Lines} */
    this.lines = [];
    this.stroke = false;
    /** Who knows what can be done with the things in a part of a window. @type {WeakMap<Element, (target: Element, isBehind: boolean) => Thing | null>} */
    this.offers = new WeakMap();
    /** @type {PointerEvent | null} the press that opened the menu of a thing, until it is lifted */
    this.began = null;
    /** @type {(() => void)[]} stops looking after the thing whose menu is open */
    this.stops = [];
    /** Whether the last press was beside an open menu, and only closed it. */
    this.wasBeside = false;
    /** @type {HTMLElement | null} the line that is lit */
    this.lit = null;
    this.isPointed = false;
    this.typed = '';
    /** @type {any} where the keys were, if a menu has borrowed them */
    this.before = null;
    const { document, element } = desk;
    for (const name of ['pointerdown', 'mousedown', 'click']) document.addEventListener(name, (event) => this.isBeside(event) && (event.preventDefault(), event.stopPropagation()), true);
    element.addEventListener('pointerdown', (event) => this.touch(event));
    element.addEventListener('mousedown', (event) => this.began && event.preventDefault()); // or the browser would give the keys to the thing
    element.addEventListener('pointermove', (event) => this.slide(event));
    element.addEventListener('pointerup', (event) => this.lift(event));
    element.addEventListener('pointercancel', () => this.stroke && this.show(null));
    // the browser's own menu is of use where there are words, and nowhere else
    element.addEventListener('contextmenu', (event) => !isWriting(event.target) && event.preventDefault());
    document.addEventListener('keydown', (event) => this.key(event) && event.stopPropagation(), true);
  }

  /** A menu an app has under one of its own buttons. @param {HTMLElement} button @param {import('./commands.js').Lines} lines */
  under(button, lines) {
    this.show(HERE, button, lines);
  }

  /** What the second button brings up in a part of a window. @param {Element} element @param {(target: Element, isBehind: boolean) => Thing | null} find */
  offer(element, find) {
    this.offers.set(element, find);
  }

  /**
   * There at once.
   * @param {string | null} name @param {HTMLElement | null} [icon] in the Dock, or something else that has one @param {import('./commands.js').Lines} [lines]
   * @param {{ title: string, x: number, y: number }} [at] the thing it is about, and where the pointer is
   */
  show(name, icon = null, lines = undefined, at = undefined) {
    const { element, document } = this.desk;
    const old = this.element();
    this.open = name;
    if (!name) this.stroke = false;
    this.icon = icon;
    this.mark(null);
    this.typed = '';
    for (const stop of this.stops.splice(0)) stop();
    for (const button of all(element, '.mi, .di, [aria-haspopup]')) {
      const on = Boolean(name) && (icon ? button === icon : button.dataset.menu === name);
      button.classList.toggle('open', on);
      button.setAttribute('aria-expanded', String(on));
    }
    old?.classList.add('leaving');
    if (old && name) old.remove();
    else if (old) this.fadeOut(old);
    if (!name) return this.giveBack();
    this.lines = lines ?? linesOf(this.desk, name, icon?.dataset.app);
    const menu = draw(document, html`<div class="menu${name === DOCK && ' above'}" role="menu" aria-label="${at?.title ?? icon?.getAttribute('aria-label') ?? name}">${name === TRIAL && this.trialHtml()}${this.lines.map((line, i) => this.html(line, i))}</div>`);
    element.appendChild(menu);
    if (at) return this.stand(menu, at.x, at.y);
    if (name === HERE) return this.atButton(icon, menu);
    menu.style.left = `${icon ? this.overIcon(icon, menu) : this.underTitle(/** @type {HTMLElement} */ (element.querySelector(`[data-menu="${name}"]`)), menu)}px`;
  }

  /** From the left edge of its title, or as far in as it must be to be seen whole. @param {HTMLElement} title @param {HTMLElement} menu */
  underTitle(title, menu) {
    return Math.min(title.offsetLeft, Math.max(8, this.desk.element.offsetWidth - menu.offsetWidth - 8));
  }

  /** From its left edge. @param {HTMLElement} button @param {HTMLElement} menu */
  atButton(button, menu) {
    const { left, bottom } = button.getBoundingClientRect();
    this.stand(menu, left, bottom + 4);
  }

  /** With its corner here, or as far in and as far up as it must be to be seen whole. @param {HTMLElement} menu @param {number} left @param {number} top */
  stand(menu, left, top) {
    const { offsetWidth: w, offsetHeight: h } = this.desk.element;
    menu.style.left = `${Math.round(Math.max(8, Math.min(left, w - menu.offsetWidth - 8)))}px`;
    menu.style.top = `${Math.round(Math.max(8, Math.min(top, h - menu.offsetHeight - 8)))}px`;
  }

  /** In the middle above it, on a whole pixel. @param {HTMLElement} icon @param {HTMLElement} menu */
  overIcon(icon, menu) {
    const { dock, element } = this.desk;
    dock.wave(null);
    const { left, width } = icon.getBoundingClientRect();
    const from = left + (width - menu.offsetWidth) / 2;
    return Math.round(Math.max(8, Math.min(from, element.offsetWidth - menu.offsetWidth - 8)));
  }

  /** The one that is open. */
  element() {
    return /** @type {HTMLElement | null} */ (this.desk.element.querySelector('.menu:not(.leaving)'));
  }

  fadeOut(menu) {
    const { moves } = this.desk;
    moves.fade(menu, null, 0, moves.T.light.shut, () => menu.remove());
  }

  /** The whole sentence, to be read again at any time, and who you are here. */
  trialHtml() {
    const { trial, me } = this.desk.store;
    return html`<p class="says">${trial.says}</p><p class="says dim">${trial.more}</p><hr><p class="says dim">You are signed in as ${me.name}.</p>`;
  }

  html(line, i) {
    if (!line) return html`<hr>`;
    const key = line.key && html`<span class="k">${prefix(this.desk.document, line.shift, 14)}${line.key}</span>`;
    // the names stand on one line, after the icons if any of them has one
    const mark = this.lines.some((one) => one?.icon) && html`<span class="ic">${typeof line.icon === 'string' ? icon(line.icon) : line.icon}</span>`;
    return html`<button role="menuitem" tabindex="-1" data-press="none" data-line="${i}"${!line.run && ' disabled'}>${mark}${line.text}${key}</button>`;
  }

  // ---------- which line is lit ----------

  /** One light for pointer and keys. @param {HTMLElement | null} button */
  mark(button) {
    this.lit?.classList.remove('at');
    this.lit = button;
    if (!button) return;
    button.classList.add('at');
    const { document } = this.desk;
    if (isWriting(document.activeElement)) return;
    this.before ??= document.activeElement; // nobody is writing, so a screen reader may be led along
    focus(button);
  }

  /** The keys go back to where they were. */
  giveBack() {
    const { before } = this;
    this.before = null;
    if (before?.isConnected) focus(before);
  }

  /**
   * What is chosen is done at once. The line goes out and is lit again while the menu leaves: it says "this one", and
   * nothing waits for it.
   * @param {HTMLElement} button
   */
  choose(button) {
    const line = this.lines[Number(button.dataset.line)];
    const menu = this.element();
    const { motion } = this.desk;
    this.mark(null);
    menu?.classList.add('leaving');
    this.show(null);
    motion.after(motion.T.follow, () => {
      button.classList.add('at');
      if (menu) this.fadeOut(menu);
    });
    line?.run?.();
  }

  // ---------- the hand ----------

  /**
   * As on a Mac, a press beside an open menu closes it and is over: what lies under the finger isn't pressed, and no window comes forward.
   * @param {any} event @returns {boolean} whether it is such a press, or what a browser makes of it afterwards
   */
  isBeside({ type, target, button, detail }) {
    if (type !== 'pointerdown') return this.wasBeside && (type === 'mousedown' || detail > 0);
    this.wasBeside = Boolean(this.open) && !button && !target.closest('.menubar, .menu, .dock');
    if (this.wasBeside) this.show(null);
    return this.wasBeside;
  }

  touch(event) {
    this.holding?.off();
    this.began = null;
    const inDock = event.target.closest('.di');
    if (inDock) return this.touchIcon(event, inDock);
    if (isSecond(event) && this.touchThing(event)) return;
    if (event.button) return void (this.open && !event.target.closest('.menu') && this.show(null));
    const title = event.target.closest('.mi');
    this.stroke = Boolean(event.target.closest('.menu')); // begun on one line, it can end on another
    if (this.stroke && event.target.hasPointerCapture?.(event.pointerId)) event.target.releasePointerCapture(event.pointerId);
    if (title) {
      this.stroke = this.open !== title.dataset.menu;
      this.show(this.stroke ? title.dataset.menu : null);
    } else if (this.open && !event.target.closest('.menu')) this.show(null);
  }

  /** @param {PointerEvent} event @param {HTMLElement} icon */
  touchIcon(event, icon) {
    const { motion, press } = this.desk;
    this.stroke = false;
    if (isSecond(event)) this.above(event, icon);
    else if (this.open) {
      press.callOff();
      this.show(null);
    } else if (!event.button) this.holding = motion.after(motion.T.long, () => press.isOn(icon) && this.above(event, icon));
  }

  /** The press is for the menu now, and the same stroke can go on and choose in it. @param {PointerEvent} event @param {HTMLElement} icon */
  above(event, icon) {
    this.takeOver(event, icon);
    this.stroke = true;
    this.show(DOCK, icon);
  }

  /** What was pressed isn't, and lets the pointer go. @param {PointerEvent} event @param {Element | null} button */
  takeOver(event, button) {
    this.desk.press.callOff();
    if (button?.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
  }

  /** A window behind stays there, and whoever has the keys has them still. @param {any} event @returns {boolean} whether there was a thing under the pointer */
  touchThing(event) {
    const { content, store, windows } = this.desk;
    const { target } = event;
    let part = target;
    while (part && !this.offers.has(part)) part = part.parentElement;
    if (!part) return false;
    if (this.open) this.show(null);
    const thing = this.offers.get(part)(target, windows.at(part) !== windows.front());
    if (!thing?.of.every(({ type, id }) => content.one(type, id))) return false; // it may be seen a little longer than it is there
    this.takeOver(event, target.closest('button'));
    this.stroke = true;
    this.began = event;
    this.show(HERE, target, thing.lines, { title: thing.title, x: event.clientX, y: event.clientY });
    this.stops = thing.of.map((one) => store.watch(one, ({ value }) => value === null && this.show(null)));
    return true;
  }

  slide(event) {
    if (!this.open) return;
    const line = event.target.closest('.menu:not(.leaving) button');
    if (line || this.isPointed) this.mark(line && !line.disabled ? line : null);
    this.isPointed = Boolean(line);
    if (this.icon) return;
    const title = event.target.closest('.mi');
    if (!title || this.open === title.dataset.menu) return;
    this.stroke ||= Boolean(event.buttons);
    this.show(title.dataset.menu);
  }

  /** Let go on a line, a stroke chooses it. Let go beside the menu, it has changed its mind. Let go about where it began, or on a line beside that, it was only a press. */
  lift(event) {
    const { began, stroke } = this;
    this.stroke = false;
    this.began = null;
    if (!stroke || !this.open) return;
    const line = event.target.closest('.menu:not(.leaving) button');
    const isLevel = began && Math.abs(event.clientY - began.clientY) < SLIP;
    if (isLevel && (line || Math.abs(event.clientX - began.clientX) < SLIP)) return;
    if (line && !line.disabled) this.choose(line);
    if (!event.target.closest('.mi, .di, .menu')) this.show(null);
  }

  // ---------- the keys ----------

  /** @param {KeyboardEvent} event @returns {boolean} whether the key was for the menu */
  key(event) {
    if (this.desk.palette.isOpen) return false;
    const { plain, command } = keys(event);
    if (!plain) {
      if (command && this.open && !event.repeat) this.show(null); // the one that is held for the press is sent again and again
      return false;
    }
    if (!this.open) return this.keyOnIcon(event);
    event.preventDefault();
    this.isPointed = false;
    const { key } = event;
    const lines = all(this.element(), 'button').filter((button) => !button.hasAttribute('disabled'));
    const at = lines.indexOf(this.lit);
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, Home: 0, End: -1 }[key];
    const side = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (key === 'Escape') this.show(null);
    else if (key === 'Enter' || key === ' ') this.lit ? this.choose(this.lit) : this.show(null);
    else if (side) this.icon || this.show(MENUS.at((MENUS.indexOf(this.open) + side) % MENUS.length));
    else if (to !== undefined && lines.length) this.mark(lines.at(to % lines.length));
    else if (key.length === 1) this.find(lines, at, key.toLowerCase());
    return true;
  }

  /** @param {KeyboardEvent} event */
  keyOnIcon(event) {
    const icon = event.key === 'ArrowUp' && /** @type {HTMLElement | null} */ (this.desk.document.activeElement?.closest('.di'));
    if (!icon) return false;
    event.preventDefault();
    this.show(DOCK, icon);
    return true;
  }

  /** The letters go together for as long as a line begins with them; then a new word begins. */
  find(lines, at, letter) {
    const after = [...lines.slice(at + 1), ...lines.slice(0, at + 1)];
    const begins = (button, letters) => this.lines[Number(button.dataset.line)].text.toLowerCase().startsWith(letters);
    const longer = this.typed && lines.find((button) => begins(button, this.typed + letter));
    this.typed = longer ? this.typed + letter : letter;
    const found = longer || after.find((button) => begins(button, letter));
    if (found) this.mark(found);
  }
}
