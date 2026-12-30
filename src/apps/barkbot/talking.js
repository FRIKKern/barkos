import { carrying, focus } from '../../desk/dom.js';
import { draw, fill, html, icon } from '../../html.js';
import { keys } from '../../keyboard.js';
import { Cites } from './cites.js';

/**
 * The conversations, the one you are in, and the field you ask in. In a narrow window there is room for the list or for the
 * conversation, and `listing` says which; in a wide one both are there.
 *
 * The past is handed the conversations as they are now (`host.like`), and never comes near the door: nothing can be asked there.
 */

const NEAR = 2; // px from the end that still is the end

/** What was last asked in it. @param {import('../../talk/contract.js').Conversation} conversation */
const lastAsked = ({ messages }) => messages.findLast(({ by }) => by === 'you')?.parts.join('') ?? '';

export class Talking {
  /** @param {any} host */
  constructor(host) {
    const { like, talk } = host;
    this.host = host;
    this.talk = talk;
    /** What is half written in each conversation, and which you were in. It outlives the window. @type {{ drafts: Map<string, string>, id: string | null }} */
    this.kept = host.lasting('barkbot', () => ({ drafts: new Map(), id: null, save() {} }));
    /** @type {import('../../talk/contract.js').Conversation[]} */
    this.all = like ? like.all : talk.all();
    this.isAtEnd = true;
    this.stood = 0; // px from the top, when it was rolled last
    fill(host.element, html`<div class="bot${like?.isListing && ' listing'}">
      <nav class="talks" aria-label="Conversations" data-scrolls></nav>
      <div class="talk"><div class="head"><button class="bt" data-act="list">${icon('chevron-right')}<span>Conversations</span></button><b></b></div>
        <div class="log" role="log" data-scrolls><div class="said-here"></div></div>${like ? this.shut(like) : this.field()}</div></div>`);
    const part = (name) => /** @type {HTMLElement} */ (host.element.querySelector(name));
    [this.root, this.list, this.title, this.log, this.words, this.offers, this.sends] = ['.bot', '.talks', '.head b', '.log', '.said-here', '.offers', '.send'].map(part);
    this.asks = /** @type {HTMLTextAreaElement | null} */ (part('textarea'));
    this.cites = new Cites(host, this.words, () => this.keepUp());
    if (like) return this.see(this.all.find(({ id }) => id === like.id));
    this.listen();
    this.choose(this.kept.id ?? this.all[0].id);
  }

  listen() {
    const { element, writing: { window } } = this.host;
    element.addEventListener('click', (event) => this.click(event));
    this.asks.addEventListener('input', () => this.write());
    this.asks.addEventListener('keydown', (event) => this.key(event));
    this.log.addEventListener('scroll', () => this.rolled());
    this.host.watch({ type: 'decision' }, () => this.offer());
    if (!window.ResizeObserver) return;
    const watcher = new window.ResizeObserver(() => this.keepUp()); // the lines break in other places, or it is out of the Dock again
    for (const box of [this.log, this.words]) watcher.observe(box);
    this.watcher = watcher;
  }

  // ---------- drawing ----------

  field() {
    return html`<div class="field"><div class="offers"></div><div class="box"><textarea rows="1" aria-label="Ask BarkBot" placeholder="Ask about the launch" spellcheck="false"></textarea><button class="bt do send" data-act="send" aria-label="Ask">${icon('arrow-up')}</button></div></div>`;
  }

  /** As high as the field is now, so the words above it stand where they stood. */
  shut({ high }) {
    return html`<div class="field" style="height:${high}px"><p class="shut">You can ask again when you are back</p></div>`;
  }

  /** @param {import('../../talk/contract.js').Conversation} conversation as it is now */
  see(conversation) {
    if (this.id !== conversation.id) this.words.replaceChildren();
    else if (!this.host.like) this.rolled(); // the browser tells of a roll in the next picture, and never that the end came into sight
    this.id = conversation.id;
    this.all = this.all.map((one) => (one.id === conversation.id ? conversation : one));
    this.title.textContent = conversation.title;
    this.drawList();
    for (const message of conversation.messages) this.put(message);
    this.keepUp();
  }

  drawList() {
    const inside = html`${this.all.map((one) => html`<button class="one${one.id === this.id && ' on'}" data-talk="${one.id}" aria-current="${String(one.id === this.id)}"><b>${one.title}</b><span>${lastAsked(one)}</span></button>`)}`;
    if (inside.text === this.listed) return; // the keys may be in it
    this.listed = inside.text;
    fill(this.list, inside);
  }

  /** An answer is only ever added to, so what stands there is left alone. @param {import('../../talk/contract.js').Message} message */
  put({ id, by, parts, isDone }) {
    const { document, motion } = this.host;
    let element = carrying(this.words, 'message', id);
    if (!element) this.words.append((element = draw(document, html`<div class="${by}" data-message="${id}"><p></p></div>`)));
    element.setAttribute('aria-busy', String(!isDone));
    if (motion.calm && !isDone) return; // whole, or not at all
    for (const part of parts.slice(Number(element.dataset.has ?? 0))) this.add(element, part, by === 'barkbot');
    element.dataset.has = String(parts.length);
  }

  /** @param {HTMLElement} element @param {import('../../talk/contract.js').Part} part @param {boolean} isAnswer what somebody asked keeps its lines as they were written */
  add(element, part, isAnswer) {
    const { document } = this.host;
    if (typeof part !== 'string') return element.lastElementChild.append(this.cites.draw(part));
    const [first, ...others] = isAnswer ? part.split('\n') : [part];
    const say = (words) => words && element.lastElementChild.append(document.createTextNode(words));
    say(first);
    for (const words of others) {
      element.append(document.createElement('p'));
      say(words);
    }
  }

  /** Whoever is at the end stays there, and whoever has gone back to read is left in peace. */
  keepUp() {
    if (this.isAtEnd && !this.host.like) {
      this.log.scrollTop = this.log.scrollHeight;
      this.stood = this.log.scrollTop; // the browser stops at the end
    }
  }

  /** Only going back is reading. When the field takes more room the end is further down too, and nobody has gone anywhere. */
  rolled() {
    const { scrollTop, clientHeight, scrollHeight } = this.log;
    if (scrollTop + clientHeight >= scrollHeight - NEAR) this.isAtEnd = true;
    else if (scrollTop < this.stood) this.isAtEnd = false;
    this.stood = scrollTop;
  }

  /** The field says what can be done with it. What gives way keeps its room, so nothing above moves. */
  dress() {
    const { value } = this.asks;
    this.offers.classList.toggle('off', value !== '');
    this.sends.setAttribute('aria-disabled', String(!value.trim()));
    this.sends.classList.toggle('off', !value.trim());
  }

  // ---------- doing something ----------

  /** @param {string} id */
  choose(id) {
    this.unfollow?.();
    this.kept.id = id;
    this.isAtEnd = true;
    this.root.classList.remove('listing');
    this.furnish(id); // first, for the conversation gets the room that is left
    this.unfollow = this.talk.follow(id, (conversation) => this.see(conversation));
  }

  /** What is half written, and what can be asked. @param {string} id */
  furnish(id) {
    this.asks.value = this.kept.drafts.get(id) ?? '';
    this.offer();
    this.dress();
  }

  /** They are asked in the words of the desk as it is now. The buttons stay, for the keys may be on one. */
  offer() {
    const asks = this.talk.offers();
    if (this.offers.children.length !== asks.length) fill(this.offers, html`${asks.map(() => html`<button class="bt"></button>`)}`);
    [...this.offers.children].forEach((button, i) => (button.dataset.ask = button.textContent = asks[i]));
  }

  write() {
    this.kept.drafts.set(this.id, this.asks.value);
    this.dress();
  }

  /** @param {string} words */
  ask(words) {
    this.root.classList.remove('listing');
    this.isAtEnd = true;
    this.talk.ask(this.id, words);
  }

  send() {
    const words = this.asks.value.trim();
    if (!words) return;
    this.asks.value = '';
    this.write();
    this.ask(words);
  }

  key(event) {
    if (event.key !== 'Enter' || event.shiftKey || !keys(event).plain) return; // a letter that is being put together ends with Enter too
    event.preventDefault();
    if (!event.repeat) this.send();
  }

  click(event) {
    const button = event.target.closest('button');
    if (!button || !this.host.press.counts(event, button)) return;
    const { act, ask, talk, type } = button.dataset;
    if (type) return this.cites.open(button);
    if (act === 'list') return this.showList();
    if (talk) this.choose(talk);
    if (ask) this.ask(ask);
    if (act === 'send') this.send();
    if (!this.host.press.byFinger) this.focus();
  }

  showList() {
    this.root.classList.add('listing');
    focus(carrying(this.list, 'talk', this.id));
  }

  focus() {
    focus(this.root.classList.contains('listing') ? carrying(this.list, 'talk', this.id) : this.asks);
  }

  /** The window is closed. An answer on its way comes all the same. */
  stop() {
    this.unfollow();
    this.watcher?.disconnect();
  }

  stands() {
    return { all: this.all, id: this.id, isListing: this.root.classList.contains('listing'), high: this.asks.closest('.field').offsetHeight };
  }
}
