import { draw, html } from '../html.js';
import { all } from './dom.js';
import { keepOld } from './old.js';

/**
 * Light and dark, and the photograph behind everything.
 *
 * Both photographs hang there all the time, each on a surface of its own, so a change of theme reads no large file. A middle
 * size hangs first, and the large one takes its place when it is ready. The old desk stays on top (see old.js) and lets go
 * of its light, quickly through the middle, where words and ground are the same grey. Turned round on the way, it takes its
 * light back.
 *
 * @typedef {'light' | 'dark'} Theme
 */

export const TONES = { dark: '#101011', light: '#ececed' };
const QUIET = 100; // ms between two looks at whether something moves
const other = (theme) => (theme === 'dark' ? 'light' : 'dark');

const media = (name) => new URL(`../../media/${name}`, import.meta.url).href;
const large = (theme) => media(`desk-${theme}.jpg`);
/** What hangs first, and what fades out: a middle size, quick to read and paint in the very frame of the press. */
const middle = (theme) => media(`desk-${theme}-1280.jpg`);
/** What the backdrop is painted from. */
const small = (theme) => media(`desk-${theme}-480.jpg`);

/** The photograph the desk stands in front of. @param {Theme} theme @param {'sync' | 'async'} decoding */
export const wallHtml = (theme, decoding) =>
  html`<div class="wall" data-theme="${theme}"><img class="photo" decoding="${decoding}" src="${middle(theme)}" data-small="${small(theme)}" alt=""><div class="clear"></div></div>`;

/** Whether the large photograph is seen here already. @param {ParentNode} place @param {Theme} theme */
export const isSharp = (place, theme) => all(place, '.photo').some((photo) => photo.getAttribute('src') === large(theme));

/**
 * Lets the large photograph take the place of the middle one. They have the same shape and the same tone, so all that comes is
 * finer grain. It is decoded before it is hung, and changes place in one stroke, so the wall is never seen without a photograph.
 * If it never comes, the middle one stays.
 * @param {ParentNode} place @param {Theme} theme
 * @param {{ quiet?: () => Promise<void>, isOver?: () => boolean }} [how] waits for a good moment to paint it; whether it is too late
 */
export async function sharpen(place, theme, { quiet = async () => {}, isOver = () => false } = {}) {
  const photo = /** @type {HTMLImageElement | null} */ (place.querySelector(`.wall[data-theme="${theme}"] .photo`));
  if (!photo || isSharp(photo.parentNode, theme)) return;
  await photo.decode().catch(() => {}); // on the way, too, the middle one goes first
  const finer = /** @type {HTMLImageElement} */ (photo.cloneNode());
  finer.setAttribute('decoding', 'sync');
  finer.setAttribute('src', large(theme));
  if (!(await finer.decode().then(() => true, () => false))) return;
  await quiet();
  if (!isOver()) photo.replaceWith(finer);
}

export class Look {
  /** @param {import('./desk.js').Desk} desk @param {Theme} theme @param {(theme: Theme) => void} changed */
  constructor(desk, theme, changed) {
    this.desk = desk;
    this.theme = theme;
    this.changed = changed;
    /** The old desk, while it lets go of its light. @type {import('./old.js').Old | null} */
    this.old = null;
    /** @type {Map<string, HTMLImageElement>} pictures that have been read, kept so that the browser keeps them too */
    this.ready = new Map();
    /** @type {Set<string>} pictures that have been asked for */
    this.asked = new Set();
    desk.element.classList.add(theme);
    this.hang(theme, 'sync');
    this.tone();
  }

  /** @param {Theme} theme @param {'sync' | 'async'} decoding */
  hang(theme, decoding) {
    const { element, document } = this.desk;
    if (element.querySelector(`.wall[data-theme="${theme}"]`)) return;
    element.insertBefore(draw(document, wallHtml(theme, decoding)), element.firstChild);
    this.showWall();
  }

  showWall() {
    for (const wall of all(this.desk.element, '.wall')) wall.classList.toggle('rest', wall.dataset.theme !== this.theme);
  }

  tone() {
    const { document } = this.desk;
    document.documentElement.style.background = TONES[this.theme];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', TONES[this.theme]); // the frame Chrome draws round an app
  }

  /** What the other theme needs is read beside the page, in time the browser has to spare, also for a window that opens later. */
  prepare() {
    this.hang(other(this.theme), 'async');
    for (const address of [middle('dark'), middle('light')]) this.read(address);
    this.readPictures(this.desk.element);
    const added = (changes) => changes.flatMap(({ addedNodes }) => [...addedNodes]).filter(({ nodeType }) => nodeType === 1);
    new this.desk.window.MutationObserver((changes) => added(changes).forEach((element) => this.readPictures(element))).observe(this.desk.element, { subtree: true, childList: true });
    this.sharpenBoth();
  }

  /** A large photograph takes a picture or two to paint, so it never comes while something moves. */
  async sharpenBoth() {
    const { element, motion, window } = this.desk;
    const quiet = async () => {
      while (motion.busy) await new Promise((go) => window.setTimeout(go, QUIET));
    };
    for (const theme of [this.theme, other(this.theme)]) await sharpen(element, theme, { quiet });
  }

  /** The pictures in here, in both themes, and the small copies without which the backdrop is painted from the large ones. @param {HTMLElement} place */
  readPictures(place) {
    for (const { dataset } of place.matches('img') ? [place] : all(place, 'img')) {
      const { dark, light, small, smallDark, smallLight } = dataset;
      for (const address of [dark, light]) if (address) this.read(address);
      for (const address of [small, smallDark, smallLight]) if (address) this.desk.backdrop.copyOf(/** @type {any} */ ({ dataset: { small: address } }));
    }
  }

  /** @param {string} address */
  read(address) {
    if (this.asked.has(address)) return;
    this.asked.add(address);
    const image = new this.desk.window.Image();
    image.src = address;
    image.decode().then(() => this.ready.set(address, image), () => {});
  }

  /** @param {Theme} [theme] */
  to(theme = other(this.theme)) {
    if (theme === this.theme) return;
    const { desk } = this;
    const was = this.theme;
    this.theme = theme;
    this.changed(theme);
    desk.motion.begin('theme');
    if (!this.old) {
      this.old = keepOld(desk, was, this.ready.has(middle(was)) ? middle(was) : undefined);
      this.dress();
    } else if (this.old.theme !== theme) this.dressPictures(); // the desk is dressed for this, all but a picture that was opened on the way back
    this.fade();
  }

  /** The old desk lets go of its light, or takes it back. */
  fade() {
    const { old } = this;
    const goes = old.theme !== this.theme;
    old.light.to(goes ? 0 : 1, { light: this.desk.motion.T.light.theme, start: old.light.now === 1 ? 0.8 : undefined, done: () => this.end() });
  }

  /** The old desk is gone, or it has all its light again and the desk under it is dressed as it was. */
  end() {
    const { old } = this;
    this.old = null;
    if (old.theme === this.theme) this.dress();
    old.remove();
    this.desk.motion.end('theme');
  }

  /** The small copy goes with the photograph, or ⌘K shows the other theme out of focus. */
  dressPictures() {
    for (const image of all(this.desk.element, 'img[data-dark]')) {
      const address = image.dataset[this.theme];
      if (image.getAttribute('src') === address) continue;
      const { smallDark, smallLight } = image.dataset;
      if (smallDark) image.dataset.small = this.theme === 'dark' ? smallDark : smallLight;
      image.setAttribute('src', address);
    }
  }

  dress() {
    const { desk: { element, bar }, theme } = this;
    element.classList.remove('dark', 'light');
    element.classList.add(theme);
    this.tone();
    this.hang(theme, 'sync'); // it isn't there yet if somebody is quicker than the desk
    this.showWall();
    bar.showTheme(theme);
    this.dressPictures();
  }
}
