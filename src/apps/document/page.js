import { all, become, carrying, focus, say } from '../../desk/dom.js';
import { hue } from '../../desk/people.js';
import { draw, fill, html, icon } from '../../html.js';
import { moveWords, story } from '../../launch/decision.js';
import { howItStands, missingText, notReady, waiting } from '../../launch/markets.js';
import { number } from '../../launch/words.js';
import { deciding } from '../shared/deciding.js';
import { cover, followStock, status, turning, wordsOf } from '../shared/stock.js';
import { writing } from './writing/begin.js';
import { Face } from './writing/face.js';
import { Hand } from './writing/hand.js';

/**
 * A page that knows its own numbers. Some of its sentences are written from the content, and so is the block of markets in
 * the middle, so the page never says something the table has stopped saying.
 *
 * Two things happen on it when something changes. *The story*: the sentences about the decision change as one, and in the
 * same moment the page closes up to its new length. *The landing*: what the amounts decide turns, all in one frame, and
 * nothing moves. A market that has become ready keeps its row, quiet, until the page is opened again; so nothing slides
 * afterwards, and Undo never moves once it has come.
 *
 * A sentence somebody has written over is theirs, and is left alone. How people write on it is in writing/.
 */

const LINE = 144; // px to the 100 % line
/** Where nobody else can be, these two in the content stand in for them. */
const MARKER = { up: 'aiko', side: 'nora' };

/** The sentences that are written from the content, in their order. @typedef {'stand' | 'heading' | 'what' | 'why'} Name */
const KINDS = /** @type {Record<Name, 'p' | 'h2'>} */ ({ stand: 'p', heading: 'h2', what: 'p', why: 'p' });
/** @type {Name[]} */
const STORY = ['heading', 'what', 'why'];

export class Page {
  /** @param {any} host */
  constructor(host) {
    this.host = host;
    this.T = host.motion.T;
    this.deciding = deciding(host);
    this.markets = [];
    this.decision = null;
    /** Nothing new comes to stand here before this moment: the page is still closing up. */
    this.stillAt = 0;
    /** @type {import('../../motion/clock.js').Due[]} */
    this.coming = [];
    this.written = host.content.one('page', host.file.id);
    /** Whether it has the content’s own sentences, and with them the markets and the decision. A page somebody has made has only their words. */
    this.isStory = STORY.some((name) => this.written[name]);
    if (this.isStory) host.watch({ type: 'decision', id: 'february' }, (seen) => this.seeDecision(seen));
    if (this.isStory) host.watch({ type: 'market' }, (seen) => this.seeMarkets(seen));
    this.draw();
    this.write();
    host.element.addEventListener('click', (event) => this.click(event));
  }

  // ---------- drawing it whole ----------

  draw() {
    const { host, written } = this;
    fill(host.element, html`<div class="page" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true" aria-label="${written.title || host.file.title}" data-scrolls><div class="col"></div></div>`);
    this.column = host.element.querySelector('.col');
    /** They stand on the page for as long as it does. Asked for here, and not on the page: a browser can take them off it. */
    this.blocks = this.makeBlocks();
    this.column.append(...Object.values(this.blocks));
  }

  /** @returns {{ live?: HTMLElement, decide?: HTMLElement }} */
  makeBlocks() {
    return this.isStory ? { live: this.block(), decide: this.decide() } : {};
  }

  /** The words themselves, and the hand that writes them. */
  write() {
    const { host, column } = this;
    const { window } = host.writing;
    const { paper, history, choices } = writing(host);
    const box = host.element.firstElementChild;
    const hand = new Hand({ window, box, column, paper, history, redraw: () => this.face.show() });
    this.paper = paper;
    this.renew();
    this.isNew = true; // it is there at once, and doesn't come in
    this.face = new Face({ host, box, column, paper, hand, choices, blocks: this.blocks, sentence: (name, text) => this.sentence(name, text), renew: () => this.renew(), reshape: (change, moved) => this.reshape(change, moved) });
    paper.open();
    this.face.status();
    this.face.show();
    this.isNew = false;
  }

  /** It has just been made: its name is chosen, and the keys are there. */
  name() {
    const { hand, paper } = this.face;
    const title = paper.paras.get('title');
    focus(hand.box);
    hand.caret.place({ para: title, offset: 0 }, { para: title, offset: title.text.length });
  }

  /** @param {Name} name @returns {import('./writing/paras.js').Para | undefined} the paragraph, as long as nobody has made it their own */
  ours(name) {
    const { paper } = this;
    if (paper.view !== this.face) return undefined; // opened anew, it is another page's to say, and this one is on its way out
    const para = paper.paras.get(`${paper.page}-${name}`);
    return para && paper.isTheContents(para) && paper.composing !== para.id ? para : undefined;
  }

  /** What is written from the content says what is true now. On its way to something new it does so by itself. */
  renew() {
    if (this.telling || !this.isStory) return;
    for (const [name, kind] of Object.entries(KINDS)) this.paper.sentence(name, this.text(name), kind);
  }

  /** What a sentence says, from what is true for the decision and what is seen of the markets. */
  text(name) {
    if (name === 'stand') return howItStands(this.markets);
    const { gone, decision, market } = this.deciding;
    return gone() ? this.written[name] : story(decision(), market(), this.written)[name];
  }

  /** @param {Name} name @param {string} [text] */
  sentence(name, text = this.text(name)) {
    const isScenery = !this.host.here.areOthers;
    const caret = (where) => {
      const [person] = this.host.others([MARKER[where]]);
      return person && html`<span class="car" contenteditable="false" style="--c:${hue(person.id)}"><span class="tag ${where}">${person.short}</span></span>`;
    };
    let inside = html`${text}`;
    if (isScenery && name === 'why') inside = html`${text}${caret('side')}`;
    if (isScenery && name === 'stand') {
      const title = waiting(this.markets)[0]?.title;
      const at = title ? text.indexOf(title) : -1;
      const marked = () => html`<span class="mk" style="--c:${hue(MARKER.up)}">${title}${caret('up')}</span>`;
      inside = at < 0 ? html`${text}${caret('up')}` : html`${text.slice(0, at)}${marked()}${text.slice(at + title.length)}`;
    }
    return draw(this.host.document, KINDS[name] === 'h2' ? html`<h2>${inside}</h2>` : html`<p>${inside}</p>`);
  }

  block(markets = waiting(this.markets)) {
    return draw(
      this.host.document,
      html`<div class="live" contenteditable="false"><i class="edge"></i><div class="cap">${icon('table')}<span>Launch markets</span><span class="rel"><span class="hun n">100%</span></span><span></span><span class="r n" data-waiting>${notReady(this.markets)}</span></div><div class="hr"></div><div class="body">${markets.map((market) => this.row(market))}</div></div>`,
    );
  }

  row(market) {
    return html`<div class="lr" data-market="${market.id}"><span class="code">${market.id}</span><span class="co">${market.title}</span>${cover(market, LINE)}<span class="n r dim" data-missing>${missingText(market)}</span>${status(market)}</div>`;
  }

  /** Those that wait, and those that have a row already: whoever became ready while the page was open stays. */
  rowsShown() {
    const late = new Set(waiting(this.markets).map((market) => market.id));
    return this.markets.filter(({ id }) => late.has(id) || this.rowOf(id));
  }

  /** The decision stands where it is written, and it is yours. Whoever looks as somebody else sees it, but can't take it. */
  decide() {
    const { host, decision } = this;
    const inARow = (inside) => draw(host.document, html`<div class="decide" contenteditable="false">${inside}</div>`);
    const gone = this.deciding.gone();
    if (gone) return inARow(html`<span class="dim">${gone}</span>`);
    const isMine = this.deciding.isMine();
    const words = moveWords(decision);
    const undo = html`<button class="bt" data-act="undo">Undo</button>`;
    let inside = html`<button class="bt do" data-act="move">${words}</button><button class="bt" data-act="tell">Tell customers week 6</button>`;
    if (decision.state !== 'open') inside = html`<span class="dim">Decided by ${this.deciding.decider()}, ${host.time.said(decision.at ?? 'some time ago')}</span>${isMine && undo}`;
    else if (!isMine) inside = html`<button class="bt off" aria-disabled="true">${words}</button><span class="dim">${host.person(host.who()).short} can see this, but not decide it.</span>`;
    return inARow(inside);
  }

  /** The page as it is when it is opened: only the markets that wait, and everything in its place. */
  reopen() {
    this.telling?.off();
    this.telling = null;
    for (const step of this.coming) step.off();
    this.host.moves.settle(this.column);
    for (const element of all(this.column, '[data-sentence]')) element.style.minHeight = '';
    for (const [name, fresh] of Object.entries(this.makeBlocks())) {
      this.blocks[name].replaceWith(fresh);
      this.blocks[name] = fresh;
    }
    this.face.show();
  }

  // ---------- following ----------

  /** @param {import('../../store/pace.js').Seen} seen */
  seeDecision({ value, moment }) {
    this.decision = value;
    if (moment === 'clear') this.tell();
    if (moment === 'near' && !this.telling && this.stillIn() <= this.T.land.out) this.stepAside();
    if (moment !== 'land') return;
    if (!value || value.state === 'open') this.showDecision(); // whoever takes it back sees at once that it is open
    else this.whenStill(() => this.showDecision());
  }

  /** @param {import('../../store/pace.js').Seen} seen */
  seeMarkets({ value, truth, moment }) {
    this.markets = value;
    if (moment === 'start' || moment === 'clear') return;
    const { moves } = this.host;
    const count = /** @type {HTMLElement} */ (this.blocks.live.querySelector('[data-waiting]'));
    if (moment === 'near') {
      const rows = turning(value, truth).map((market) => this.rowOf(market.id)).filter(Boolean);
      const stand = this.ours('stand');
      return rows.length ? moves.near([...rows.flatMap(wordsOf), count, stand ? this.elementOf(stand) : null]) : undefined;
    }
    const missing = this.rowsShown().some((market) => !this.rowOf(market.id));
    if (missing) this.reshape(() => {}); // taken back after the page was opened anew: the row comes back
    for (const market of value) {
      const row = this.rowOf(market.id);
      if (row) followStock(row, market, moves);
    }
    if (say(count, notReady(value))) moves.turned([count]);
    this.face.still(() => moves.turned(this.say(['stand'])));
    if (this.outdated(STORY).join() === 'why') this.tell(); // what was decided costs something else with another stock
  }

  rowOf(id) {
    return carrying(this.blocks.live, 'market', id);
  }

  /** Where the decision stands: two buttons, or who made it. */
  decided() {
    return this.blocks.decide;
  }

  /** The buttons are about to give way to who decided. */
  stepAside() {
    this.host.moves.near([this.decided()], this.T.land.lower);
  }

  showDecision() {
    if (this.blocks.decide && become(this.decided(), this.decide())) this.host.moves.turned([this.decided()]);
  }

  stillIn() {
    return this.stillAt - this.host.motion.now();
  }

  /** Nothing new comes to stand on a page that is still closing up. @param {() => void} run */
  whenStill(run) {
    const { after } = this.host.motion;
    const left = this.stillIn();
    for (const step of this.coming) step.off();
    this.afterTelling = this.telling ? run : null;
    if (this.telling) return;
    if (left <= 0) return run();
    this.coming = [after(Math.max(0, left - this.T.land.out), () => this.stepAside()), after(left, run)];
  }

  // ---------- the story ----------

  /** @param {import('./writing/paras.js').Para} para */
  elementOf(para) {
    return /** @type {HTMLElement} */ (carrying(this.column, 'para', para.id));
  }

  /**
   * Brings one of its sentences into sight and marks it, and it comes up as if it had just turned. An answer that cites how many
   * units it is about leads to the sentence that says so, and that is not the same one before and after it is decided.
   * @param {string} name @param {string} [field]
   */
  goTo(name, field) {
    const figure = field === 'units' ? () => number(this.decision?.units ?? 0) : null;
    const called = (one) => this.paper.paras.get(`${this.paper.page}-${one}`);
    const para = called((figure && STORY.find((one) => !called(one)?.gone && called(one)?.text.includes(figure()))) ?? name);
    const element = para && !para.gone && this.elementOf(para);
    if (!element) return;
    this.face.cite(para.id, figure);
    for (const offset of [para.text.length, 0]) this.face.hand.caret.inSight({ para, offset }); // all of it, and where it begins if there isn’t room
    this.host.moves.turned([element]);
  }

  /** Sentences that no longer say what is true, unless somebody has made them their own. @param {Name[]} names */
  outdated(names) {
    return names.filter((name) => this.ours(name) && this.ours(name).text !== this.text(name));
  }

  /** They say what is true now. @param {Name[]} names @returns {HTMLElement[]} those that said something else */
  say(names) {
    return this.outdated(names).map((name) => this.face.elementFor(this.paper.sentence(name, this.text(name), KINDS[name])));
  }

  /** They change as one, in one dip. A shorter text closes the page up in the same moment; a longer one gets its room first. */
  tell() {
    if (this.telling) return; // one is on its way already, and will say what is true by then
    const names = this.outdated(STORY);
    if (!names.length) return;
    const old = names.map((name) => this.elementOf(this.ours(name)));
    const { room, out } = this.T.word;
    const { after } = this.host.motion;
    const longer = names.map((name, i) => ({ element: old[i], height: this.heightOf(name) })).filter(({ element, height }) => height > element.offsetHeight + 1);
    if (longer.length) this.reshape(() => longer.forEach(({ element, height }) => (element.style.minHeight = `${height}px`)));
    const change = () => {
      this.telling = null;
      this.reshape(() => {
        this.say(STORY);
        old.forEach((element) => (element.style.minHeight = ''));
      });
      old.forEach((element) => this.host.moves.rise(element));
      if (this.afterTelling) this.whenStill(this.afterTelling);
    };
    this.telling = after(longer.length ? room : 0, () => {
      old.forEach((element) => this.host.moves.dip(element));
      this.telling = after(out, change);
    });
  }

  /** How much room the new sentence will need. @param {Name} name */
  heightOf(name) {
    const fresh = this.sentence(name);
    fresh.style.cssText = 'position:absolute;visibility:hidden;left:0;right:0';
    this.column.appendChild(fresh);
    const height = fresh.offsetHeight;
    fresh.remove();
    return height;
  }

  /** One movement: the page takes its new length, and everything follows once, around the line you are on. @param {() => void} change @param {(spot: any) => any} [moved] */
  reshape(change, moved) {
    if (this.isNew) return change();
    const { rows } = this.host.moves;
    const block = this.blocks.live;
    const before = block?.offsetHeight;
    this.stillAt = this.host.motion.now() + this.T.closed;
    const parts = { box: this.column, rows: '[data-para], .choice, .live, .decide', key: ({ dataset, className }) => dataset.para ?? `${className} ${dataset.choice}` };
    const all = () => {
      change();
      if (block) this.addRows();
    };
    rows.shift(parts, () => this.face.still(all, moved), { name: 'page' });
    this.face.cursors?.follow();
    if (block) this.stretch(block, before);
  }

  /** Rows that should be there and aren't. */
  addRows() {
    const shown = this.rowsShown();
    if (shown.every((market) => this.rowOf(market.id))) return;
    const body = this.blocks.live.querySelector('.body');
    const list = { box: body, rows: '.lr', key: (row) => row.dataset.market };
    this.host.moves.rows.shift(list, () => body.replaceChildren(...shown.map((market) => this.rowOf(market.id) ?? draw(this.host.document, this.row(market)))));
  }

  /** The edge of the block follows its height without being laid out for every picture. */
  stretch(block, before) {
    const now = block.offsetHeight;
    if (!before || now === before) return;
    const edge = block.querySelector('.edge');
    const { motion } = this.host;
    this.edge ??= motion.value(1, (part) => (edge.style.transform = part === 1 ? '' : `scaleY(${part.toFixed(4)})`), 0.0008);
    this.edge.set((before * this.edge.now) / now).to(1, { rest: this.T.rest.up });
  }

  // ---------- deciding ----------

  click(event) {
    this.face.cite(null);
    const button = event.target.closest('button');
    if (!button || !this.host.press.counts(event, button)) return;
    const { act, keep } = button.dataset;
    if (keep) return this.face.choose(button);
    if (act === 'move' || act === 'tell') {
      this.stepBack(button);
      this.deciding[act](button);
    }
    if (act === 'undo' && this.decision.state === 'moved') this.takeBack();
    else if (act === 'undo') this.deciding.untell();
  }

  /** The last thing done is undone; an older move is taken back as a change of its own. */
  takeBack() {
    if (this.host.lastDone()?.label === moveWords(this.decision)) this.host.undo();
    else this.deciding.moveBack();
  }

  /** The choice that isn't taken steps back as the other one is made. @param {HTMLElement} taken */
  stepBack(taken) {
    const { low, out, in: up } = this.T.word;
    for (const button of all(taken.parentElement, 'button')) {
      if (button === taken) continue;
      button.classList.add('passed');
      this.host.moves.fade(button, null, low, out + up);
    }
  }
}
