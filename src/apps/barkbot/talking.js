import { carrying, focus } from '../../desk/dom.js';
import { draw, fill, html, icon } from '../../html.js';
import { keys } from '../../keyboard.js';
import { whereIs } from '../../talk/cite.js';
import { Cites } from './cites.js';
import { besideHtml, turnsHtml } from './strip.js';
import { Tabs } from './tabs.js';

/**
 * The conversations, the one you are in, and the field you ask in. In a narrow window there is room for the list or for the
 * conversation, and `listing` says which; in a wide one both are there.
 *
 * The past is handed the conversations as they are now (`host.like`), and never comes near the door: nothing can be asked there.
 */

const NEAR = 2; // px from the end that still is the end

/**
 * What is half written in each conversation, and which you were in. It outlives the window, and is kept in this browser from the first
 * letter, so it outlives the page as well. If two tabs left something in the same conversation, the one stands after the other.
 * @param {any} host
 */
function find({ writing, talk }) {
  const safe = writing.half('question');
  /** @type {{ drafts: Map<string, string>, id: string | null, keep(): void, show(): void, save(): void }} */
  const kept = { drafts: new Map(), id: null, keep, show() {}, save() {} };
  function keep() {
    const questions = [...kept.drafts].filter(([, words]) => words.trim());
    safe.write(questions.length ? { questions, id: kept.id } : null);
  }
  safe.find(({ questions, id }) => {
    const ids = talk.all().map((one) => one.id);
    const known = (one) => (ids.includes(one) ? one : ids[0]); // a conversation can be gone, and the words are not
    for (const [one, words] of questions) kept.drafts.set(known(one), [kept.drafts.get(known(one)), words].filter(Boolean).join('\n'));
    kept.id = known(id);
    keep();
    kept.show();
  });
  return kept;
}

/** What was last asked in it. @param {import('../../talk/contract.js').Conversation} conversation */
const lastAsked = ({ messages }) => messages.findLast(({ by }) => by === 'you')?.parts.join('') ?? '';

export class Talking {
  /** @param {any} host */
  constructor(host) {
    const { like, talk } = host;
    this.host = host;
    this.talk = talk;
    this.kept = like ? { drafts: new Map(), id: null } : host.lasting('barkbot', () => find(host));
    /** @type {import('../../talk/contract.js').Conversation[]} */
    this.all = like ? like.all : talk.all();
    this.isAtEnd = true;
    this.stood = 0; // px from the top, when it was rolled last
    fill(host.element, html`<div class="bot${like?.isListing && ' listing'}">
      <nav class="talks" aria-label="Conversations" data-scrolls></nav>
      <div class="talk"><div class="head"><button class="bt" data-act="list" aria-label="Conversations">${icon('chevron-right')}<span>Conversations</span></button><b></b><span class="grow"></span><button class="bt" data-act="file" aria-label="File">${turnsHtml()}</button><button class="follow" role="switch" data-act="follow" title="Show what an answer rests on beside it"><i></i>Follow chat</button></div>
        <div class="log" role="log" data-scrolls><div class="said-here"></div></div>${like ? this.shut(like) : this.field()}</div>${besideHtml()}</div>`);
    const part = (name) => /** @type {HTMLElement} */ (host.element.querySelector(name));
    [this.root, this.list, this.title, this.log, this.words, this.offers, this.sends] = ['.bot', '.talks', '.head b', '.log', '.said-here', '.offers', '.send'].map(part);
    this.asks = /** @type {HTMLTextAreaElement | null} */ (part('textarea'));
    this.cites = new Cites(host, this.words, () => this.keepUp(), (file, at, key) => this.lead(file, at, key));
    this.tabs = new Tabs(host, this.root, () => this.comeBack(), () => this.cites.mark(this.tabs.side.cited, this.tabs.front?.file));
    if (like) this.tabs.turnTo(like.id);
    if (like) return this.see(this.all.find(({ id }) => id === like.id));
    this.listen();
    this.choose(this.kept.id ?? this.all[0].id);
    this.kept.show = () => this.choose(this.kept.id);
  }

  listen() {
    const { writing: { window } } = this.host;
    for (const part of [this.list, this.log.parentElement]) part.addEventListener('click', (event) => this.click(event)); // the files beside it hear their own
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
    this.tabs.marks();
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

  /** No file is in front of it any more, and it is as it was. */
  comeBack() {
    if (this.isAtEnd) this.keepUp();
    else this.log.scrollTop = this.stood; // a browser may have forgotten it
    if (!this.host.press.byFinger) this.focus();
  }

  /** Only going back is reading. When the field takes more room the end is further down too, and nobody has gone anywhere. */
  rolled() {
    const { scrollTop, clientHeight, scrollHeight } = this.log;
    if (clientHeight === 0) return; // the file or the list is in front of it, and nobody has rolled anything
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
    this.tabs.turnTo(id);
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
    this.kept.keep();
    this.dress();
  }

  /** @param {string} words */
  ask(words) {
    this.root.classList.remove('listing');
    this.tabs.uncover(); // or what was asked in ⌘K is behind a file
    this.isAtEnd = true;
    this.talk.ask(this.id, words);
    this.await(this.id);
  }

  /** Once the answer to what was asked just now is whole, what it rests on is shown beside the conversation it was given in, wherever you are by then. @param {string} id */
  await(id) {
    let answer;
    let isWhole = false;
    /** @type {(() => void) | undefined} */
    let stop;
    stop = this.talk.follow(id, ({ messages }) => {
      answer ??= messages.at(-1)?.id;
      const now = messages.find((one) => one.id === answer);
      if (isWhole || !now?.isDone) return;
      isWhole = true;
      stop?.();
      const cited = now.parts.find((part) => typeof part !== 'string');
      if (cited) this.tabs.show(id, whereIs(/** @type {any} */ (cited)), `${answer}/0`);
    });
    if (isWhole) stop();
  }

  /** What an answer rests on, beside it. From the keyboard you go on from where you are, as long as that can be seen. @param {string} file @param {any} at @param {string} key */
  lead(file, at, key) {
    const { byFinger } = this.host.press;
    this.tabs.side.cited = key;
    this.tabs.marks();
    const isHere = this.tabs.open(file, at, { isQuiet: this.isByKeys || byFinger });
    if (isHere && this.isByKeys && !this.log.offsetWidth) this.tabs.focus();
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
    this.isByKeys = !event.detail;
    if (type) return this.cites.open(button);
    if (act === 'list') return this.showList();
    if (act === 'file') return this.tabs.toFile();
    if (act === 'follow') return this.tabs.turnFollowing();
    if (talk) {
      this.choose(talk);
      this.tabs.uncover();
    }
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
    this.tabs.stop();
    this.unfollow();
    this.watcher?.disconnect();
  }

  stands() {
    return { all: this.all, id: this.id, isListing: this.root.classList.contains('listing'), high: this.asks.closest('.field').offsetHeight, beside: this.tabs.stands() };
  }
}
