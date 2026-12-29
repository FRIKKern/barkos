import { draw, fill, html, icon } from '../html.js';
import { say } from './dom.js';
import { discs, followPeople } from './people.js';

/** The menu bar, in the order of a Mac: the dog, the app in front, its menus, and at the far end who is here and the time. */

export const DOG =
'M1 72C1 37 12 13 40 13C55 13 64 21 70 35C72 40 81 40 88 40C90 38 95 38 98 39Q101 40 99 46L96 54C94 69 89 75 77 76L64 77C50 78 51 94 55 105C42 113 22 109 10 98C32 88 48 53 35 32C38 57 27 77 18 83C8 89 1 84 1 72Z';

/** The dog as a picture. */
export const dogHtml = () => html`<svg class="dog" width="14" height="17" viewBox="0 0 100 120" fill="currentColor" aria-hidden="true"><path d="${DOG}"/></svg>`;

/** The dog's own menu. */
export const HOME = 'BarkOS';
/** The one that carries the name of the app in front. */
export const APP = 'App';
export const MENUS = [HOME, APP, 'File', 'Edit', 'View', 'Window'];
/** The one above an icon in the Dock. */
export const DOCK = 'Dock';
/** Only there while the place behind is lent. */
export const TRIAL = 'Trial';

const themeIcon = (theme) => icon(theme === 'dark' ? 'moon' : 'sun');

export class MenuBar {
  /** @param {import('./desk.js').Desk} desk */
  constructor(desk) {
    this.desk = desk;
    const { trial } = desk.store;
    const menu = (name, look, words) => html`<button class="${look}" data-press="none" data-menu="${name}" aria-expanded="false">${words}</button>`;
    const menus = MENUS.slice(2).map((name) => menu(name, 'mi', name));
    // a place that is only lent says so here, from the first second and for as long as it is so
    // (a narrow window has room for the words but not for the time, which is then in the menu under them: see desk.css)
    const lent = trial ? html`<button class="mi lent" data-press="none" data-menu="${TRIAL}" aria-expanded="false" aria-label="Sign-in ends ${trial.until}">Sign-in ends<span class="dim">${trial.until}</span></button>` : '';
    this.element = draw(
      desk.document,
      html`<nav class="menubar" aria-label="Menu bar">
        <button class="mi" data-press="none" data-menu="${HOME}" aria-expanded="false" aria-label="BarkOS">${dogHtml()}</button>
        ${menu(APP, 'mi app-name', 'Desk')}${menus}
        <span class="grow"></span>${lent}${discs(desk.here.people())}
        <button class="ib" data-do="search" title="Search" aria-label="Search">${icon('search')}</button>
        <button class="ib" data-do="theme" title="Light or dark" aria-label="Light or dark">${themeIcon(desk.theme)}</button>
        <span class="clock"><span class="dim"></span><span class="time"></span></span></nav>`,
    );
    this.time = desk.time;
    desk.time.follow(() => this.showTime());
    this.showTime();
  }

  part(name) {
    return /** @type {HTMLElement} */ (this.element.querySelector(name));
  }

  showTime() {
    const { date, time } = this.time;
    say(this.part('.clock .dim'), date);
    say(this.part('.clock .time'), time);
  }

  showPeople() {
    followPeople(this.part('.pp'), this.desk.here.people(), this.desk.moves);
  }

  /** @param {string} name */
  showApp(name) {
    say(this.part('.app-name'), name);
  }

  /** @param {string} theme */
  showTheme(theme) {
    fill(this.part('[data-do="theme"]'), themeIcon(theme));
  }

  /** While you look at the desk as somebody else, it says so all the time. @param {{ short: string } | null} person */
  showViewer(person) {
    const old = this.part('.as');
    const { moves } = this.desk;
    if (!person) return old && moves.fade(old, null, 0, moves.T.light.shut, () => old.remove());
    if (old) return;
    const button = draw(this.desk.document, html`<button class="as" data-do="as-you" title="Back to you">Viewing as ${person.short}<span class="dim">Stop</span></button>`);
    this.element.insertBefore(button, this.part('.grow'));
    moves.fade(button, 0, 1, moves.T.light.come);
  }
}
