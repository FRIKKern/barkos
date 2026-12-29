import { draw, fill, html, icon } from '../html.js';
import { keys } from '../keyboard.js';
import { all, become, focus } from './dom.js';
import { choose, deskLines, shareLines } from './lines.js';
import { disc } from './people.js';

/**
 * ⌘K: a question at the left, its answer at the right, and one thing to do about it.
 *
 * The question is over the moment you leave it: keys and pointer belong to the desk again. The picture may stay long
 * enough to say what it did.
 *
 * Panel and ground are one value, `light`. The panel is a little ahead of the ground, so the desk is never dark alone,
 * first or last. Its words go with it: they are in full light only while the panel is solid, and paler than the panel as it
 * thins, so it is never empty and its words never lie clear over the desk's. That holds whichever way it goes, and wherever
 * it is turned round.
 */

const SMALL = 0.97; // its size as it comes
const SOLID = 0.42; // the panel is solid from here on
const WORDS = 0.72; // and its words are in full light from here on

const opacity = (part) => (part >= 1 ? '' : Math.max(0, part).toFixed(3));

export class Palette {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    this.T = desk.motion.T;
    this.element = draw(desk.document, html`<div class="asking"></div>`);
    const show = () => this.show();
    this.light = desk.motion.value(0, show, 0.002);
    this.size = desk.motion.value(SMALL, show, 0.0004);
    /** The question, while there is one. @type {{ words: string, at: number, lines: import('./lines.js').Line[], file: any } | null} */
    this.asked = null;
    this.element.addEventListener('input', () => this.write());
    this.element.addEventListener('pointermove', (event) => this.point(event));
    this.element.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('[data-veil]')) return;
      event.preventDefault();
      this.leave();
    });
    this.element.addEventListener('click', (event) => this.click(event));
    desk.document.addEventListener('selectionchange', () => this.drawCaret());
  }

  get isOpen() {
    return this.asked !== null;
  }

  /** It may be seen a little longer than it is open. */
  get isSeen() {
    return this.element.firstElementChild !== null;
  }

  part(name) {
    return /** @type {HTMLElement | null} */ (this.element.querySelector(name));
  }

  /** Give somebody one window. @param {string} id */
  share(id) {
    const file = this.desk.content.one('file', id);
    if (!file) return this.desk.notes.say('That file is gone');
    const holds = this.desk.appFor(file.kind)?.holds;
    if (holds && !this.desk.content.one(holds, id)) return this.desk.notes.say(`That ${holds} is gone`);
    this.open('', file);
  }

  /** @param {string} [words] @param {any} [file] ask who should have this file */
  open(words = '', file = null) {
    const { desk } = this;
    const at = desk.document.activeElement;
    if (!this.isOpen) [this.before, this.owner] = [at, at && desk.windows.at(at)];
    this.leaving?.off();
    desk.menus.show(null);
    desk.dock.wave(null);
    if (!this.isSeen) desk.backdrop.show();
    this.asked = { words, at: 0, lines: [], file };
    this.asked.lines = this.find();
    this.lastAnswer = null; // the answer of last time is not on the screen any more
    fill(this.element, this.html());
    this.element.classList.remove('leaving');
    desk.motion.begin('ask-open');
    this.light.to(1, { light: this.T.light.open, done: () => desk.motion.end('ask-open') });
    this.size.to(1, { rest: this.T.rest.short });
    this.show();
    const field = this.field();
    field.focus();
    field.setSelectionRange(words.length, words.length);
    this.drawCaret();
  }

  /** @param {number} [stays] ms the picture stays, so the button can be read */
  leave(stays = 0) {
    if (!this.isOpen) return;
    this.left = this.asked;
    this.asked = null;
    this.element.classList.add('leaving');
    this.giveBack();
    if (stays) this.leaving = this.desk.motion.after(stays, () => this.go());
    else this.go();
  }

  /**
   * The keys go back to whoever had them, as long as that is in the window in front. If it is gone or put away, the window in
   * front has them, as after any other window. If nobody had them, nobody has them.
   *
   * On a page they wait in two cases: a finger has only asked to read, and whoever had a button there was not writing. The
   * first letter still goes on where the person was (keys.js), and takes nothing they had chosen.
   */
  giveBack() {
    const { document, press, windows } = this.desk;
    const { before, owner } = this;
    this.before = this.owner = null;
    const isHere = () => this.element.contains(document.activeElement);
    if (!isHere()) return; // a window has been opened, and has them now
    const front = windows.front();
    const waits = front?.work.write && (press.byFinger || owner === front);
    if (!owner || (owner === front && !(waits && press.byFinger))) focus(before);
    if (isHere() && before !== document.body && !waits) front?.work.focus?.();
    if (isHere()) document.activeElement.blur(); // or the next letters would be written in a search that is on its way out
  }

  /**
   * The button stands there and says that it is done, so what stands above it says so too, in the same picture. The button
   * and what is under it stay as they are, and nothing changes its place.
   */
  agree() {
    const was = this.left.lines[this.left.at];
    const is = this.find(this.left).find((line) => line.group === was.group && line.order === was.order && line.title === was.title);
    if (!is) return; // a person who has the window now is no longer offered it
    const above = (answer) => [...answer.children].slice(0, [...answer.children].findIndex((part) => part.matches('.go')));
    const parts = above(this.part('.av'));
    const fresh = above(draw(this.desk.document, html`<div>${is.answer()}</div>`));
    this.desk.moves.turned(parts.filter((part, i) => fresh[i] && become(part, fresh[i])));
  }

  go() {
    const { motion, backdrop } = this.desk;
    motion.begin('ask-close');
    const done = () => {
      this.element.replaceChildren();
      this.size.set(SMALL);
      backdrop.hide();
      motion.end('ask-close');
    };
    this.light.to(0, { light: this.T.light.close, start: 0.5, done });
  }

  show() {
    const part = this.light.now;
    const moves = this.desk.moves;
    const panel = this.part('.cmd');
    this.desk.backdrop.canvas.style.opacity = part.toFixed(3);
    if (!panel) return;
    this.part('.veil').style.opacity = opacity(part);
    panel.style.opacity = opacity(part / SOLID);
    panel.style.transform = this.size.now === 1 ? '' : `scale(${this.size.now.toFixed(4)})`;
    moves.hint(panel, 'opacity', part !== 1);
    moves.hint(panel, 'transform', this.size.now !== 1);
    for (const words of /** @type {HTMLElement[]} */ ([...panel.children])) {
      words.style.opacity = opacity(part / WORDS);
      moves.hint(words, 'opacity', part !== 1);
    }
  }

  // ---------- what is asked, and what is found ----------

  find({ words, file } = this.asked) {
    const { desk } = this;
    if (file) return choose(shareLines(desk, file), words);
    return choose([...desk.apps.flatMap((app) => app.lines?.(desk.services) ?? []), ...deskLines(desk)], words);
  }

  html() {
    const { words } = this.asked;
    return html`<div class="veil" data-veil></div>
      <div class="cmd" role="dialog" aria-label="Search" style="--top:${this.top()}px">
        <div class="in">${icon('search')}<div class="fld"><input value="${words}" placeholder="${this.hint()}" aria-label="Search" spellcheck="false" autocomplete="off"><span class="mir"></span></div><b class="k1">esc</b>
          <button class="ib close" aria-label="Close search">${icon('close', 18)}</button></div>
        <div class="hr"></div>
        <div class="two"><div class="res" role="listbox"><div class="lst">${this.linesHtml()}</div></div><aside class="ans" aria-live="polite">${this.answerHtml()}</aside></div>
      </div>`;
  }

  /** What can be asked for, in words the field has room for. */
  hint() {
    if (this.asked.file) return 'Name a person';
    return this.desk.size.w < 480 ? 'Find a file or a person' : 'Find a file, a person or something to do';
  }

  /** The screen has another size, and what is written stays. */
  fit() {
    this.field().setAttribute('placeholder', this.hint());
    this.desk.backdrop.show();
  }

  /** A little above the middle, where the eye goes first. */
  top() {
    const { h } = this.desk.size;
    return Math.round(h * (h < 940 ? 0.156 : 0.144));
  }

  linesHtml() {
    const { lines, at, words, file } = this.asked;
    if (!lines.length) return html`<div class="none">${file && !words ? 'Everyone already has this window' : `Nothing here called “${words}”`}</div>`;
    const drawn = lines.map((line, i) => {
      const head = line.group !== lines[i - 1]?.group && html`<div class="gl">${line.group}</div>`;
      const chosen = i === at ? html`class="o on" aria-selected="true"` : html`class="o"`;
      return html`${head}<button ${chosen} role="option" data-press="none" data-at="${i}" data-name="result ${i}" tabindex="-1"><span class="ico">${line.person ? disc(line.person) : icon(line.icon)}</span><span class="nm">${line.title}</span><span class="mt n">${line.about}</span><span class="ent">${icon('arrow-return', 14)}</span></button>`;
    });
    return html`${drawn}`;
  }

  chosen() {
    return this.asked?.lines[this.asked.at];
  }

  answerHtml() {
    return html`<div class="av">${this.chosen()?.answer()}</div>`;
  }

  write() {
    if (!this.isOpen) return;
    this.asked.words = this.field().value;
    this.asked.at = 0;
    this.asked.lines = this.find();
    fill(this.part('.lst'), this.linesHtml());
    this.reply();
    this.drawCaret();
  }

  /** The new answer is there at once, a little pale, and comes up to full light. The old one is never under it. */
  reply() {
    const box = this.part('.ans');
    const answer = this.answerHtml();
    if (this.lastAnswer === answer.text && box.firstElementChild) return;
    this.lastAnswer = answer.text;
    if (box.contains(this.desk.document.activeElement)) {
      focus(this.field());
      this.drawCaret();
    }
    fill(box, answer);
    this.desk.moves.fade(/** @type {HTMLElement} */ (box.firstElementChild), 0.4, 1, this.T.light.come);
  }

  /** @param {number} at */
  choose(at) {
    const buttons = all(this.element, '.o');
    const [from, to] = [buttons[this.asked.at], buttons[at]];
    if (!to || from === to) return;
    this.asked.at = at;
    from.classList.remove('on');
    from.removeAttribute('aria-selected');
    to.classList.add('on');
    to.setAttribute('aria-selected', 'true');
    to.scrollIntoView({ block: 'nearest' });
    this.reply();
  }

  // ---------- doing something ----------

  /** The answer's one button. */
  button() {
    return all(this.element, '.ans .go').at(-1) ?? null;
  }

  /** @param {boolean} fromKey */
  press(fromKey) {
    const button = this.button();
    const { press } = this.desk;
    if (!button) return;
    if (button.getAttribute('aria-disabled') === 'true') return press.refuse(button);
    if (fromKey) press.tap(button);
    const { act } = button.dataset;
    const line = this.chosen();
    if (act === 'enter') return this.enter(line, button);
    line.acts[act](button);
    this.leave(); // unless what it did has left it already, so that the button can be read
  }

  /** Enter on a line. If its answer has a button for the same thing, that button is pressed and says so. */
  enterLine() {
    const line = this.chosen();
    if (line?.presses && this.button()) return this.press(true);
    if (line?.enter) this.enter(line, null);
  }

  /** @param {import('./lines.js').Line} line @param {HTMLElement | null} button */
  enter(line, button) {
    if (!line.presses) this.leave();
    line.enter(button);
  }

  click(event) {
    const button = event.target.closest('button');
    if (!this.isOpen || !button || !this.desk.press.counts(event, button)) return;
    if (button.classList.contains('close')) return this.leave();
    if (button.dataset.act) return this.press(false);
    this.choose(Number(button.dataset.at));
    this.enterLine();
  }

  point(event) {
    const line = event.target.closest('.o');
    if (line && this.isOpen && !this.desk.press.under) this.choose(Number(line.dataset.at));
  }

  /** @param {KeyboardEvent} event @returns {boolean} whether the key was for the question */
  key(event) {
    if (!this.isOpen) return false;
    const { plain, command } = keys(event);
    if (!plain && !(command && event.key === 'Enter')) return true;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const n = this.asked.lines.length;
    if (event.key === 'Escape') this.leave();
    else if (step) {
      this.desk.motion.pressed(event.key);
      if (n) this.choose((this.asked.at + step + n) % n);
    } else if (event.key === 'Tab') this.tab();
    else if (event.key === 'Enter') {
      if (!command && event.target.closest('.go')) return true; // the button answers for itself
      if (command) this.press(true);
      else this.enterLine();
    } else return true;
    event.preventDefault();
    return true;
  }

  /** The question, the button, and back. */
  tab() {
    const field = this.field();
    (this.desk.document.activeElement === field ? (this.button() ?? field) : field).focus();
    this.drawCaret();
  }

  field() {
    return /** @type {HTMLInputElement | null} */ (this.part('input'));
  }

  /** The caret is drawn here, in the warm light, after the words that stand before it. */
  drawCaret() {
    const field = this.isOpen ? this.field() : null;
    if (!field) return;
    const { selectionStart: from, selectionEnd: to, value } = field;
    const mirror = this.part('.mir');
    mirror.textContent = value.slice(0, from ?? value.length);
    mirror.classList.toggle('off', from !== to || this.desk.document.activeElement !== field);
  }
}
