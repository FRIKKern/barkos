import { createContent } from '../desk/content.js';
import { all, say } from '../desk/dom.js';
import { draw, fill, html } from '../html.js';
import { forgetful } from '../store/drafts.js';
import { answer } from '../store/edits.js';
import { PageThen } from './page.js';

/**
 * The open windows as they were, each where it stands, on top of the living ones. An app knows only its host, so the past is
 * another host: it answers out of one point, and nothing can be done through it. The desk itself is never told.
 */
const never = () => { throw new Error('What is past is only to be looked at'); };

/** All an app may ask of the desk, with nothing in it from after this point. */
function servicesThen(desk, docs, types, time) {
  const store = { me: desk.store.me, commit: never, undo: never, watch: (query, listen) => void listen({ value: answer(docs, query) }) };
  const pace = { watch: (query, listen) => store.watch(query, ({ value }) => listen({ value, truth: value, moment: 'start' })) };
  const content = createContent(/** @type {any} */ (store), types, desk.apps.flatMap(({ own }) => own ?? []));
  const here = { areOthers: desk.here.areOthers, listen: () => () => {}, inWindow: () => [], inFile: () => [] }; // it is never saved who was there
  const then = { store, pace, content, time, here, drafts: forgetful, lasting: new Map(), commit: never, perform: never, undo: never, open: never, menus: { under: never, offer() {} } };
  return Object.assign(Object.create(desk), then).makeServices();
}

export class WindowsThen {
  /** @param {import('../desk/desk.js').Desk} desk @param {string[]} types @param {import('./past.js').Past} past */
  constructor(desk, types, past) {
    Object.assign(this, { desk, types, past, point: -1 });
    this.element = draw(desk.document, html`<div class="then" aria-hidden="true"></div>`);
    this.element.inert = true;
    this.windows = desk.windows.list.filter(({ away, hidden }) => !away && !hidden).map((live) => this.frame(live));
    desk.element.append(this.element);
  }

  /** How things stand in it is asked once, so it is the same at every stop whatever others do. @param {import('../desk/windows.js').Open} live */
  frame({ id, app, frame, laid, work }) {
    const element = draw(this.desk.document, this.desk.windows.html({ id, title: '', people: [] }, app, 36, laid.behind));
    element.removeAttribute('data-file'); // nobody shall take it for the window itself
    element.dataset.then = id;
    element.style.cssText = frame.element.style.cssText;
    Object.assign(element.style, { transform: '', opacity: '', willChange: '' });
    this.element.append(element);
    return { id, like: work.stands?.(), element, slot: element.querySelector('.slot'), scrolled: all(frame.element, '[data-scrolls]').map((box) => ({ top: box.scrollTop, more: box.style.getPropertyValue('--more') })), reads: new Set(['file']) };
  }

  /** Only what is another now is drawn again. @param {number} point @param {import('../desk/time.js').Time} time */
  show(point, time) {
    if (point === this.point) return;
    const between = this.past.changes.slice(Math.max(0, Math.min(point, this.point)), Math.max(point, this.point));
    const other = new Set(['change', ...between.flatMap(({ edits }) => edits.map(({ type }) => type))]);
    const services = servicesThen(this.desk, this.past.at(point), this.types, time);
    for (const window of this.windows) if (this.point < 0 || [...window.reads].some((type) => other.has(type))) this.draw(window, services);
    this.point = point;
  }

  /** One file, in its own window or in a tab of another app's. @param {any} services @param {{ element: HTMLElement, file: string, like: any, bar: (control: HTMLElement) => void }} place */
  mount(services, place) {
    const { content } = services;
    const { element, file: id } = place;
    const file = content.one('file', id);
    const app = file && this.desk.appFor(file.kind);
    const host = { ...services, ...place, file, within: (inside) => this.mount(services, inside) };
    if (!file || (app.holds && !content.one(app.holds, id))) fill(element, html`<div class="empty">Not made yet</div>`);
    else if (app.holds === 'page') new PageThen(host);
    else app.mount(host);
  }

  draw(window, services) {
    const { id, element, reads, scrolled } = window;
    const inside = draw(this.desk.document, html`<div class="app"></div>`);
    const noting = (ask) => (what, ...more) => (reads.add(what.type ?? what), ask(what, ...more));
    const content = { all: noting(services.content.all), one: noting(services.content.one) };
    const bar = (control) => (window.slot.replaceWith(control), (window.slot = control));
    say(element.querySelector('.title'), content.one('file', id)?.title ?? '');
    this.mount({ ...services, content, watch: noting(services.watch), ownWindow: (file, listen) => (listen(Boolean(this.desk.windows.get(file))), () => {}) }, { element: inside, file: id, like: window.like, bar });
    element.querySelector('.app').replaceWith(inside);
    all(inside, '[data-scrolls]').forEach((box, i) => {
      if (!scrolled[i]) return;
      box.style.setProperty('--more', scrolled[i].more); // without it a page can't be scrolled as far as it was
      box.scrollTop = scrolled[i].top;
    });
  }
}
