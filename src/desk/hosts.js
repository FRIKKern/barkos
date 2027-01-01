import { capital } from '../launch/words.js';
import { HALF } from '../store/drafts.js';
import { shareLine } from './lines.js';

/**
 * What an app may ask the desk for. An app knows only its host, so it can stand in a window of its own or in a tab of another
 * app's (`within`), and never knows which. The past answers the same questions out of one point (then/windows.js).
 *
 * @typedef {object} Place where an app stands
 * @property {HTMLElement} element
 * @property {string} file
 * @property {(control: HTMLElement) => void} bar takes what it wants to have over its content
 * @property {(words: string) => void} [saved] how safe the content is
 * @property {(row: string) => void} [at] where in the file somebody is
 * @property {() => void} [changed] something is done in it
 */

/** In the content, what belongs to whoever is at the keyboard is this person's. */
export const ANYBODY = 'you';

/** Answers about the whole desk, the same for every app. @param {import('./desk.js').Desk} desk */
export function servicesOf(desk) {
  const { motion, moves, press, content } = desk;
  return {
    motion,
    moves,
    press,
    content,
    me: desk.me,
    time: desk.time,
    talk: desk.talk,
    document: desk.document,
    who: () => desk.viewer,
    person: (id) => desk.person(id),
    others: (ids) => desk.others(ids),
    here: desk.here,
    isYours: (id) => id === desk.viewer || ([ANYBODY, desk.store.me.id].includes(id) && desk.viewer === desk.me),
    /** Whose name stands on what you make. If the content doesn’t know you, it is your account: “you” would be somebody else on another desk. */
    author: desk.me === ANYBODY ? desk.store.me.id : desk.me,
    nameOf: (id) => ([desk.me, desk.store.me.id].includes(id) ? desk.person(ANYBODY).short : desk.person(id).short),
    whoDid: (change) => desk.whoDid(change),
    lastDone: () => desk.lastDone(),
    theme: () => desk.theme,
    apps: desk.apps,
    files: () => desk.files(),
    appFor: (kind) => desk.appFor(kind),
    open: (file, at) => desk.open(file, at),
    ownWindow: (file, listen) => desk.windows.ownWindow(file, listen),
    menu: (button, lines) => desk.menus.under(button, lines),
    offer: (element, find) => desk.menus.offer(element, find),
    share: (file) => desk.palette.share(file),
    watch: (query, listen) => desk.pace.watch(query, listen),
    commit: (change, how) => desk.commit(change, how),
    perform: (button, word, change, how) => desk.perform(button, word, change, how),
    undo: () => desk.undo(),
    note: (text, button) => desk.notes.say(text, button),
    // for what people write: it has a pace and an undo of its own, so it goes straight to the store
    // `half`: a draft of what nobody but the person saves, by a name of its own
    writing: { store: desk.store, drafts: desk.drafts, half: (name) => aloud(desk, desk.drafts(HALF + name)), window: desk.window },
    lasting: (key, make) => desk.lasting.get(key) ?? desk.lasting.set(key, make()).get(key),
    whoElse: (value) => capital(desk.whoDid(desk.changesTo(value).find((change) => change.by !== desk.store.me.id))),
    shareLine: (file, order) => shareLine(desk, file, order),
  };
}

/** What is half written, and says so once when this browser can't keep it. @param {import('./desk.js').Desk} desk @param {import('../store/drafts.js').Drafts} drafts @returns {import('../store/drafts.js').Drafts} */
function aloud(desk, drafts) {
  let isSaid = false;
  const write = (draft) => {
    const isKept = drafts.write(draft);
    const isLoose = Boolean(draft) && !isKept;
    if (isLoose && !isSaid) desk.notes.say('This browser has no room to keep what you write. Until it is saved, it is only on this screen.');
    isSaid = isLoose;
    return isKept;
  };
  return { ...drafts, write };
}

/** What one app gets where it stands. Everything it watches stops when it goes. @param {import('./desk.js').Desk} desk @param {Place & Record<string, any>} place */
export function hostIn(desk, { file, changed = () => {}, saved = () => {}, at = () => {}, ...place }) {
  const { services } = desk;
  const stops = [];
  return {
    ...services,
    ...place,
    saved,
    at,
    // A press here can leave the work alone. If its window goes, the desk calls save itself. And while somebody is asked about signing
    // out, no press saves what they are asked about.
    keepsField: ({ target, defaultPrevented }) => {
      const bar = target.closest('[data-drag]') && !target.closest('button');
      return defaultPrevented || Boolean(desk.signOut?.element || bar || target.closest('.mi, .menu, .dock, .asking, .ctl, [data-edge], .notes, .told'));
    },
    file: desk.content.one('file', file),
    commit: (...change) => (changed(), services.commit(...change)),
    perform: (...change) => (changed(), services.perform(...change)),
    watch: (query, listen) => {
      const stop = services.watch(query, listen);
      stops.push(stop);
      return stop;
    },
    /** The app that opens a file, inside an element of this one's. @param {Place} inside @returns {any} what it gave back when it was mounted */
    within: (inside) => {
      const { kind } = desk.content.one('file', inside.file);
      return desk.appFor(kind).mount(hostIn(desk, inside));
    },
    stop: () => stops.forEach((stop) => stop()),
  };
}
