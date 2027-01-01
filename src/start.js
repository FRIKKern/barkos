import { apps } from './apps/index.js';
import { Desk } from './desk/desk.js';
import { Fields } from './desk/fields.js';
import { isSharp, sharpen } from './desk/look.js';
import { createMotion } from './motion/motion.js';
import { layOut } from './scenes.js';
import { Then } from './then/then.js';

/** What the desk is made of. */
export const TYPES = ['workspace', 'market', 'file', 'person', 'task', 'decision', 'picture', 'page', 'passage'];

/**
 * @typedef {{ window: Window & typeof globalThis, motion: import('./motion/motion.js').Motion, theme: import('./desk/look.js').Theme }} Room
 * @typedef {object} Opened
 * @property {import('./store/contract.js').Store} store
 * @property {() => void} [lift] takes away what stands in front of the desk, once it is ready
 * @property {() => void} [leave] signs out, and forgets
 * @property {() => void} [again] signs in anew, and keeps everything
 * @property {() => { any: boolean, isMoving: boolean }} [unsaved] what signing out would delete
 * @property {() => boolean} [keeps] whether what they do is kept in this browser until it is saved
 * @property {boolean} [others] whether others than you can be here
 * @property {Set<string>} [pending] pages with writing left in this browser
 * @property {(page: string) => import('./store/drafts.js').Drafts} [drafts] keeps in this browser what has been written and not saved
 * @property {import('./talk/contract.js').Talk} [talk] the door to the conversations with BarkBot. Without one, its window says so
 */

/**
 * Lays the desk. Everything it needs from the outside is given to it, so a page and a test start it in the same way.
 *
 * The address says how: `?theme=light`, `?calm=1` for reduced motion, `?camera=1` for the camera's clock, and `#desk`,
 * `#write` or `#command` for another opening scene.
 *
 * @param {object} options
 * @param {Window & typeof globalThis} options.window
 * @param {HTMLElement} options.element
 * @param {(room: Room) => Promise<Opened>} options.open gives the store the desk stands on
 */
export async function start({ window, element, open }) {
  const address = new URL(window.location.href);
  const asks = (name) => address.searchParams.get(name);
  const scene = address.hash.slice(1);
  const theme = asks('theme') === 'light' ? 'light' : 'dark';
  element.classList.add(theme); // its own quiet ground, until the store knows what stands on it
  const camera = asks('camera') === '1';
  const motion = createMotion(window, { calm: asks('calm') === '1', camera });
  const fields = new Fields(window.document); // before anybody signs in, for those are fields too
  const opening = open({ window, motion, theme });
  const { body } = window.document;
  let isOpen = false;
  sharpen(body, theme, { isOver: () => isOpen }); // whoever signs in sits before that wall for a while
  const { store, lift, leave, again, unsaved, keeps, others, drafts, pending, talk } = await opening;
  const types = [...TYPES, 'change'];
  await known(store, types);

  const remember = (now) => {
    address.searchParams.set('theme', now);
    window.history.replaceState(null, '', address);
  };
  const desk = new Desk({ window, element, store, types, apps, motion, theme, fields, remember, leave, again, unsaved, keeps, others, drafts, talk });
  if ('began' in store) new Then(desk, types); // on a Barkpark it is null until the hand comes to the clock
  const laid = layOut(scene, desk.size);
  for (const { file, ...how } of laid) if (desk.content.one('file', file)) desk.windows.open(file, { ...how, instantly: true });

  for (const id of pending ?? []) {
    const file = desk.content.one('file', id);
    if (file && !desk.windows.get(id)) desk.appFor(file.kind)?.resume?.({ ...desk.services, file });
  }

  await settled(desk);
  // a camera takes its picture at once, and a wall that is sharp in front of the desk must not turn coarse as it goes
  if (camera || isSharp(body, theme)) await sharpen(element, desk.theme);
  for (const { file, shows } of laid) if (shows) bring(desk.windows.get(file)?.frame.element, shows);
  isOpen = true; // from here on the wall in front stays as it is, and only the desk's own turns sharp
  lift?.();
  if (scene === 'command') desk.palette.open('uk');
  wake(desk);
  return desk;
}

/** Waits until the store knows what the desk is drawn from. */
async function known(store, types) {
  const stops = [];
  await Promise.all(types.map((type) => new Promise((yes) => stops.push(store.watch({ type }, ({ value }) => value !== undefined && yes(undefined))))));
  for (const stop of stops) stop();
}

/** The words and the pictures that are seen first. */
async function settled({ document, element, backdrop }) {
  const faces = ['400 13px Geist', '500 13px Geist', '600 32px Geist', '400 12px "Geist Mono"'].map((face) => document.fonts.load(face));
  const pictures = [...element.querySelectorAll('img')].map((image) => image.decode());
  await Promise.allSettled([...faces, ...pictures, backdrop.readCopies()]);
}

const LINE = 24; // px, of the words on a page: see .col p

/**
 * Where there isn't room for all of it, a window is scrolled to what the scene is about: down to `last`, from the earliest place
 * in `from` that leaves room for it. Without room for even the latest of them, as much is seen as there is room for without
 * cutting a line at the top. If it can't be scrolled that far, it gets more room at the end.
 * @param {HTMLElement | undefined} element @param {{ from?: string[], last: string }} shows
 */
export function bring(element, { from = [], last }) {
  const end = element?.querySelector(last);
  const box = end?.closest('[data-scrolls]');
  if (!box) return;
  const [edge, to] = [box, end].map((one) => one.getBoundingClientRect());
  if (to.bottom <= edge.bottom) return;
  const least = to.bottom - edge.bottom + 5;
  const tops = from.map((one) => element.querySelector(one)).filter(Boolean).map((one) => one.getBoundingClientRect().top - edge.top - 6);
  const down = tops.find((top) => top >= least) ?? (from.length ? uncut(end, edge.top + 6, least) : least);
  const lacks = down - (box.scrollHeight - box.clientHeight - box.scrollTop);
  if (lacks > 0) box.style.setProperty('--more', `${Math.ceil(lacks)}px`);
  box.scrollTop += down;
}

/**
 * The first place from `least` on where no line is cut: between two lines of a paragraph, or over what comes after it. Whoever
 * writes can have taken paragraphs away and put others in, so it asks what stands there now.
 * @param {HTMLElement} end @param {number} edge where the top of what is seen is now @param {number} least
 */
function uncut(end, edge, least) {
  const blocks = [...end.parentElement.children].filter((one) => !one.matches('.others'));
  const upTo = blocks.slice(0, blocks.indexOf(end) + 1);
  const tops = upTo.map((one) => one.getBoundingClientRect().top - edge);
  const at = tops.slice(0, -1).findLastIndex((top) => top < least);
  const next = tops[at + 1];
  if (!upTo[at]?.matches('p:not(.lead)')) return next;
  const words = tops[at] + 6;
  return Math.min(next, words + LINE * Math.ceil((least - words) / LINE));
}

/** From the second picture on, what goes on by itself may go on, and what comes next is made ready. */
function wake(desk) {
  const { document, element, window } = desk;
  desk.backdrop.stale();
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      element.classList.add('awake');
      document.documentElement.dataset.ready = '1';
      desk.look.prepare();
    }),
  );
}
