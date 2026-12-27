import { apply, bring, changes } from './merge.js';
import { bundlesOf, isChanged, NEW } from './paras.js';
import { There } from './there.js';
import { Tries } from './tries.js';

/**
 * How what one person has written becomes what everybody has.
 *
 * Each paragraph is a document of its own. When somebody else's words come, `base` says what each of the two has done, and
 * both are done (see merge.js). If they touch, both versions are kept, as two paragraphs, and saved like that at once:
 * nothing hangs on one browser while a person thinks. So no letter is ever only in a place where it can be lost:
 *
 *   on the screen ── every letter ──► a draft in this browser ── when the hand rests ──► the store ──► everybody
 *
 * A draft is kept until the store has said yes to all of it. One save is on its way at a time, and what is written meanwhile
 * goes with the next; what goes when something has been refused, tries.js says. What is tied (see paras.js) goes in one save, or
 * waits, all of it. A page that opens may find several saves from before, one for each window that is gone. It waits for them all.
 *
 * It knows nothing of the screen. Whoever shows it hears of it through `view`.
 *
 * @typedef {import('./paras.js').Para} Para
 * @typedef {import('./paras.js').Base} Base
 * @typedef {{ id: string, said: Map<string, Omit<Base, 'rev'>> }} Sent a change on its way, and what each paragraph says in it
 *
 * @typedef {object} View
 * @property {(para: Para, hunks: import('./merge.js').Hunk[]) => void} theirs somebody else's words have come into this one
 * @property {() => void} redraw paragraphs have come or gone
 * @property {(mine: Para, theirs: Para) => void} parted two versions: mine goes on in a paragraph of its own
 * @property {(para: Para, isMine?: boolean) => void} cameBack I took it away, and somebody had written in it. Or `isMine`: they emptied it while I wrote in it
 * @property {() => void} read whatever has come to stand on the page, by whatever helper, and nobody has told of
 * @property {(why: import('./history.js').Step['shared']) => void} explain why ⌘Z left something alone, until something else is done
 * @property {() => void} status
 */

/** ms */
const REST = 400;
const LATEST = 1000;

/** Saved, and its version not yet heard. */
const SAVED = 'saved';

/** Two fields of one page can be saved in one go only if they were seen in the same version. @param {Para[]} paras */
const isOneVersion = (paras) => new Set(paras.filter(({ type }) => type === 'page').map(({ base }) => base.rev)).size < 2;

/** @type {View} */
const nobody = { theirs() {}, redraw() {}, parted() {}, cameBack() {}, read() {}, explain() {}, status() {} };

export class Paper extends There {
  /**
   * @param {object} given
   * @param {string} given.page its id
   * @param {string} given.title for the list of what has been done
   * @param {import('../../../store/contract.js').Store} given.store
   * @param {(type: string) => any[]} given.all what is true now
   * @param {Window} given.window
   * @param {import('../../../store/drafts.js').Drafts} given.drafts
   */
  constructor({ page, title, store, all, window, drafts }) {
    super(page, all);
    Object.assign(this, { title, store, window, drafts });
    this.view = this.away = { ...nobody };
    /** What is on its way. @type {Sent[]} */
    this.sent = [];
    /** The paragraphs that something is on its way over, also from another window. Nobody knows yet what they will say. @type {Set<string>} */
    this.unsure = new Set();
    this.tries = new Tries();
    this.wasTaken = false;
    /** Remembers whose the words are, if somebody writes here. @type {import('./history.js').History | null} */
    this.history = null;
    /** The paragraph where a letter is being put together, of several keys. Nothing may disturb it. @type {string | null} */
    this.composing = null;
    this.unsavedSince = 0;
  }

  /** From now on it follows the store, also while no window shows it: what has been written is still on its way. */
  open() {
    if (this.wasOnline !== undefined) return;
    this.wasOnline = this.isOnline;
    const see = () => this.see();
    this.store.watch({ type: 'passage' }, see);
    for (const type of ['page', 'file']) this.store.watch({ type, id: this.page }, see);
    this.store.watch({ type: 'change' }, see);
    this.drafts.find((draft) => this.restore(draft));
  }

  get isOnline() {
    return this.store.state !== 'offline' && this.store.state !== 'stuck';
  }

  get isSaved() {
    return !this.sent.length && !this.unsaved().length;
  }

  /** @param {string} id of a paragraph */
  isOnItsWay(id) {
    return this.sent.some(({ said }) => said.has(id));
  }

  /**
   * In a word: `saved`, `saving`, `kept` here for lack of a net, `locked` out since the sign-in has ended, `loose` when this
   * browser has no room to keep it either, `refused`, or `taken` when the page itself is gone, whatever has been saved on it.
   */
  get status() {
    if (this.isTaken && (this.isSaved || this.isKept)) return 'taken';
    if (this.isSaved) return 'saved';
    if (this.trouble) return 'refused';
    if (this.wasOnline) return 'saving';
    if (!this.isKept) return 'loose';
    return this.store.state === 'stuck' ? 'locked' : 'kept';
  }

  /** Why something here can't be saved, in words, while it is so. */
  get trouble() {
    return this.tries.trouble(this.unsaved());
  }

  /** Something here has changed: it is safe in this browser at once, and saved when the hand rests. */
  changed() {
    this.keep();
    this.unsavedSince ||= this.now;
    this.later(Math.min(REST, Math.max(0, this.unsavedSince + LATEST - this.now)));
    this.view.status();
  }

  get now() {
    return this.window.performance.now();
  }

  later(ms) {
    this.window.clearTimeout(this.timer);
    this.timer = this.window.setTimeout(() => this.save(), ms);
  }

  /** The next save, as soon as there is something that may go. */
  goOn() {
    const ms = this.tries.wait(this.ready(), this.now);
    if (ms < Infinity) this.later(ms);
  }

  keep() {
    // also what has changed since it was sent: a line that was on its way, and has been taken back
    const isAsSent = ({ id, text, gone, place }) => this.sent.every(({ said }) => !said.has(id) || (said.get(id).text === text && said.get(id).gone === gone && said.get(id).place === place));
    const paras = [...this.paras.values()].filter((para) => isChanged(para) || !isAsSent(para)).map((para) => (this.isTheContents(para) ? { ...para, isTheContents: true } : para));
    const sent = this.sent.map(({ id, said }) => ({ id, said: [...said] }));
    this.isKept = this.drafts.write(paras.length || sent.length ? { paras, sent } : null);
  }

  /**
   * What there is to save, less what another window has on its way: over that, it would be written blindly. And a page that is gone
   * has no title to save. What is tied to one that waits, waits with it.
   */
  ready() {
    if (!this.hasStood) return []; // a new page may still be refused, and its words would have nowhere to go
    const hasPage = Boolean(this.own('page'));
    const canGo = ({ id, type }) => !this.unsure.has(id) && (hasPage || type === 'passage');
    return bundlesOf(this.unsaved()).filter((bundle) => bundle.every(canGo) && isOneVersion(bundle)).flat();
  }

  /** @param {boolean} [now] also in the middle of a letter that is being put together: the page may be about to go */
  save(now = false) {
    this.window.clearTimeout(this.timer);
    if (this.composing && !now) return;
    this.view.read();
    if (this.sent.length || !this.wasOnline) return;
    const next = this.tries.next(this.ready(), this.now);
    if (!next.length) return this.goOn();
    const own = next.find(({ type }) => type === 'page');
    const paras = bundlesOf(next).filter((bundle) => !own || isOneVersion([own, ...bundle])).flat();
    this.unsavedSince = 0;
    // noted before it is handed over: the store shows it back at once, and that is not a yes
    const one = { id: '', said: new Map(paras.map((para) => [para.id, { text: para.text, gone: para.gone, place: para.place, isGivenBack: this.isTheContents(para) }])) };
    this.sent = [one];
    this.history?.sent();
    try {
      const made = this.store.commit({ label: `Write in ${this.title}`, edits: this.edits(paras) });
      one.id = made.id;
      this.keep();
      made.done.then(() => this.landed(one, true), (no) => this.landed(one, false, no));
      this.view.status();
    } catch (fault) {
      this.landed(one, false, { say: fault.message }); // it has gone nowhere, and is tried again
    }
  }

  /** @param {Para[]} paras @returns {import('../../../store/contract.js').Edit[]} */
  edits(paras) {
    const fields = Object.fromEntries(paras.filter((para) => para.type === 'page').map((para) => [para.field, para.text]));
    const passages = paras.filter((para) => para.type === 'passage').map((para) => {
      const { place, kind, text, gone, into, base } = para;
      const from = (gone && into) || para.from;
      const { page } = this;
      const edit = (set) => ({ type: 'passage', id: this.idOf(para.id), rev: base.rev, set: { page, ...set } });
      if (this.isTheContents(para)) return edit({ from: '', text, gone: true });
      // new, or somebody has taken it away and it is brought back: then there may be nothing left of it there
      if (base.rev === NEW || base.isGivenBack || base.gone) return edit({ place, kind, from, text, gone });
      // the page, the words and whether they stand are said together, also when only one of them is new: whoever takes a paragraph
      // away is told if there are other words in it by now, and whoever writes in it is told if it has been taken away or moved
      const isWritten = text !== base.text || gone !== base.gone;
      return edit({ ...(place !== base.place && { place }), ...(isWritten && { text, gone }), ...(gone && into && { from }) });
    });
    const own = paras.find((para) => para.type === 'page');
    return [...(own ? [{ type: 'page', id: this.page, rev: own.base.rev, set: fields }] : []), ...passages];
  }

  /** The store has answered. @param {Sent} one @param {boolean} yes @param {{ code?: string, say?: string }} [no] */
  landed(one, yes, no) {
    const { said, id: made } = one;
    if (!yes && made) this.store.seen(made); // the words are in the draft, and are sent again from there
    this.sent = this.sent.filter((other) => other !== one);
    for (const [id, words] of yes ? said : []) {
      const para = this.paras.get(id);
      para.base = { ...words, text: words.isGivenBack ? this.content.get(id) : words.text, rev: SAVED };
      this.tries.free([para]);
    }
    if (!yes) this.tries.refuse([...said].map(([id, { text }]) => ({ id, text, tie: this.paras.get(id).tie })), no, this.now);
    this.see();
    this.keep();
    this.goOn();
    this.view.status();
  }

  // ---------- what others do ----------

  /** The store has something new, or the net has gone or come. */
  see() {
    if (this.isOnline && !this.wasOnline) this.later(0);
    this.wasOnline = this.isOnline;
    if (!this.composing) this.view.read(); // before anything is drawn over it
    let isRedrawn = false;
    let isNews = false;
    const docs = this.look();
    const unsure = new Set(docs.filter(({ rev }) => rev === undefined).map(({ id }) => id));
    const isKnown = [...this.unsure].some((id) => !unsure.has(id)); // something here may have waited for it
    this.unsure = unsure;
    let isFree = this.wasTaken && !this.isTaken; // what stood in the way of a save may be gone
    this.wasTaken = this.isTaken;
    for (const doc of docs) {
      // what is on its way lies over what the store shows, so what others have done can't be seen before it has landed
      if (this.isOnItsWay(doc.id) || this.composing === doc.id) continue;
      const para = this.paras.get(doc.id);
      if (para && unsure.has(doc.id) && isChanged(para)) continue; // it may be refused, and then what I have here is all there is
      if (para?.base.rev !== doc.rev) {
        isNews = true;
        isFree = this.tries.free(this.tiedTo(para)) || isFree;
      }
      const into = doc.gone && this.paras.get(doc.from)?.type === 'page' ? doc.from : '';
      if (into && !para?.base.gone) this.history?.chosen(into);
      if (para) isRedrawn = this.meet(para, doc) || isRedrawn;
      else {
        const { id, kind, from: over, ...base } = doc;
        const from = into ? '' : over;
        const { text, gone, place } = base;
        this.add({ id, kind, from, text, gone, place, base });
        isRedrawn ||= !gone;
      }
    }
    if (isRedrawn) this.view.redraw();
    this.loosen();
    if (isNews && !this.sent.length) this.keep(); // the draft says what the words now come from, and there may be nothing left to keep
    if (isKnown || isFree) this.goOn();
    this.view.status();
  }

  /**
   * Somebody else's version of a paragraph comes in under what is written here.
   * @param {Para} para @param {Base} there @returns {boolean} whether something has come or gone
   */
  meet(para, there) {
    const { base } = para;
    const { text, gone, place, rev, isGivenBack = false } = there;
    if (rev === base.rev && text === base.text && gone === base.gone && place === base.place) return false;
    const wasGone = para.gone;
    const isBack = wasGone && base.gone && !gone; // it was away for everybody, and what it says here is nothing anybody has
    if (isGivenBack) return this.giveBack(para, there);
    const isTheContents = this.isTheContents(para); // nobody here has written it, so it gives way to whatever somebody there has done
    const isWritten = !wasGone && para.text !== base.text && !isTheContents; // what we have both taken away stays away, whatever it says here
    const isNewWords = text !== base.text;
    if (para.place === base.place) para.place = place;
    if (gone !== base.gone) para.gone = gone && !isWritten; // taken away while I write in it: it stays
    else if (para.gone && !base.gone && isNewWords) para.gone = false; // I took it away, and there are words in it I hadn't seen
    para.base = { text, gone, place, rev };
    if (isBack) this.showTheirs(para, text);
    else if (isNewWords) this.join(para, base.text, text, isTheContents || wasGone); // what I took away gives way too
    if (wasGone && !para.gone && !gone && !base.gone) this.view.cameBack(para);
    return wasGone !== para.gone;
  }

  /** Somebody has taken back what they wrote in a sentence of the content. If I have written in it, mine stands over it now. @param {Para} para @param {Base} there @returns {boolean} */
  giveBack(para, there) {
    const { gone, base } = para;
    const isMine = this.unsaved().includes(para) && !this.isTheContents(para);
    para.base = { ...there };
    if (isMine) {
      const { clash, hunks } = bring(base.text, there.text, para.text);
      if (!clash) this.takeIn(para, hunks); // theirs go, and mine stand
      return false;
    }
    para.gone = false;
    if (para.text !== there.text) this.showTheirs(para, there.text);
    return gone;
  }

  /** @param {Para} para @param {string} base @param {string} theirs @param {boolean} [givesWay] nobody's words stand here, or words that nobody wants any more */
  join(para, base, theirs, givesWay = false) {
    const { clash, hunks, both } = bring(base, theirs, para.text);
    if (!clash) {
      if (both.length) this.history?.same(para, both);
      this.takeIn(para, hunks);
    } else if (!para.text || givesWay) this.showTheirs(para, theirs);
    else if (theirs) this.part(para, base, theirs);
    else if (base) this.view.cameBack(para, true); // they have emptied what I am writing in: my words stand
  }

  showTheirs(para, theirs) {
    this.takeIn(para, changes(para.text, theirs));
  }

  /** @param {Para} para @param {import('./merge.js').Hunk[]} hunks somebody else's, in the words as they stand here */
  takeIn(para, hunks) {
    if (!hunks.length) return;
    this.history?.theirs(para, hunks);
    para.text = apply(para.text, hunks);
    this.view.theirs(para, hunks);
  }

  /** We have both changed the same words. Mine go on in a paragraph of their own, and theirs stand where they are saved. @param {Para} para @param {string} base @param {string} theirs */
  part(para, base, theirs) {
    for (const one of this.paras.values()) if (one.into === para.id) one.into = ''; // what I chose didn't come to stand there, and I am asked again
    const side = para.type === 'page' ? 1 : -1;
    const [mine] = this.insert(para, [para.text], para.kind === 'h2' ? 'h2' : 'p', side);
    mine.tie = para.tie; // the words that were joined to it have gone on in there
    this.history?.parted(para, mine, base, theirs);
    para.text = theirs;
    para.gone = para.base.gone; // if they took it away after they wrote in it, it stays away
    this.view.parted(mine, para);
    this.changed();
  }

  // ---------- after a reload ----------

  /** What a window that is gone had not got a yes to. @param {import('../../../store/drafts.js').Draft} draft */
  restore({ paras, sent }) {
    const saves = sent.map(({ id, said }) => ({ id, said: new Map(said) }));
    this.sent.push(...saves);
    for (const { isTheContents, ...old } of paras) {
      if (isTheContents && this.content.has(old.id)) {
        // it said what the content said then, and says what the content says now
        const text = this.content.get(old.id);
        Object.assign(old, { text, base: { ...old.base, ...(old.base.text === old.text && { text }) } });
      }
      const here = this.paras.get(old.id);
      if (here && this.unsaved().includes(here)) {
        this.putBeside(here, old);
        continue;
      }
      const there = here?.base;
      this.paras.set(old.id, { ...old, base: { ...old.base } });
      // a sentence that only the content has written is nobody's words, and mine stand over it
      if (there && there.rev !== NEW && there.rev !== undefined && !this.isOnItsWay(old.id)) this.meet(this.paras.get(old.id), there);
    }
    for (const { said } of saves) for (const [id, words] of said) if (!this.paras.has(id)) this.add({ id, place: words.place, ...words, base: { ...words, rev: NEW } });
    for (const one of saves) this.waitFor(one);
    this.changed();
    this.view.redraw();
    this.see(); // what it was written in may be gone by now
  }

  /**
   * Something has been done to this one already, here or in another window that is gone. Both are mine. One that I took away here
   * comes back if I wrote in it there: those words may be nowhere else. @param {Para} here @param {Para} old
   */
  putBeside(here, old) {
    const { clash, hunks } = bring(old.base.text, old.text, here.text);
    const isOne = old.text === here.text || (!clash && old.base.text === here.base.text);
    const isStanding = !old.gone && (old.text !== old.base.text || old.base.gone);
    if (isOne && isStanding) here.gone = false;
    if (isOne) this.takeIn(here, hunks);
    const left = isOne ? here : old.text && this.insert(here, [old.text], 'p')[0];
    if (left && old.tie) this.tie([left], old.tie);
  }

  /** A save from before the reload. The store sends it by itself; whether it came through is seen in the list of what has been done. @param {Sent} one */
  waitFor(one) {
    const stop = this.store.watch({ type: 'change', id: one.id }, ({ value }) => {
      if (value === undefined || (value && value.at === null)) return;
      queueMicrotask(() => {
        stop();
        if (this.sent.includes(one)) this.landed(one, Boolean(value), { code: 'clash' });
      });
    });
  }

  /** The window it was shown in is closed. It goes on until everything is saved. @param {View} view which may have been taken over by a new window already */
  leave(view) {
    if (this.view === view) this.view = this.away;
    this.save(true);
  }
}
