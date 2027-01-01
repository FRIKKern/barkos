import { html } from '../html.js';
import { hasRoom, lay } from './halves.js';
import { APP, DOCK, HOME, TRIAL } from './menubar.js';

/**
 * What stands in each menu, for the window in front. A line that can't do anything now has no `run`, and is grey. A key
 * stands beside a line only where it works: ⌘N, ⌘M, ⌘H and ⌘Q belong to the browser or to the Mac, and so does ⌘W until
 * BarkOS is opened as an app of its own.
 *
 * @typedef {{ text: string, icon?: string | import('../html.js').Piece, key?: string, shift?: boolean, run?: () => void }} Line
 * @typedef {(Line | null)[]} Lines null is a line between two groups
 * @typedef {import('./desk.js').Desk} Desk
 */

const checked = (on) => (on ? 'check' : undefined);
/** As on a Mac: this window is in the Dock. */
const IN_DOCK = html`<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M8 4.25L11.75 8L8 11.75L4.25 8Z"/></svg>`;

/** @param {import('./windows.js').Windows} windows @param {any} app @param {string} text @returns {Line} */
function hide(windows, app, text) {
  const which = (window) => window.app === app;
  return { text, run: windows.list.some((one) => which(one) && !one.away && !one.hidden) ? () => windows.hide(which) : undefined };
}
/** @param {import('./windows.js').Windows} windows @param {any} app @param {string} text @returns {Line} */
const quit = (windows, app, text) => ({ text, run: () => windows.quit(app) });

/** What an app in the Dock is doing, and what can be done about it from there. @param {Desk} desk @param {string} id @returns {Lines} */
function dock(desk, id) {
  const { windows } = desk;
  const app = desk.apps.find((one) => one.id === id);
  const open = windows.list.filter((window) => window.app === app);
  if (!open.length) return [{ text: 'Open', run: () => desk.openApp(id) }];
  const front = windows.front();
  const isHidden = open.some(({ hidden }) => hidden);
  return [
    ...open.map((window) => ({ text: desk.titleOf(window), icon: window.away ? IN_DOCK : checked(window === front), run: () => void windows.open(window.id) })),
    null,
    isHidden ? { text: 'Show', run: () => windows.forward(app) } : hide(windows, app, 'Hide'),
    quit(windows, app, 'Quit'),
  ];
}

/** @param {Desk} desk @returns {Lines} */
const dog = (desk) => [{ text: 'About BarkOS', run: () => desk.about.show() }, ...(desk.signOut ? [null, signOut(desk)] : [])];

/** @param {Desk} desk */
const signOut = (desk) => ({ text: 'Sign Out', run: () => desk.signOut.begin() });

/** @param {Desk} desk @returns {Lines} */
function app({ windows }) {
  const front = windows.front()?.app;
  const showAll = { text: 'Show All', run: windows.list.some(({ hidden }) => hidden) ? () => windows.showAll() : undefined };
  if (!front) return [showAll];
  const others = windows.list.some((window) => window.app !== front && !window.away && !window.hidden);
  return [
    hide(windows, front, `Hide ${front.name}`),
    { text: 'Hide Others', run: others ? () => windows.hide((window) => window.app !== front) : undefined },
    showAll,
    null,
    quit(windows, front, `Quit ${front.name}`),
  ];
}

/** @param {Desk} desk @returns {Lines} */
function file({ apps, services, palette, windows, isInstalled }) {
  const front = windows.front();
  return [
    ...apps.flatMap(({ makes }) => (makes ? [{ text: `New ${makes.name}`, run: () => makes.run(services) }] : [])),
    { text: 'Open…', key: 'K', run: () => palette.open() },
    ...(front?.app.shares ? [{ text: 'Share…', run: () => palette.share(front.id) }] : []),
    null,
    { text: 'Close Window', key: isInstalled ? 'W' : undefined, run: front && (() => windows.close(front.id)) },
  ];
}

/** @param {Desk} desk @returns {Lines} */
function edit(desk) {
  const { editing } = desk;
  const hand = editing.hand();
  const own = ofApp(desk, 'edit');
  return [
    { text: 'Undo', key: 'Z', run: hand.canUndo ? hand.undo : undefined },
    { text: 'Redo', key: 'Z', shift: true, run: hand.canRedo ? hand.redo : undefined },
    null,
    { text: 'Cut', key: 'X', run: hand.cut && hand.hasChosen ? () => editing.cut() : undefined },
    { text: 'Copy', key: 'C', run: hand.hasChosen ? () => editing.copy() : undefined },
    { text: 'Paste', key: 'V', run: hand.paste ? () => editing.paste() : undefined },
    { text: 'Select All', key: 'A', run: hand.all },
    ...(own.length ? [null, ...own] : []),
  ];
}

/** @param {Desk} desk @returns {Lines} */
function view(desk) {
  const own = ofApp(desk, 'view');
  const { viewers } = desk;
  const others = viewers.map((person) => ({
    text: person.id === desk.me ? 'View as Yourself' : `View as ${person.short}`,
    icon: checked(desk.viewer === person.id),
    run: () => desk.viewAs(person.id),
  }));
  return [
    { text: 'Light', icon: checked(desk.theme === 'light'), run: () => desk.look.to('light') },
    { text: 'Dark', icon: checked(desk.theme === 'dark'), run: () => desk.look.to('dark') },
    ...(own.length ? [null, ...own] : []),
    ...(others.length > 1 ? [null, ...others] : []),
  ];
}

/** On a Mac these have keys of their own, and none of them comes to a page in a browser. @param {import('./windows.js').Windows} windows @param {string} text @param {'left' | 'right'} part @returns {Line} */
function half(windows, text, part) {
  const front = windows.front();
  const isThere = front?.before && front.part === part;
  return { text, run: front && !isThere && hasRoom(windows, front.app, part) ? () => lay(windows, front, part) : undefined };
}

/** @param {Desk} desk @returns {Lines} */
function windowMenu(desk) {
  const { windows } = desk;
  const front = windows.front();
  return [
    { text: 'Minimise', run: front && (() => windows.minimise(front.id)) },
    { text: front?.before ? 'Back to Size' : 'Fill the Desk', run: front && (() => windows.fill(front.id)) },
    half(windows, 'Left Half', 'left'),
    half(windows, 'Right Half', 'right'),
    null,
    ...desk.files().map(({ id, title }) => ({ text: title, icon: windows.get(id)?.away ? IN_DOCK : checked(front?.id === id), run: () => desk.open(id) })),
  ];
}

/** What the app in front has of its own. @param {Desk} desk @param {'edit' | 'view'} part @returns {Lines} */
function ofApp({ services, windows }, part) {
  const front = windows.front();
  return front?.app.menu?.(services, front.work)[part] ?? [];
}

const MENUS = { [HOME]: dog, [APP]: app, File: file, Edit: edit, View: view, Window: windowMenu, [DOCK]: dock, [TRIAL]: (/** @type {Desk} */ desk) => [signOut(desk)] };

/** @param {Desk} desk @param {string} name @param {string} [app] whose, in the Dock @returns {Lines} */
export const linesOf = (desk, name, app) => MENUS[name](desk, app);
