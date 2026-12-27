import { setImmediate } from 'node:timers/promises';
import { History } from '../../src/apps/document/writing/history.js';
import { keepIn } from '../../src/store/barkpark/keep.js';
import { draftsIn } from '../../src/store/drafts.js';
import { Paper } from '../../src/apps/document/writing/paper.js';
import { Refusal } from '../../src/store/contract.js';
import { kelvin } from '../../src/store/kelvin.js';
import { here } from '../../src/store/lines.js';
import { MemoryStore } from '../../src/store/memory.js';
import { Place } from '../../src/store/place.js';
import { makeStorage } from '../stand-in/browser.js';
import { clockwork } from './clockwork.js';
import { makeLocks } from './locks.js';

/**
 * People who write on one page, each with a window of their own, without a screen. The net can go, a save can be refused,
 * an answer can get lost and a window can be loaded again.
 */

export const PAGE = 'launch';
const SENTENCES = { stand: 'p', heading: 'h2', what: 'p', why: 'p' };

/** A line that can be cut, made to refuse, and made to lose an answer. */
function makeLine(place) {
  const line = here(place);
  let ear;
  return {
    open: true,
    refusing: 0,
    losing: 0,
    slow: 0,
    /** News that is slow to come, while it is. @type {any[] | null} */
    held: null,
    listen(listener) {
      ear = listener;
      line.listen({ ...ear, everything: (told) => this.open && ear.everything(told), news: (told) => this.open && (this.held ? this.held.push(told) : ear.news(told)) });
    },
    hears() {
      const held = this.held ?? [];
      this.held = null;
      for (const told of held) ear.news(told);
    },
    async save(sent) {
      await (this.slow ? new Promise((go) => setTimeout(go, this.slow)) : null);
      if (!this.open) throw new Error('no net');
      if (this.refusing > 0) {
        this.refusing -= 1;
        throw new Refusal('no_access', 'You can see this, but not change it.');
      }
      await line.save(sent);
      if (this.losing > 0) {
        this.losing -= 1;
        throw new Error('the answer was lost');
      }
    },
    close: () => line.close(),
    cut() {
      this.open = false;
      this.held = null; // with the net back, everything is told anew
      ear.changed();
    },
    mend() {
      if (this.open) return;
      this.open = true;
      ear.everything(place.everything());
      ear.changed();
    },
  };
}

export class Writer {
  /** @param {World} world @param {string} name @param {Writer} [beside] another tab in the same browser */
  constructor(world, name, beside) {
    Object.assign(this, { world, name, storage: beside?.storage ?? makeStorage(), tab: beside ? 2 : 1, loads: 0, hasNet: true, slow: 0, parted: 0, cameBack: 0, stayed: 0 });
    this.load();
  }

  load() {
    const { world, name, storage } = this;
    this.loads += 1;
    this.time = clockwork();
    const id = `${name} ${this.tab} ${this.loads}`;
    this.line = makeLine(world.place);
    Object.assign(this.line, { open: this.hasNet, slow: this.slow });
    const keep = keepIn({ storage, person: name, tab: String(this.tab) });
    this.store = new MemoryStore({ line: this.line, me: { id: name, name }, keep });
    this.locks = world.locks(id);
    const known = new Map();
    this.paper = null;
    for (const type of ['change', 'page', 'passage'])
      this.store.watch({ type }, ({ value }) => {
        known.set(type, value);
        if (!this.paper && known.get('page') && known.get('passage')) this.openPage(known, id);
      });
  }

  /** As on the desk, nobody sees the page before the store knows what is on it. */
  openPage(known, id) {
    const { world, name, storage } = this;
    this.paper = new Paper({
      page: PAGE,
      title: 'the page',
      store: this.store,
      all: (type) => known.get(type) ?? [],
      window: this.time.window,
      drafts: draftsIn({ storage, locks: this.locks, person: name, page: PAGE, window: id }),
    });
    this.history = new History(this.paper, () => this.time.now);
    this.asked = [];
    this.decide();
    this.paper.view = { theirs() {}, redraw() {}, read() {}, explain: (why) => (this.why = why), status() {}, parted: (mine, theirs) => ((this.parted += 1), this.asked.push({ mine, theirs })), cameBack: (theirs) => ((this.cameBack += 1), this.asked.push({ theirs })) };
    // and from the other side: they took away what this one was writing in, and it stays
    const meet = this.paper.meet.bind(this.paper);
    this.paper.meet = (para, there) => {
      const isTaken = (there.gone && !para.base.gone) || (!there.text && Boolean(para.base.text)); // the title and the lead are emptied, and never go
      const isMoved = !para.text && Boolean(para.base.text) && there.text !== para.base.text; // I had taken the words elsewhere, and they have written in them
      const result = meet(para, there);
      if ((isTaken && !para.gone && para.text) || isMoved) this.stayed += 1;
      return result;
    };
    this.paper.open();
  }

  /** How often one had taken away, or changed, what the other was writing in. Then some words stand in two places. */
  get collisions() {
    return this.parted + this.cameBack + this.stayed;
  }

  /** The content has something new to say in its sentences. */
  decide() {
    for (const [name, kind] of Object.entries(SENTENCES)) this.paper?.sentence(name, this.world.says(name), kind);
  }

  /** The window goes, as when the page is loaded again: nothing is told, and nothing more happens in it. */
  goes() {
    this.store.close();
    this.locks.goes();
    this.time = null;
  }
  reload() {
    this.goes();
    this.load();
  }

  cut() {
    this.hasNet = false;
    this.line.cut();
  }
  mend() {
    this.hasNet = true;
    this.line.mend();
  }

  /** @param {boolean} isTyping @param {() => any} run @param {{ para: any, offset: number }} [caret] where it is left */
  does(isTyping, run, caret) {
    return this.history.step(isTyping, run, caret);
  }

  /** One of the buttons under what they have both written. @param {'both' | 'mine' | 'theirs'} keep */
  chooses(keep) {
    this.asked = this.asked.filter(({ mine, theirs }) => !theirs.gone && !mine?.gone); // the question goes with either of them
    const { mine, theirs } = this.asked.pop() ?? {};
    const isAsked = mine || keep !== 'theirs'; // what I took away, and somebody had written in, stays or goes
    if (theirs && isAsked) this.does(false, () => void this.paper.settle(keep, mine, theirs));
  }

  texts() {
    return this.paper.shown().map(({ text }) => text);
  }
}

export class World {
  constructor() {
    this.place = new Place({ docs: kelvin() });
    this.locks = makeLocks();
    this.version = 0;
    this.nora = new Writer(this, 'nora');
    this.mateo = new Writer(this, 'mateo');
  }
  /** Nora has the page in two tabs. */
  twoTabs() {
    this.noras = new Writer(this, 'nora', this.nora);
    return this;
  }
  get writers() {
    return [this.nora, this.mateo, ...(this.noras ? [this.noras] : [])];
  }
  says(name) {
    return `The content says ${name}${this.version ? `, for the ${this.version}. time` : ''} here.`;
  }
  /** The February decision: the sentences of the content say something else, for everybody. */
  decide() {
    this.version += 1;
    for (const writer of this.writers) writer.decide();
  }

  /** What is saved, in its order, without what has been taken away. A sentence of the content nobody has touched isn't here. */
  saved() {
    const { docs } = this.place;
    const page = docs.get(`page ${PAGE}`);
    const passages = [...docs.values()].filter((doc) => doc.type === 'passage' && !doc.gone);
    return [page.title, page.lead, page.stand, ...passages.sort((a, b) => a.place - b.place || (a.id < b.id ? -1 : 1)).map((doc) => doc.text)];
  }

  /** Lets time go on for everybody. @param {number} ms @param {{ tick(ms: number): void }} timers the ones the store uses */
  async run(ms, timers) {
    for (let t = 0; t < ms; t += 50) {
      for (const writer of this.writers.filter(({ time }) => time)) {
        writer.time.run(50);
        writer.paper?.dropEmptied(null);
        writer.decide(); // the page asks the content again whenever it is drawn
      }
      timers.tick(50);
      await setImmediate();
    }
  }
}
