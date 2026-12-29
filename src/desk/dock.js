import { draw, html } from '../html.js';
import { px } from '../motion/moves.js';
import { all } from './dom.js';

/**
 * The Dock: one icon for each app. A dot says it is open, a bar that it is in front. The icon nearest the pointer grows a
 * little and its neighbours feel it, and its name is there at once. Its menu is in menus.js, with the others.
 *
 * Its pictures are in src/icons/dock/, one for each theme. They are curves and not pixels, so they stay sharp as they grow.
 */

const ICON = 48;
const GAP = 8;

/** Two ends and a middle: together they are a dot, drawn apart they are a bar. */
const MARK = html`<b></b><i></i><b></b>`;

/** @param {string} name @param {string} theme */
export const picture = (name, theme) => new URL(`../icons/dock/${name}-${theme}.svg`, import.meta.url).href;

export class Dock {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    this.motion = desk.motion;
    this.T = desk.motion.T;
    const { apps } = desk;
    const width = apps.length * ICON + (apps.length - 1) * GAP + 2 * GAP;
    this.element = draw(
      desk.document,
      html`<div class="dock" role="toolbar" aria-label="Dock" style="margin-left:${-width / 2}px;width:${width}px">${apps.map((app) => this.html(app))}</div>`,
    );
    /** How far they have grown: up as the pointer comes to the tray, down as it leaves. In between they follow it at once. */
    this.grown = this.motion.value(0, () => this.icons.forEach((icon) => icon.show()), 0.002);
    /** @type {{ app: any, button: HTMLElement, near: number, jump: import('../motion/value.js').Value, show: () => void }[]} */
    this.icons = all(this.element, 'button').map((button, i) => this.icon(apps[i], button));
    this.named = null;
    this.spots = null;
    this.isNear = false;
    /** Whether what the finger holds was taken here: something else that is dragged over the tray doesn't wake it. */
    this.isOurs = false;
    desk.element.addEventListener('pointerdown', (event) => (this.isOurs = Boolean(event.target.closest('.dock'))));
    desk.element.addEventListener('pointermove', (event) => this.wave(event));
    desk.element.addEventListener('pointerleave', () => this.wave(null));
  }

  html({ id, name, icon }) {
    const { theme } = this.desk;
    const image = html`<img decoding="sync" src="${picture(icon, theme)}" data-dark="${picture(icon, 'dark')}" data-light="${picture(icon, 'light')}" width="${ICON}" height="${ICON}" alt="" draggable="false">`;
    return html`<button class="di" data-press="dock" data-app="${id}" data-name="${id}" aria-label="${name}" aria-haspopup="menu" aria-expanded="false"><span class="ic">${image}</span><u>${MARK}</u><span class="tip">${name}</span></button>`;
  }

  icon(app, button) {
    const { value } = this.motion;
    const drawing = /** @type {HTMLElement} */ (button.querySelector('.ic'));
    const show = () => {
      const [near, jump] = [one.near * this.grown.now, one.jump.now];
      const { lift, grow } = this.T.dock;
      drawing.style.transform = near || jump ? `translate3d(0,${px(jump - lift * near)}px,0) scale(${(1 + grow * near).toFixed(4)})` : '';
    };
    const one = { app, button, near: 0, jump: value(0, show, 0.1), show };
    return one;
  }

  /** @param {string} app */
  find(app) {
    return this.icons.find((icon) => icon.app.id === app);
  }

  /** The middle of an icon, where a window goes in. @param {string} app */
  spot(app) {
    const { left, top } = this.find(app).button.getBoundingClientRect();
    return { x: left + ICON / 2, y: top + 21 };
  }

  /** @param {{ app: any }[]} windows @param {{ app: any } | undefined} front */
  mark(windows, front) {
    for (const { app, button } of this.icons) {
      const mark = button.querySelector('u');
      const on = front?.app === app;
      mark.classList.toggle('run', windows.some((window) => window.app === app));
      button.classList.toggle('on', on);
      mark.classList.toggle('f', on);
    }
  }

  /** As on a Mac, only when it opens. @param {string} app */
  bounce(app) {
    const icon = this.find(app);
    if (this.motion.calm) return;
    this.motion.begin('dock-open');
    icon.jump.to(0, { rest: this.T.rest.away, speed: -this.T.dock.kick, done: () => this.motion.end('dock-open') });
  }

  /** @param {{ clientX: number, clientY: number } | null} event */
  wave(event) {
    this.spots ??= this.measure();
    const { box, middles } = this.spots;
    const isFree = !this.desk.palette.isOpen && !this.desk.menus.open && (!event?.buttons || this.isOurs);
    const inside = event && isFree && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (!inside && !this.isNear) return;
    const [isNear, wasNear] = [Boolean(inside), this.isNear];
    this.isNear = isNear;
    let named = null;
    this.icons.forEach((icon, i) => {
      const away = inside ? Math.abs(event.clientX - middles[i]) : Infinity;
      const part = Math.max(0, 1 - away / this.T.dock.reach);
      if (isNear) icon.near = part * part * (3 - 2 * part);
      if (away < (ICON + GAP) / 2) named = icon;
      if (isNear && wasNear) icon.show();
    });
    if (isNear !== wasNear && !this.motion.calm) this.grown.to(isNear ? 1 : 0, { rest: this.T.rest.short });
    if (named !== this.named) this.name(named);
  }

  measure() {
    const middles = this.icons.map(({ button }) => button.getBoundingClientRect()).map(({ left, width }) => left + width / 2);
    return { box: this.element.getBoundingClientRect(), middles };
  }

  name(icon) {
    this.named?.button.classList.remove('named');
    this.named = icon;
    icon?.button.classList.add('named');
  }

  /** The screen has another size. */
  fit() {
    this.spots = null;
  }
}
