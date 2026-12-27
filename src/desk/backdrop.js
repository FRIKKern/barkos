import { TONES } from './look.js';

/**
 * The desk out of focus, behind ⌘K. One small picture of what stands there: surfaces, photographs, and each line of
 * writing as the grey it becomes when it is blurred.
 *
 * It is painted ahead: a moment after the last thing changed, a little at a time, when the browser has time to spare. ⌘K
 * then only has to show it, the first time like the tenth. If something changed just now, the rest is painted as ⌘K is
 * pressed, which takes a few milliseconds. A browser that can't blur a canvas gets the same look from the style sheet.
 */

const SCALE = 0.25;
const BLUR = 14;
const EDGE = 48; // px painted outside the desk, so the blur has something to take from
const QUIET = 250; // ms without a change before it is worth painting
const SPARE = 8; // ms a frame must have left for a little more
const AT_ONCE = 40; // things painted in one go

export class Backdrop {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    this.canvas = desk.document.createElement('canvas');
    this.canvas.className = 'ground';
    this.isPainted = false;
    /** @type {(() => void)[] | null} what is left to paint */
    this.left = null;
    /** @type {Map<string, HTMLImageElement>} small copies of the photographs */
    this.small = new Map();
    const { MutationObserver } = desk.window;
    this.watcher = new MutationObserver((changes) => changes.some((change) => this.matters(change)) && this.stale());
    this.watcher.observe(desk.element, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'class', 'src'] });
  }

  matters({ target, type }) {
    if (target === this.desk.element && type === 'attributes') return false;
    const element = target.closest ? target : target.parentElement;
    return !element?.closest('.asking, .ground, .notes, .menubar, .menu');
  }

  /** Something on the desk has changed. */
  stale() {
    const { window } = this.desk;
    this.isPainted = false;
    this.left = null;
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.whenQuiet(), QUIET);
  }

  canBlur() {
    const pen = this.canvas.getContext('2d');
    return pen?.filter !== undefined && typeof pen.roundRect === 'function';
  }

  whenQuiet() {
    if (!this.canBlur()) return;
    const { motion, palette, look, window } = this.desk;
    if (this.isPainted || palette.isSeen) return;
    if (motion.busy || look.old) return this.stale();
    const more = (/** @type {{ timeRemaining(): number } | undefined} */ spare) => {
      if (this.isPainted || palette.isSeen) return;
      if (motion.busy) return this.stale();
      do this.brush();
      while (!this.isPainted && this.left && (!spare || spare.timeRemaining() > SPARE));
      if (!this.isPainted && this.left) window.requestIdleCallback(more, { timeout: 500 });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(more, { timeout: 500 });
    else more();
  }

  /** A little more of it. */
  brush() {
    this.left ??= this.plan();
    this.left.shift()?.();
    if (this.left.length) return;
    this.isPainted = true;
    this.left = null;
    this.watcher.takeRecords(); // what the painting itself touched
  }

  /** @returns {boolean} whether it could be shown */
  show() {
    const can = this.canBlur();
    while (can && !this.isPainted) this.brush();
    this.desk.element.classList.toggle('soft', !can);
    this.canvas.style.visibility = can ? 'visible' : 'hidden';
    return can;
  }

  hide() {
    this.canvas.style.visibility = 'hidden';
    this.desk.element.classList.remove('soft');
    if (!this.isPainted) this.stale();
  }

  /** @param {HTMLImageElement} image */
  copyOf(image) {
    const address = image.dataset.small;
    if (!address) return image;
    if (!this.small.has(address)) {
      const copy = new this.desk.window.Image();
      copy.src = address;
      this.small.set(address, copy);
    }
    const copy = this.small.get(address);
    return copy.naturalWidth ? copy : image;
  }

  /** The small copies are read before the first painting. */
  readCopies() {
    const images = /** @type {HTMLImageElement[]} */ ([...this.desk.element.querySelectorAll('img[data-small]')]);
    return Promise.all(images.map((image) => (this.copyOf(image), this.small.get(image.dataset.small).decode().catch(() => {}))));
  }

  /** Everything to paint, in the order it lies on the desk. @returns {(() => void)[]} */
  plan() {
    const { desk } = this;
    const { w, h } = desk.size;
    const canvas = desk.document.createElement('canvas');
    canvas.width = Math.ceil((w + EDGE * 2) * SCALE);
    canvas.height = Math.ceil((h + EDGE * 2) * SCALE);
    const pen = new Pen(canvas.getContext('2d'), desk.window, (image) => this.copyOf(image));
    const tone = TONES[desk.theme];
    const all = { left: -EDGE, top: -EDGE, width: w + EDGE * 2, height: h + EDGE * 2 };
    const windows = desk.windows.list.filter((one) => !one.away && !one.hidden).sort((a, b) => a.z - b.z);
    return [
      () => pen.wall(desk.element.querySelector(`.wall[data-theme="${desk.theme}"] .photo`), tone, all),
      ...windows.flatMap(({ frame }) => this.planWindow(pen, frame.element, desk.theme)),
      () => pen.dock(desk.dock.element, desk.theme),
      () => this.blur(canvas),
    ];
  }

  planWindow(pen, element, theme) {
    const parts = [...element.querySelectorAll('.clip *')].filter((part) => !part.closest('svg, [data-spark]'));
    const steps = [() => pen.sheet(element, theme)];
    while (parts.length) {
      const some = parts.splice(0, AT_ONCE);
      steps.push(() => pen.inside(element, () => some.forEach((part) => pen.part(part))));
    }
    return [...steps, () => pen.inside(element, () => pen.sparks(element))];
  }

  blur(from) {
    const { w, h } = this.desk.size;
    this.canvas.width = Math.ceil(w * SCALE);
    this.canvas.height = Math.ceil(h * SCALE);
    const to = this.canvas.getContext('2d');
    to.filter = `blur(${BLUR * SCALE}px)`;
    to.drawImage(from, -EDGE * SCALE, -EDGE * SCALE);
    to.filter = 'none';
    // asks for the finished picture, so it is really painted now and not when it is shown
    this.desk.window.createImageBitmap?.(this.canvas).then((picture) => picture.close(), () => {});
  }
}

/** Paints elements as what is left of them when they are out of focus. */
class Pen {
  /** @param {CanvasRenderingContext2D} canvas @param {Window} window @param {(image: HTMLImageElement) => HTMLImageElement} copyOf */
  constructor(canvas, window, copyOf) {
    this.canvas = canvas;
    this.styleOf = (element) => window.getComputedStyle(element);
    this.document = window.document;
    this.copyOf = copyOf;
    canvas.setTransform(SCALE, 0, 0, SCALE, EDGE * SCALE, EDGE * SCALE);
  }

  round({ left, top, width, height }, radius) {
    this.canvas.beginPath();
    this.canvas.roundRect(left, top, width, height, radius);
  }

  cover(image, { left, top, width, height }) {
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w) return;
    const scale = Math.max(width / w, height / h);
    const [across, down] = [width / scale, height / scale];
    this.canvas.drawImage(image, (w - across) / 2, (h - down) / 2, across, down, left, top, width, height);
  }

  wall(photo, tone, all) {
    const { canvas } = this;
    canvas.fillStyle = tone;
    canvas.fillRect(all.left, all.top, all.width, all.height);
    if (!photo) return;
    canvas.globalAlpha = Number(this.styleOf(photo).opacity) || 1;
    this.cover(this.copyOf(photo), all);
    canvas.globalAlpha = 1;
    const clear = canvas.createLinearGradient(0, 0, 0, 128);
    clear.addColorStop(0, tone);
    clear.addColorStop(0.25, tone);
    clear.addColorStop(1, `${tone}00`);
    canvas.fillStyle = clear;
    canvas.fillRect(all.left, all.top, all.width, 128 + EDGE);
  }

  shadow(alpha, blur, down, paint) {
    const { canvas } = this;
    canvas.save();
    canvas.shadowColor = `rgba(0,0,0,${alpha})`;
    canvas.shadowBlur = blur * SCALE;
    canvas.shadowOffsetY = down * SCALE;
    paint();
    canvas.restore();
  }

  sheet(element, theme) {
    const surface = element.classList.contains('on') ? element.querySelector('.up') : element;
    this.shadow(theme === 'dark' ? 0.7 : 0.2, 56, 28, () => {
      this.canvas.fillStyle = this.styleOf(surface).backgroundColor;
      this.round(element.getBoundingClientRect(), 12);
      this.canvas.fill();
    });
  }

  inside(element, paint) {
    this.canvas.save();
    this.round(element.getBoundingClientRect(), 12);
    this.canvas.clip();
    paint();
    this.canvas.restore();
  }

  part(element) {
    const { canvas } = this;
    const { backgroundColor, borderTopLeftRadius, color, fontSize } = this.styleOf(element);
    const box = element.getBoundingClientRect();
    if (backgroundColor && !/, 0\)$|transparent/.test(backgroundColor)) {
      canvas.fillStyle = backgroundColor;
      this.round(box, Math.min(parseFloat(borderTopLeftRadius) || 0, box.height / 2));
      canvas.fill();
    }
    if (element.tagName === 'IMG') return this.cover(this.copyOf(element), box);
    canvas.fillStyle = color;
    canvas.globalAlpha = parseFloat(fontSize) > 22 ? 0.5 : 0.38;
    for (const node of element.childNodes) if (node.nodeType === 3 && /\S/.test(node.data)) this.lines(node);
    canvas.globalAlpha = 1;
  }

  /** A line of writing out of focus is a bar as high as its small letters. */
  lines(text) {
    const range = this.document.createRange();
    range.selectNodeContents(text);
    for (const { left, top, width, height } of range.getClientRects()) this.canvas.fillRect(left, top + height * 0.27, width, height * 0.44);
  }

  sparks(element) {
    this.canvas.fillStyle = this.styleOf(element).color;
    this.canvas.globalAlpha = 0.16;
    for (const spark of element.querySelectorAll('[data-spark]')) {
      const { left, top, width, height } = spark.getBoundingClientRect();
      this.canvas.fillRect(left, top + height * 0.4, width, height * 0.6);
    }
    this.canvas.globalAlpha = 1;
  }

  dock(element, theme) {
    this.shadow(theme === 'dark' ? 0.4 : 0.12, 28, 12, () => {
      this.canvas.fillStyle = this.styleOf(element).backgroundColor;
      this.round(element.getBoundingClientRect(), 18);
      this.canvas.fill();
    });
    for (const image of element.querySelectorAll('img')) this.cover(image, image.getBoundingClientRect());
  }
}
