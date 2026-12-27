import { changes, isEnd, narrowed } from './merge.js';
import { inOrder } from './places.js';
import { asDone, comeIn, edit, hasPart, isBack, isLeftWhole, isSeen, leaveWhole, letGo, makeRoom, parts, plain, wordsOf } from './whose.js';

/**
 * What this person has written, step by step, so it can be taken back. Only their own letters go, and never anybody else's:
 * whose each letter is, is remembered as it comes (whose.js), in this window and for as long as it is open.
 *
 * What somebody else has changed the words of is no longer only mine. It is left alone, and the first ⌘Z says so.
 *
 * @typedef {import('./paras.js').Para} Para
 * @typedef {object} Step
 * @property {number[]} turns when it was taken back, done again, taken back again …
 * @property {boolean} isTyping
 * @property {boolean} hasWords and not only spaces
 * @property {number} at
 * @property {Set<string>} paras the paragraphs it was done in
 * @property {Map<string, { was: boolean, is: boolean, text: string, into?: string }>} gones those that came or went with it, what they said then, and where their words went
 * @property {{ id: string, isSame: boolean } | null} shared somebody else has changed it too, or written the same
 * @property {boolean} [isTold]
 * @property {string[]} put lines that were only put in, and hold nothing that stood here before
 * @typedef {{ spot?: { para: Para, offset: number }, why?: Step['shared'] }} Turned where the caret goes, or why nothing was done
 */

const PAUSE = 1000; // ms; letters written with less between them are one step
const MOST = 200;

/** What stands there. @param {{ text: string, gone: boolean } | undefined} one */
const says = (one) => (one && !one.gone ? one.text : '');

/** Whether something that stood there no longer does. @param {{ text: string, gone: boolean } | undefined} was @param {{ text: string, gone: boolean }} now */
function isLess(was, now) {
  if (!was || was.gone || now.gone) return Boolean(was && !was.gone);
  const { at, end } = narrowed({ at: 0, end: was.text.length, text: now.text }, was.text);
  return end > at;
}

export class History {
  /** @param {import('./paper.js').Paper} paper @param {() => number} now */
  constructor(paper, now) {
    this.paper = paper;
    this.now = now;
    /** @type {Step[]} */
    this.done = [];
    /** @type {Step[]} */
    this.undone = [];
    /** What the letter being put together belongs to, from its first key to its last. @type {Step | null} */
    this.letter = null;
    /** Goes up each time something is sent. */
    this.moment = 1;
    /** Whose the letters are, for the paragraphs I have done something in. @type {Map<string, import('./whose.js').Run[]>} */
    this.runs = new Map();
    /** Paragraphs my words were given when we clashed: which it was, and what was saved then. They last for as long as they say something else. @type {Map<string, { of: string, saved: import('./whose.js').Run[], isAway: boolean }>} */
    this.copies = new Map();
    paper.history = this;
  }

  /** @param {string} id @param {string} text what it says now. If what is remembered says something else, it is let go of, and nothing is taken back on a guess */
  runsOf(id, text) {
    const known = this.runs.get(id);
    if (known && wordsOf(known) === text) return known;
    this.runs.set(id, plain(text));
    return this.runs.get(id);
  }

  states() {
    return new Map([...this.paper.paras.values()].map(({ id, text, gone }) => [id, { text, gone }]));
  }

  // ---------- what I do ----------

  /**
   * What has changed since then, by one stroke. What lost something, and what it went into, is tied. Lines that are only put in take
   * nothing from anybody, however few of them are saved, so a long paste may get through in parts, and be taken back in parts. But
   * where something is tied already, the words that are put in may have been cut a moment ago. When it is only turned, it can be seen.
   * @param {ReturnType<History['states']>} before @param {string[]} [put] lines that were only put in @param {boolean} [isTurn] taken back, or done again
   */
  since(before, put = [], isTurn = false) {
    const { paper } = this;
    const did = [...this.states()].filter(([id, { text, gone }]) => text !== (before.get(id)?.text ?? '') || gone !== (before.get(id)?.gone ?? true));
    const all = did.map(([id]) => paper.paras.get(id));
    const isTied = all.some(({ tie }) => tie);
    const unsaved = paper.unsaved();
    const isMissing = (words) => /\S/.test(words) && unsaved.some((para) => says(para.base).includes(words) && !says(para).includes(words));
    const paras = all.filter(({ id, text }) => !put.includes(id) || (isTurn ? isMissing(text) : isTied));
    // a paste is taken back, and then the cut before it: what goes there, and isn't saved yet, comes back here
    const isHere = (words) => /\S/.test(words) && paras.some((para) => says(para).includes(words) && !says(before.get(para.id)).includes(words));
    const from = unsaved.filter((para) => para.gone && !para.tie && !all.includes(para) && isHere(para.base.text));
    if (from.length || (paras.length > 1 && (isTied || did.some(([id, now]) => isLess(before.get(id), now))))) {
      paper.tie([...paras, ...from]);
      paper.keep(); // the draft was written while it was being done, and didn't know yet
    }
    return did;
  }

  /**
   * Does something, and remembers what it did.
   * @template R @param {boolean} isTyping one letter after another becomes one step @param {() => R} run
   * @param {{ para: Para, offset: number } | null} [caret] where it is afterwards, if `run` doesn't say @returns {R}
   */
  step(isTyping, run, caret = null) {
    const before = this.states();
    const result = run();
    const { para: at, offset, put = [] } = /** @type {any} */ (result)?.para ? /** @type {any} */ (result) : (caret ?? {});
    const did = this.since(before, put);
    if (!did.length) return result;
    this.undone.length = 0;
    const all = did.map(([id, now]) => {
      const was = before.get(id) ?? { text: '', gone: true };
      return { id, now, was, hunk: was.text === now.text ? null : asDone(was.text, now.text, at?.id === id ? offset : undefined) };
    });
    const step = (isTyping && this.goesOn(all)) || this.begin(isTyping);
    if (this.paper.composing) this.letter = step;
    step.at = this.now();
    step.put.push(...put);
    step.hasWords ||= all.some(({ hunk }) => /\S/.test(hunk?.text ?? ''));
    for (const { id, now: { text, gone }, was, hunk } of all) {
      if (was.text === this.paper.paras.get(id).base.text) this.tidy(id);
      const runs = this.runsOf(id, was.text);
      if (hunk) edit(runs, hunk, step, this.moment);
      step.paras.add(id);
      if (gone !== was.gone) step.gones.set(id, { was: step.gones.get(id)?.was ?? was.gone, is: gone, text, into: this.paper.paras.get(id).into });
    }
    return result;
  }

  /** Making room across paragraphs is already part of the letter. The page must still be free to redraw then.
   * @param {() => void} clear
   */
  beginLetter(clear) {
    const previous = this.done.at(-1);
    clear();
    const step = this.done.at(-1);
    this.letter = step && step !== previous ? step : null;
  }

  /** The last step, if this belongs to it. A new sentence is a new one. ´ and then e are one letter, however long it takes. @returns {Step | null} */
  goesOn([{ id, was, hunk }, ...others]) {
    const last = this.done.at(-1);
    if (others.length || !last) return null;
    if (last === this.letter && this.paper.composing === id) return last;
    if (!last.isTyping || !last.paras.has(id)) return null;
    if (this.now() - last.at >= PAUSE) return null;
    const [before, put] = hunk ? [was.text.slice(0, hunk.at) + /^\s*/.exec(hunk.text)[0], hunk.text.trim()] : ['', ''];
    return put && last.hasWords && /\s$/.test(before) && isEnd(before.trimEnd()) ? null : last;
  }

  begin(isTyping) {
    /** @type {Step} */
    const step = { turns: [], isTyping, hasWords: false, at: 0, paras: new Set(), gones: new Map(), shared: null, put: [] };
    this.done.push(step);
    if (this.done.length > MOST) this.done.shift();
    return step;
  }

  /** It is on its way to be saved, as it is now. */
  sent() {
    this.moment += 1;
  }

  /** All of this one is saved, so what isn't seen in it, and can't be brought back any more, is let go of. @param {string} id */
  tidy(id) {
    const canTurn = new Set([...this.done, ...this.undone]);
    const isOver = ({ by, gone }) => (isBack(by) && !canTurn.has(by)) || [...gone.keys()].some((step) => !isBack(step) && (step === by || !canTurn.has(step)));
    const left = (this.runs.get(id) ?? []).filter((run) => isSeen(run) || (run.text && !isOver(run)));
    for (const run of left) Object.assign(run, { came: 0, gone: new Map([...run.gone.keys()].map((step) => [step, 0])) });
    if (this.runs.has(id)) this.runs.set(id, left);
    this.sent();
  }

  // ---------- what others do ----------

  /** Their words are about to come into a paragraph. @param {Para} para as it still is @param {import('./merge.js').Hunk[]} hunks */
  theirs({ id, text }, hunks) {
    if (this.runs.has(id)) for (const step of comeIn(this.runsOf(id, text), hunks, text)) step.shared ??= { id, isSame: false };
  }

  /**
   * Somebody was asked, and chose their own words over what stood in a field of the page. All that stands there is theirs now, also
   * where they use the same words as I did. It can't be seen from the letters, so their desk has said so. @param {string} id
   */
  chosen(id) {
    for (const step of [...this.done, ...this.undone]) if (hasPart(this.runs.get(id) ?? [], step)) step.shared ??= { id, isSame: false };
  }

  /** They have done the very same as I have. What we both put there is ours together. @param {Para} para @param {import('./merge.js').Hunk[]} hunks mine, where they stand in the text */
  same({ id, text }, hunks) {
    const runs = this.runs.has(id) ? this.runsOf(id, text) : [];
    let at = 0;
    for (const run of runs.filter((one) => isSeen(one))) {
      const [from, to] = [at, (at += run.text.length)];
      if (run.by && hunks.some((hunk) => hunk.at < to && from < hunk.at + hunk.text.length)) run.by.shared ??= { id, isSame: true };
    }
  }

  /**
   * We have clashed. What I have done since `base` goes on in a paragraph of its own. In the old one theirs stand, and what I
   * did there before that is still mine, but not in a sentence they have changed or ended.
   * @param {Para} para with my words still in it @param {Para} mine @param {string} base @param {string} theirs
   */
  parted(para, mine, base, theirs) {
    if (!this.runs.has(para.id)) return;
    const runs = this.runsOf(para.id, para.text);
    let moment = this.moment;
    while (moment && wordsOf(runs, moment) !== base) moment -= 1;
    // if it can't be found again, nothing in the old one is taken back on a guess
    const { saved: old, mine: rest } = moment ? parts(runs, moment) : { saved: plain(base), mine: runs };
    letGo(old, para.text);
    this.copies.set(mine.id, { of: para.id, saved: old.filter((run) => isSeen(run)).map((run) => ({ ...run })), isAway: false });
    this.runs.set(mine.id, rest);
    this.runs.set(para.id, old);
    for (const step of comeIn(old, changes(base, theirs), base)) step.shared ??= { id: para.id, isSame: false };
    for (const { gones, paras } of [...this.done, ...this.undone]) {
      if (paras.has(para.id)) paras.add(mine.id);
      if (!gones.has(para.id)) continue;
      gones.set(mine.id, gones.get(para.id));
      gones.delete(para.id);
    }
    const all = [...this.runs.values()].flat();
    const isOnlyPut = (step) => [...step.gones.keys()].every((id) => this.copies.has(id)) && !all.some(({ by, gone }) => by !== step && gone.has(step));
    leaveWhole(old, base, theirs, isOnlyPut);
  }

  // ---------- taking back ----------

  undo() {
    return this.turn(true);
  }

  redo() {
    return this.turn(false);
  }

  /** @param {boolean} isUndo @returns {Turned} */
  turn(isUndo) {
    const [from, to] = isUndo ? [this.done, this.undone] : [this.undone, this.done];
    let hasTold = false;
    while (from.length) {
      const step = from.at(-1);
      const can = step.shared ? 'shared' : this.can(step, isUndo);
      if (can === 'shared' && !step.isTold && !hasTold && this.isStanding(step)) {
        step.isTold = true;
        return { why: step.shared };
      }
      from.pop();
      hasTold ||= Boolean(step.isTold);
      if (can !== 'yes') continue; // it stays as it is
      const before = this.states();
      const spot = this.does(step, isUndo);
      this.since(before, step.put, true);
      this.paper.loosen(); // a line that was joined to another by mistake has nothing to do with it any more
      step.isTyping = false;
      to.push(step);
      this.paper.changed();
      return { spot };
    }
    return {};
  }

  /** @param {Step} step */
  isStanding(step) {
    const isShown = (id) => !this.paper.paras.get(id).gone;
    return [...step.gones.keys()].some(isShown) || [...this.runs].some(([id, runs]) => isShown(id) && runs.some((run) => isSeen(run) && hasPart([run], step)));
  }

  /** @param {Step} step @param {boolean} isUndo @returns {'yes' | 'shared' | 'unseen'} */
  can(step, isUndo) {
    for (const [id, { was, is, text }] of step.gones) {
      const para = this.paper.paras.get(id);
      if (para.type === 'page') continue;
      const [now, next] = isUndo ? [is, was] : [was, is];
      const isAsLeft = para.gone === now || this.copies.get(id)?.isAway;
      const isWrittenIn = next && !(isUndo && was) && para.text !== text; // it would take their words with it
      if (isAsLeft && !isWrittenIn) continue;
      step.shared = { id, isSame: false };
      return 'shared';
    }
    step.turns.push(this.moment);
    const all = [...this.runs].filter(([, runs]) => hasPart(runs, step)).map(([id, runs]) => {
      const { gone, type, text } = this.paper.paras.get(id);
      const isShown = !gone || type === 'page' || step.gones.has(id) || (this.copies.get(id)?.isAway && !this.isEmpty(id));
      return { id, isShown, isChanged: wordsOf(runs) !== text, more: wordsOf(runs).length - text.length };
    });
    // words I moved must not go from a line that is seen into one that somebody has taken away
    const lost = all.find(({ isShown, more }) => !isShown && more > 0);
    const isMoved = lost && all.some(({ isShown, more }) => isShown && more < 0);
    const isLine = [...step.gones.keys()].some((id) => this.paper.paras.get(id).type !== 'page'); // a field of the page comes and goes with its words
    if (!isMoved && (isLine || all.some(({ isShown, isChanged }) => isShown && isChanged))) return 'yes';
    step.turns.pop();
    const id = isMoved ? lost.id : [...this.runs.keys()].find((one) => isLeftWhole(this.runs.get(one), step));
    if (!id) return 'unseen';
    step.shared = { id, isSame: false };
    return 'shared';
  }

  /** @param {Step} step already marked @param {boolean} isUndo @returns {{ para: Para, offset: number }} the end of what changed, or of what stands above it */
  does(step, isUndo) {
    const { paras } = this.paper;
    let spot = null;
    let touched = null;
    for (const [id, runs] of this.runs) {
      const para = paras.get(id);
      if (!hasPart(runs, step)) continue;
      makeRoom(runs, step);
      const text = wordsOf(runs);
      if (text === para.text) continue;
      const hunks = changes(para.text, text);
      const { at, text: put } = hunks.at(-1);
      const before = hunks.slice(0, -1).reduce((sum, hunk) => sum + hunk.text.length - (hunk.end - hunk.at), 0);
      para.text = text;
      if (para.type === 'page') para.gone = !text && id !== 'title';
      [spot, touched] = [{ para, offset: at + before + put.length }, para];
    }
    for (const [id, { was, is, into }] of step.gones) {
      const para = paras.get(id);
      if (para.type === 'page') continue;
      const isGoing = isUndo ? was && !para.text : is; // one I made goes again, unless somebody has written in it since
      para.gone = isUndo && !was ? false : isGoing;
      para.into = para.gone ? into : '';
      touched = para;
      if (!para.gone) spot ??= { para, offset: para.text.length };
    }
    for (const [id, copy] of this.copies) if (hasPart(this.runs.get(id), step)) this.follow(paras.get(id), copy);
    if (spot && !spot.para.gone) return spot;
    const shown = this.paper.shown();
    const above = shown.filter((one) => inOrder(one, touched) < 0).at(-1) ?? shown[0];
    return { para: above, offset: above.text.length };
  }

  /** Whether the paragraph my words were given only says what was saved in the other one. @param {string} id */
  isEmpty(id) {
    return wordsOf(this.runs.get(id)) === wordsOf(this.copies.get(id).saved);
  }

  /** @param {Para} para one my words were given */
  follow(para, copy) {
    if (this.isEmpty(para.id) && !this.paper.paras.get(copy.of).gone) para.gone = copy.isAway = true;
    else if (copy.isAway) para.gone = copy.isAway = false;
  }
}
