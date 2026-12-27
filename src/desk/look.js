import { draw, html } from '../html.js';
import { all } from './dom.js';
import { keepOld } from './old.js';

/**
 * Light and dark, and the photograph behind everything.
 *
 * Both photographs hang there all the time, each on a surface of its own, so a change of theme reads no large file. The
 * old desk stays on top (see old.js) and lets go of its light, quickly through the middle, where words and ground are the
 * same grey. Turned round on the way, it takes its light back.
 *
 * @typedef {'light' | 'dark'} Theme
 */

export const TONES = { dark: '#101011', light: '#ececed' };
const other = (theme) => (theme === 'dark' ? 'light' : 'dark');

const media = (name) => new URL(`../../media/${name}`, import.meta.url).href;
const large = (theme) => media(`desk-${theme}.jpg`);
/** What fades out: a middle size, quick to read and paint in the very frame of the press. */
const middle = (theme) => media(`desk-${theme}-1280.jpg`);
/** What the backdrop is painted from. */
const small = (theme) => media(`desk-${theme}-480.jpg`);

/** The photograph the desk stands in front of. @param {Theme} theme @param {'sync' | 'async'} decoding */
export const wallHtml = (theme, decoding) =>
  html`<div class="wall" data-theme="${theme}"><img class="photo" decoding="${decoding}" src="${large(theme)}" data-small="${small(theme)}" alt=""><div class="clear"></div></div>`;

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

  /** What the other theme needs is read beside the page, in time the browser has to spare. */
  prepare() {
    this.hang(other(this.theme), 'async');
    const pictures = all(this.desk.element, 'img[data-dark]').flatMap((image) => [image.dataset.dark, image.dataset.light]);
    for (const address of new Set([middle('dark'), middle('light'), ...pictures])) this.read(address);
  }

  /** @param {string} address */
  read(address) {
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

  dressPictures() {
    for (const image of all(this.desk.element, 'img[data-dark]')) {
      const address = image.dataset[this.theme];
      if (image.getAttribute('src') !== address) image.setAttribute('src', address);
    }
  }

  dress() {
    const { desk: { element, bar }, theme } = this;
    element.classList.remove('dark', 'light');
    element.classList.add(theme);
    this.tone();
    this.showWall();
    bar.showTheme(theme);
    this.dressPictures();
  }
}
