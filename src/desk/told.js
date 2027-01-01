import { capital, list } from '../launch/words.js';
import { isDoing } from './done.js';

/**
 * What somebody else has done that is meant for you: a window shared with you, or whatever an app says is (its `tells`, as
 * when you are reminded of something). You are told once, on your own desk, with a button that opens it: at once if you are
 * here, or when you next open the desk. More than two become one.
 *
 * What you have been told is remembered in this browser. One that remembers nothing, or that you haven't used before, goes by
 * what you have done: you were here then, so whatever came earlier has been said.
 *
 * @typedef {{ id: string, at: string, who: string, file: string, title: string, what: string }} News `what` as in "Nora …"
 */

const KEY = 'told';
const MOST = 200; // as many as are remembered
const APART = 2; // as many as are said one by one
const NAMED = 3; // windows called by their names in one note

/** Why somebody can't be told anything on a desk of their own, or nothing when they can. @param {any} desk @param {{ short: string, user?: string }} person */
export function untold({ here }, { short, user }) {
  if (!here.areOthers) return 'nobody else can be on this desk';
  return user ? '' : `${short} has no account here`;
}

export class Told {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    /** @type {News[]} meant for you, and not answered, the first of them first */
    this.waiting = [];
    /** Said on this desk, whatever the browser remembers. @type {Set<string>} */
    this.said = new Set();
    this.key = `barkos told ${desk.store.me.id}`;
    if (!desk.here.areOthers) return;
    this.begin();
    desk.store.watch({ type: 'change' }, () => this.look());
    desk.document.addEventListener('visibilitychange', () => this.look());
  }

  /** The ids of what has been said in this browser, or null when it doesn't know. @returns {string[] | null} */
  remembered() {
    try {
      const ids = JSON.parse(this.desk.window.localStorage.getItem(this.key));
      return Array.isArray(ids) ? ids : null;
    } catch {
      return null;
    }
  }

  /** Once you have signed out, in any tab, nothing is written here any more, and nothing by a tab that couldn't hear of it. @param {string[]} ids */
  remember(ids) {
    for (const id of ids) this.said.add(id);
    if (!this.desk.keeps()) return;
    const all = [...new Set([...(this.remembered() ?? []), ...ids])].slice(-MOST);
    const { window } = this.desk;
    try {
      window.localStorage.setItem(this.key, JSON.stringify(all));
    } catch {
      // full, or closed to us: then it goes by what you have done, and not by half of what was said
      try {
        window.localStorage.removeItem(this.key);
      } catch {}
    }
  }

  begin() {
    if (this.remembered()) return;
    const last = this.desk.content.all('change').find(({ by, at }) => at && by === this.desk.store.me.id)?.at ?? '';
    this.remember(this.news().filter(({ at }) => at <= last).map(({ id }) => id));
  }

  /** Everything that is meant for you and still stands, the first of it first. @returns {News[]} */
  news() {
    const { content, store } = this.desk;
    const changes = content.all('change');
    const theirs = changes.filter((change) => change.by !== store.me.id && !change.undone && isDoing(changes, change));
    return theirs.reverse().flatMap((change) => change.edits.flatMap((edit) => this.asNews(change, edit)));
  }

  /** @returns {News[]} */
  asNews(change, edit) {
    const told = this.shared(change, edit) ?? this.desk.apps.map((app) => app.tells?.(this.desk.services, edit)).find(Boolean);
    const title = told && this.desk.content.one('file', told.file)?.title;
    return title ? [{ id: change.id, at: change.at, who: this.desk.whoDid(change), title, ...told }] : [];
  }

  /** Your name has come on the list of a window. */
  shared({ back = [] }, { type, id, set }) {
    if (type !== 'file' || !set?.people?.includes(this.desk.me)) return null;
    const before = back.find((edit) => edit.type === type && edit.id === id)?.set?.people ?? [];
    return before.includes(this.desk.me) ? null : { file: id, what: `shared ${this.desk.content.one('file', id)?.title} with you` };
  }

  /** Behind another tab nothing is said: you wouldn't see it, and that tab may have said it. */
  look() {
    if (this.desk.document.hidden) return;
    const { waiting } = this;
    const known = new Set([...(this.remembered() ?? []), ...this.said]);
    const isWaiting = ({ id }) => waiting.some((one) => one.id === id);
    this.waiting = this.news().filter((one) => isWaiting(one) || !known.has(one.id));
    if (this.waiting.map(({ id }) => id).join() !== waiting.map(({ id }) => id).join()) this.ask();
  }

  ask() {
    const { notes } = this.desk;
    if (this.waiting.length) notes.ask(KEY, () => this.note());
    else notes.unask(KEY);
  }

  /** What stands in the note now. It is said when it is drawn, and not while another question stands in its way. */
  note() {
    const now = this.waiting.length > APART ? this.waiting : this.waiting.slice(0, 1);
    this.remember(now.map(({ id }) => id));
    const files = [...new Map(now.map(({ file, title }) => [file, title]))];
    const done = (run) => () => {
      this.waiting = this.waiting.filter((one) => !now.includes(one));
      run?.();
      if (this.waiting.length) this.ask();
    };
    const open = done(() => files.forEach(([file]) => this.desk.open(file)));
    return { says: inWords(now, files.map(([, title]) => title)), choices: [{ text: 'Fine', run: done() }, { text: files.length > 1 ? 'Open them' : 'Open', run: open }] };
  }
}

/** @param {News[]} news @param {string[]} titles */
function inWords(news, titles) {
  if (news.length === 1) return `${capital(news[0].who)} ${news[0].what}`;
  const names = [...new Set(news.map(({ who }) => who))];
  const who = names.length > APART ? `${names.length} people` : list(names);
  return `${capital(who)} ${names.length > 1 ? 'want' : 'wants'} you to see ${titles.length > NAMED ? `${titles.length} windows` : list(titles)}`;
}
