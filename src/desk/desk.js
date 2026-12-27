import { Moves } from '../motion/moves.js';
import { Press } from '../motion/press.js';
import { capital } from '../launch/words.js';
import { forgetful } from '../store/drafts.js';
import { Pace } from '../store/pace.js';
import { About } from './about.js';
import { Backdrop } from './backdrop.js';
import { Clashes } from './clash.js';
import { Connection } from './connection.js';
import { createContent } from './content.js';
import { Dock } from './dock.js';
import { lastStanding, lastTakenBack } from './done.js';
import { Editing } from './editing.js';
import { Here } from './here.js';
import { pressKey } from './keys.js';
import { shareLine } from './lines.js';
import { Look } from './look.js';
import { MenuBar } from './menubar.js';
import { Menus } from './menus.js';
import { Notes } from './notes.js';
import { Palette } from './palette.js';
import { Time, isPainted } from './time.js';
import { Told } from './told.js';
import { Windows } from './windows.js';

/**
 * The desk: it puts the parts together, and is the only one that knows them all. It knows no app by name.
 *
 * @typedef {object} Options
 * @property {Window & typeof globalThis} window
 * @property {HTMLElement} element an empty element for the desk to live in
 * @property {import('../store/contract.js').Store} store
 * @property {string[]} types everything the desk is made of
 * @property {any[]} apps in the order they stand in the Dock
 * @property {import('../motion/motion.js').Motion} motion
 * @property {import('./look.js').Theme} theme
 * @property {import('./fields.js').Fields} fields
 * @property {(theme: string) => void} [remember] called when the theme changes
 * @property {() => void} [leave] signs out, where somebody has signed in
 * @property {boolean} [others] whether others than you can be here
 * @property {(page: string) => import('../store/drafts.js').Drafts} [drafts] where words wait that haven't been saved
 */

/** In the content, what belongs to whoever is at the keyboard is this person's. */
const ANYBODY = 'you';

/** The desk still stands when what describes the workspace has been deleted. */
const NOWHERE = { title: 'No workspace', date: '', time: '', here: [], viewAs: [] };

/** A file that has been made stays: somebody else may have written in it by now, and undo would take their words along. @param {{ edits: { type: string, set?: Record<string, any> }[] }} change */
const isMaking = ({ edits }) => edits.some(({ type, set }) => type === 'file' && set && 'kind' in set);

export class Desk {
  /** @param {Options} options */
  constructor({ window, element, store, types, apps, motion, theme, fields, remember = () => {}, leave, others = false, drafts = forgetful }) {
    this.window = window;
    this.document = window.document;
    this.element = element;
    this.store = store;
    this.fields = fields;
    this.apps = apps;
    this.motion = motion;
    this.drafts = drafts;
    /** What an app has made that goes on when its window is closed, and can be saved. @type {Map<string, { save(): void }>} */
    this.lasting = new Map();
    this.leave = leave && (() => {
      if (store.state !== 'stuck') this.notes.say('Signing out');
      this.saveAll();
      leave();
    });
    this.size = { w: window.innerWidth, h: window.innerHeight };
    this.content = createContent(store, types, apps.flatMap(({ own }) => own ?? []));
    [this.workspace = NOWHERE] = this.content.all('workspace');
    this.time = new Time(window, isPainted(window) ? this.workspace : null);
    this.me = this.personOf(store.me.id)?.id ?? ANYBODY;
    /** Who the desk is seen as: you, or somebody you look as. */
    this.viewer = this.me;
    this.here = new Here(this, others);

    this.moves = new Moves(motion);
    this.press = new Press(element, this.moves);
    this.pace = new Pace(store, motion);
    this.pace.onLand = () => this.moves.landed();
    this.services = this.makeServices();
    this.look = new Look(this, theme, remember);
    this.bar = new MenuBar(this);
    this.dock = new Dock(this);
    this.notes = new Notes(this);
    this.editing = new Editing(this);
    this.menus = new Menus(this);
    this.about = new About(this);
    element.append(this.bar.element, this.dock.element);
    this.backdrop = new Backdrop(this);
    this.palette = new Palette(this);
    element.append(this.backdrop.canvas, this.palette.element, this.notes.element);
    this.windows = new Windows(this);
    this.connection = new Connection(this);
    this.clashes = new Clashes(this);
    this.told = new Told(this);
    this.here.listen(() => (this.bar.showPeople(), this.windows.showPeople()));
    this.time.eachDay(() => this.windows.list.forEach(({ work }) => work.viewed?.()));

    motion.onCalm((calm) => element.classList.toggle('calm', calm));
    for (const name of ['ring', 'lay']) this.document.documentElement.style.setProperty(`--t-${name}`, `${motion.T.light[name]}ms`);
    this.listen();
  }

  get theme() {
    return this.look.theme;
  }

  /** You, and whoever you can look as. Where others can be, everybody is only themselves. */
  get viewers() {
    return [this.person(this.me), ...(this.here.areOthers ? [] : this.others(this.workspace.viewAs))];
  }

  /** The last thing you did that still stands: what undo takes back. */
  lastDone() {
    return lastStanding(this.mine());
  }

  /** The last thing you took back, if you have done nothing new since: what redo does again. */
  lastUndone() {
    return lastTakenBack(this.mine());
  }

  /** What you have done and taken back, the last first. */
  mine() {
    return this.content.all('change').filter((change) => change.by === this.store.me.id && !isMaking(change) && !this.isWriting(change));
  }

  /** What can be opened. A name that has nothing behind it, or that no app opens, isn't shown. */
  files() {
    return this.content.all('file').filter((file) => !file.empty && this.appFor(file.kind));
  }

  /** @param {{ id: string, app: any }} window */
  titleOf({ id, app }) {
    return this.content.one('file', id)?.title ?? app.name;
  }

  /** Opened as an app of its own, without the browser's tabs. Only then does ⌘W come to us. */
  get isInstalled() {
    return this.window.matchMedia('(display-mode: standalone)').matches;
  }

  /** Words are taken back where they are written, a few at a time, and not from the desk. @param {{ edits: { type: string }[] }} change */
  isWriting({ edits }) {
    return edits.length > 0 && edits.every(({ type }) => this.apps.some((app) => app.writes?.includes(type)));
  }

  /** "you", or a name. @param {{ by: string } | undefined} change */
  whoDid(change) {
    if (!change) return 'somebody';
    if (change.by === this.store.me.id) return 'you';
    return this.personOf(change.by)?.short ?? 'somebody else';
  }

  /** Everything that has been done to one value, the last first. @param {{ type: string, id: string, field: string }} value */
  changesTo({ type, id, field }) {
    const touches = (edit) => edit.type === type && edit.id === id && (field in (edit.set ?? {}) || field in (edit.add ?? {}));
    return this.content.all('change').filter((change) => change.edits.some(touches));
  }

  /** An id that leads to nobody, since the person has been deleted, still stands for somebody. @param {string} id */
  person(id) {
    const name = id === this.me || id === ANYBODY ? 'You' : 'Somebody';
    return this.content.one('person', id) ?? { id, title: name, short: name, role: '' };
  }

  /** Who an account belongs to. Changes carry the account, and the content speaks of people. @param {string} account */
  personOf(account) {
    const people = this.content.all('person');
    return people.find(({ user }) => user === account) ?? people.find(({ id }) => id === account);
  }

  /** Never the one at the keyboard: you don't meet yourself on your own desk. @param {string[]} [ids] */
  others(ids = []) {
    return ids.filter((id) => id !== this.me && id !== ANYBODY).map((id) => this.content.one('person', id)).filter(Boolean);
  }

  /** @param {string} kind */
  appFor(kind) {
    return this.apps.find((app) => app.opens?.includes(kind));
  }

  // ---------- what an app may ask for ----------

  makeServices() {
    const { motion, moves, press, content } = this;
    return {
      motion,
      moves,
      press,
      content,
      me: this.me,
      time: this.time,
      document: this.document,
      who: () => this.viewer,
      person: (id) => this.person(id),
      others: (ids) => this.others(ids),
      here: this.here,
      isYours: (id) => id === this.viewer || (id === ANYBODY && this.viewer === this.me),
      nameOf: (id) => (id === this.me ? this.person(ANYBODY).short : this.person(id).short),
      whoDid: (change) => this.whoDid(change),
      lastDone: () => this.lastDone(),
      theme: () => this.theme,
      apps: this.apps,
      files: () => this.files(),
      appFor: (kind) => this.appFor(kind),
      open: (file, at) => this.open(file, at),
      watch: (query, listen) => this.pace.watch(query, listen),
      commit: (change, how) => this.commit(change, how),
      perform: (button, word, change, how) => this.perform(button, word, change, how),
      undo: () => this.undo(),
      note: (text, button) => this.notes.say(text, button),
      // for what people write: it has a pace and an undo of its own, so it goes straight to the store
      writing: { store: this.store, drafts: this.drafts, window: this.window },
      lasting: (key, make) => this.lasting.get(key) ?? this.lasting.set(key, make()).get(key),
      whoElse: (value) => capital(this.whoDid(this.changesTo(value).find((change) => change.by !== this.store.me.id))),
      shareLine: (file, order) => shareLine(this, file, order),
    };
  }

  /** What one window's app gets. Everything it watches stops when it closes. @param {import('./windows.js').Open} window */
  host(window) {
    const { element } = window.frame;
    const stops = [];
    return {
      ...this.services,
      element: /** @type {HTMLElement} */ (element.querySelector('.app')),
      // A press here can leave the work alone. If its window goes, the desk calls save itself.
      keepsField: ({ target, defaultPrevented }) => {
        const bar = target.closest('[data-drag]') && !target.closest('button');
        return defaultPrevented || Boolean(bar || target.closest('.mi, .menu, .dock, .asking, .ctl, [data-edge], .notes, .told'));
      },
      file: this.content.one('file', window.id),
      watch: (query, listen) => {
        const stop = this.pace.watch(query, listen);
        stops.push(stop);
        return stop;
      },
      bar: (control) => element.querySelector('.slot').replaceWith(control),
      saved: (words) => window.frame.saved(words),
      at: (row) => {
        window.row = row;
        if (this.windows.front() === window) this.here.turnTo(window.id, row);
      },
      stop: () => stops.forEach((stop) => stop()),
    };
  }

  // ---------- doing something ----------

  /** @param {string} file @param {any} [at] a place in it, which the app understands */
  open(file, at) {
    if (!this.content.one('file', file)) return this.notes.say('That file is gone');
    const window = this.windows.open(file);
    if (at !== undefined) window.work.show?.(at);
    return window;
  }

  /** @param {import('../store/contract.js').Change} change @param {import('./clash.js').How} [how] see also Pace.commit */
  commit(change, how = {}) {
    this.notes.clear();
    let refused = false;
    const landed = () => refused || how.landed?.(); // what was refused is never said to have been done
    const edits = change.edits.map((/** @type {any} */ { saw, ...edit }) => edit);
    const made = this.pace.commit({ ...change, edits }, { ...how, landed });
    made.done.catch((no) => {
      refused = true;
      this.notes.clear();
      const seen = () => this.store.seen(made.id);
      if (this.clashes.retryFile(made.id, change, no.say, seen)) return;
      if (no.code === 'clash') return this.clashes.see(change, how, no, seen);
      this.notes.say(no.say ?? 'That could not be saved.');
      seen();
    });
    return made;
  }

  /**
   * A button does something. Three things happen, no more: it says so; the way is cleared (⌘K leaves, or a page takes its
   * new words) and the amounts run; they land. Everything is true from the first moment, and undo works from then on.
   * @param {HTMLElement | null} button @param {string} word @param {import('../store/contract.js').Change} change @param {import('./clash.js').How} [how]
   */
  perform(button, word, change, how) {
    const { hold, clear } = this.motion.T;
    const stays = button ? hold : 0;
    const asked = this.palette.isOpen;
    this.press.says(button, word);
    if (asked) this.palette.leave(stays);
    this.pace.hold(stays + (asked ? clear : 0));
    const made = this.commit(change, how);
    if (asked && button) this.palette.agree();
    return made;
  }

  undo() {
    this.notes.clear();
    const last = this.lastDone();
    if (!last) return;
    const clash = (no, seen) => this.clashes.see({ label: `Take back “${last.label}”`, edits: last.back }, { back: true, undoes: last.id }, no, seen);
    const theirs = this.clashes.doneAgain(last);
    if (theirs) return clash({ clash: [theirs] });
    const made = this.pace.undo(last.id);
    made.done.catch((no) => {
      const seen = () => this.store.seen(made.id);
      if (no.code === 'clash') return clash(no, seen);
      this.notes.say(no.say ?? 'That could not be taken back.');
      seen();
    });
  }

  redo() {
    this.notes.clear();
    const last = this.lastUndone();
    if (!last) return;
    const made = this.pace.undo(last.id);
    made.done.catch((no) => {
      const seen = () => this.store.seen(made.id);
      if (no.code === 'clash') return this.clashes.see({ label: last.label, edits: last.back }, {}, no, seen);
      this.notes.say(no.say ?? 'That could not be done again.');
      seen();
    });
  }

  /** @param {string} id */
  viewAs(id) {
    if (this.viewer === id) return;
    this.viewer = id;
    this.bar.showViewer(id === this.me ? null : this.person(id));
    for (const window of this.windows.list) window.work.viewed?.();
  }

  /** @param {import('./windows.js').Open | undefined} front */
  changedFront(front) {
    this.notes.giveWay(); // a window may have come
    this.dock.mark(this.windows.list, front);
    this.bar.showApp(front ? front.app.name : 'Desk');
    if (front?.app.own) return this.here.turnTo(undefined);
    this.here.turnTo(front?.id, front?.row);
  }

  /** What has been written, and is still in the hand. */
  saveAll() {
    for (const { save } of this.lasting.values()) save();
  }

  // ---------- the hand and the keys ----------

  listen() {
    const { element, document, window } = this;
    element.addEventListener('click', (event) => this.click(event));
    document.addEventListener('keydown', (event) => pressKey(this, event));
    window.addEventListener('pagehide', () => {
      this.saveAll();
      this.store.close(); // the others are told at once that you have gone
    });
    window.addEventListener('pageshow', ({ persisted }) => persisted && window.location.reload()); // kept by the browser, and gone back to
    window.addEventListener('resize', () => {
      window.clearTimeout(this.resizing);
      this.resizing = window.setTimeout(() => this.fit(), 120);
    });
  }

  click(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled || button.closest('.gone, .leaving, .asking, .app, .notes') || !this.press.counts(event, button)) return;
    const { menu, line, app, do: act, windowAct } = button.dataset;
    if (line) this.menus.choose(button);
    if (menu && !event.detail) this.menus.show(this.menus.open === menu ? null : menu);
    if (windowAct) this.windows.act(windowAct, button);
    if (app) this.openApp(app);
    if (act === 'search') this.palette.open();
    if (act === 'close-about') this.about.hide();
    if (act === 'theme') this.look.to();
    if (act === 'as-you') this.viewAs(this.me);
    if (act === 'sign-in') this.leave?.();
    if (act === 'read') this.notes.read(button, !event.detail);
  }

  /** @param {string} id */
  openApp(id) {
    const app = this.apps.find((one) => one.id === id);
    if (this.windows.list.some((window) => window.app === app)) return this.windows.forward(app);
    const file = this.files().find((one) => app.opens.includes(one.kind));
    if (!file) return this.notes.say(`${app.name} has nothing to open`);
    this.open(file.id);
  }

  fit() {
    this.size = { w: this.window.innerWidth, h: this.window.innerHeight };
    this.windows.fit();
    this.notes.giveWay();
    this.dock.fit();
    if (this.palette.isOpen) this.backdrop.show();
  }
}
