import { start } from '../../src/start.js';
import { kelvin } from '../../src/store/kelvin.js';
import { here } from '../../src/store/lines.js';
import { MemoryStore } from '../../src/store/memory.js';
import { Place } from '../../src/store/place.js';
import { clockwork } from '../help/clockwork.js';
import { makeLocks } from '../help/locks.js';
import { boxOf, caretBox, heightOf, lightOf, linesOf, topOf, widthOf } from './boxes.js';
import { giveCommands } from './commands.js';
import { Selection } from './selection.js';
import { Element, Text } from './tree.js';

/**
 * A stand-in for a browser with a desk in it, on a clock that the tests own. Not Chrome: it neither styles nor paints. What
 * it can show is what is true, what is on the screen, where it stands, how much of it is seen, and when.
 */

/** Makes elements know where they are, in a window of this size. */
function giveBoxes(view) {
  Object.defineProperties(Element.prototype, {
    offsetWidth: { configurable: true, get() { return widthOf(this, view()); } },
    offsetHeight: { configurable: true, get() { return heightOf(this, view()); } },
    scrollWidth: { configurable: true, get() { return this.matches('.menubar') ? 620 : 0; } }, // all that stands in the menu bar, reckoned
    offsetLeft: { configurable: true, get() { return this.closest('.col') ? 0 : 50; } },
    offsetTop: { configurable: true, get() { return topOf(this, view()); } },
  });
  Element.prototype.getBoundingClientRect = function () {
    return boxOf(this, this.ownerDocument.view);
  };
}
giveBoxes(function () {
  return { w: 1600, h: 1000 };
});

/** A pen that paints nothing, but can be asked anything. */
const makePen = () => new Proxy({ filter: 'none' }, { get: (pen, name) => (name in pen ? pen[name] : name === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (pen, name, value) => ((pen[name] = value), true) });

function makeDocument(size) {
  const watchers = new Set();
  const document = {
    view: size,
    canPaint: true,
    pen: makePen(),
    changed: (target, type, addedNodes = []) => watchers.forEach((watcher) => watcher.note({ target, type, addedNodes })),
    watchers,
    listeners: new Map(),
    addEventListener: Element.prototype.addEventListener,
    removeEventListener: Element.prototype.removeEventListener,
    hidden: false,
    createElement: (tag) => new Element(document, tag),
    createTextNode: (words) => new Text(document, words),
    createRange: () => makeRange(size),
    fonts: { load: () => Promise.resolve() },
  };
  document.selection = new Selection(document);
  document.documentElement = new Element(document, 'html');
  document.body = new Element(document, 'body');
  document.activeElement = document.body;
  const frame = document.createElement('meta');
  document.querySelector = (asked) => (/theme-color/.test(asked) ? frame : null);
  return document;
}

/** One place in the words, and where on the screen it is. */
function makeRange(size) {
  let at = null;
  return {
    selectNodeContents() {},
    setStart: (node, offset) => (at = { node, offset }),
    collapse() {},
    getClientRects: () => (at?.node.nodeType === 3 ? [caretBox(at, size)] : []),
  };
}

/** Tells about changes in a breath of its own, as a browser does. */
function makeObserver(document) {
  return class {
    constructor(listen) {
      this.listen = listen;
      this.noted = [];
    }
    observe(root) {
      this.root = root;
      document.watchers.add(this);
    }
    note(change) {
      if (!this.root.contains(change.target)) return;
      if (!this.noted.length) queueMicrotask(() => this.noted.length && this.listen(this.takeRecords()));
      this.noted.push(change);
    }
    takeRecords() {
      return this.noted.splice(0);
    }
  };
}

/** Kelvin's own day. Each desk's clock starts here, and goes as the test lets it. */
export const DAY = new Date(2027, 0, 14, 14, 20).getTime();

/** The time on the wall. While the lid is closed it goes on, and nothing else does. */
const wallClock = (time, window) =>
  class extends Date {
    constructor(...given) {
      super(...(given.length ? given : [DAY + time.now - 1000 + window.slept]));
    }
  };

/** What a browser keeps by name. Its own names can be listed, and nothing else. */
export function makeStorage() {
  const box = {};
  const quiet = (value) => ({ value, enumerable: false, configurable: true });
  return Object.defineProperties(box, {
    getItem: quiet((name) => box[name] ?? null),
    setItem: quiet((name, text) => void (box[name] = String(text))),
    removeItem: quiet((name) => void delete box[name]),
  });
}

/**
 * The same box, as one window has it: the others hear what it changes there, a little later, and it doesn't hear itself. One that is
 * gone hears nothing. @param {any} box @param {any} window
 */
function sharedBy(box, window) {
  if (!box.windows) Object.defineProperty(box, 'windows', { value: new Set(), enumerable: false });
  box.windows.add(window);
  const tell = (key) => queueMicrotask(() => {
    for (const other of box.windows) if (other !== window) for (const listen of [...(other.listeners.get('storage') ?? [])]) listen({ key });
  });
  const get = (_, name) => {
    const real = box[name];
    return name === 'setItem' || name === 'removeItem' ? (key, ...more) => (real.call(box, key, ...more), tell(key)) : real;
  };
  return new Proxy(box, { get });
}

/** Channels that only the windows of one browser hear. @param {string} mark */
const channelsOf = (mark) =>
  class extends BroadcastChannel {
    constructor(name) {
      super(`${mark} ${name}`);
    }
  };

/** @typedef {{ local: Storage, session: Storage, locks?: ReturnType<typeof makeLocks>, mark?: string }} Kept what a browser has from before a reload, or shares between its windows */

/** @param {any} time @param {any} how */
function makeWindow(time, { address, size, calm, installed = false, touch = false, kept }) {
  const document = makeDocument(size);
  const { local = makeStorage(), session = makeStorage(), locks = makeLocks(), mark = crypto.randomUUID() } = kept ?? {};
  const held = locks(time.window);
  const window = Object.assign(time.window, {
    kept: { local, session, locks, mark },
    BroadcastChannel: channelsOf(mark),
    document,
    slept: 0,
    getSelection: () => document.selection,
    navigator: { locks: { ...held, goes: () => (held.goes(), local.windows.delete(time.window)) } },
    innerWidth: size.w,
    innerHeight: size.h,
    localStorage: sharedBy(local, time.window),
    sessionStorage: session,
    location: Object.assign(new URL(address, 'http://desk/'), { reload: () => (window.reloaded = true) }),
    reloaded: false,
    history: { replaceState: (_, __, to) => (window.location = new URL(to, window.location)) },
    listeners: new Map(),
    addEventListener: Element.prototype.addEventListener,
    removeEventListener: Element.prototype.removeEventListener,
    matchMedia: (asked) => ({ matches: asked === '(pointer: coarse)' ? touch : /reduced-motion/.test(asked) ? calm : /standalone/.test(asked) && installed, addEventListener() {} }),
    getComputedStyle: () => ({ backgroundColor: 'rgb(16, 16, 17)', color: 'rgb(1, 1, 1)', opacity: '1', fontSize: '13px', borderTopLeftRadius: '0px' }),
    MutationObserver: makeObserver(document),
    cancelAnimationFrame() {},
    /** Pictures that are read beside the page. */
    asked: [],
    Image: class {
      naturalWidth = 480;
      naturalHeight = 300;
      set src(address) {
        window.asked.push(address);
      }
      decode() {
        return Promise.resolve();
      }
    },
  });
  document.defaultView = window;
  giveCommands(document, window);
  window.Date = wallClock(time, window);
  return window;
}

export const SCREEN = { w: 1600, h: 1000 };

/**
 * Opens a desk. Two desks on the same place are two browsers looking at the same content.
 * @param {string} [address] as in a browser: '?theme=light#write'
 * @param {{ size?: { w: number, h: number }, calm?: boolean, installed?: boolean, touch?: boolean, place?: Place, person?: { id: string, name: string } }} [how]
 */
export async function open(address = '#desk', { size = SCREEN, calm = false, installed = false, touch = false, place = new Place({ docs: kelvin() }), person = { id: 'you', name: 'You' }, trial = null } = {}) {
  const store = Object.assign(new MemoryStore({ line: here(place), me: person }), { trial });
  const { browser, opened } = begin({ address, size, calm, installed, touch }, async () => ({ store }));
  await opened;
  for (let i = 0; i < 4; i++) browser.frame();
  await null;
  return Object.assign(browser, { place });
}

/**
 * The page has been asked for, and nothing more has happened yet.
 * @param {{ address?: string, size?: { w: number, h: number }, calm?: boolean, installed?: boolean, touch?: boolean, kept?: Kept }} how
 * @param {(room: import('../../src/start.js').Room) => Promise<import('../../src/start.js').Opened>} way
 */
export function begin({ address = '#desk', size = SCREEN, calm = false, installed = false, touch = false, kept }, way) {
  const time = clockwork();
  const window = makeWindow(time, { address, size, calm, installed, touch, kept });
  const { document } = window;
  const element = document.createElement('div');
  element.className = 'desk';
  document.body.appendChild(element);
  const browser = new Browser(time, window, element);
  const opened = start({ window, element, open: way }).then((desk) => Object.assign(browser, { desk, store: desk.store }));
  return { browser, opened };
}

/** The person in front of the screen: what they can do, and what they can see. */
class Browser {
  constructor(time, window, element) {
    Object.assign(this, { time, window, document: window.document, element });
    this.document.tells = (target, type, more) => this.fire(target, type, more);
    this.frame = time.frame;
    this.run = time.run;
    this.settle = time.settle;
    this.getsOneIn = time.getsOneIn;
  }

  // ---------- looking ----------

  /** @param {string} selector */
  all(selector) {
    return this.element.querySelectorAll(selector).filter((one) => !one.closest('.gone'));
  }
  /** @param {string} selector */
  one(selector) {
    const found = this.all(selector)[0];
    if (!found) throw new Error(`There is no ${selector} on the screen`);
    return found;
  }
  has(selector) {
    return this.all(selector).length > 0;
  }
  text(selector) {
    return this.one(selector).textContent.replace(/\s+/g, ' ').trim();
  }
  /** A button by its words. @param {RegExp} words @param {string} [where] */
  button(words, where = 'button') {
    const found = this.all(where).find((one) => words.test(one.textContent) || words.test(one.getAttribute('aria-label') ?? ''));
    if (!found) throw new Error(`There is no button that says ${words}`);
    return found;
  }
  win(file) {
    return this.all('.win').find((one) => one.dataset.file === file);
  }
  light(one) {
    return lightOf(one);
  }

  // ---------- doing ----------

  fire(target, type, more = {}) {
    const event = {
      type, target, button: 0, buttons: 0, pointerId: 1, clientX: 0, clientY: 0, key: '', detail: type === 'click' ? 1 : 0,
      preventDefault: () => (event.defaultPrevented = event.prevented = true),
      stopPropagation: () => (event.stopped = true),
      ...more,
    };
    for (const listen of this.window.listeners.get(`${type} first`) ?? []) listen(event);
    if (event.stopped) return event;
    const path = [];
    for (let node = target; node; node = node.parentNode) path.push(node);
    for (const node of [this.document, ...path.toReversed()]) {
      for (const listen of [...(node.listeners?.get(`${type} first`) ?? [])]) listen(event);
      if (event.stopped) return event;
    }
    for (const node of [...path, this.document]) for (const listen of [...(node.listeners?.get(type) ?? [])]) listen(event);
    const button = type === 'click' && !event.prevented && target.closest('button');
    if (button && button.type === 'submit' && button.closest('form')) this.fire(button.closest('form'), 'submit');
    return event;
  }
  middle(one) {
    const { left, top, width, height } = one.getBoundingClientRect();
    return { clientX: left + width / 2, clientY: top + height / 2 };
  }
  /** A finger: down, up, and the click that follows. The picture is left where it is. `how`: what else is true of the press, as `pointerType`. */
  tap(what, how) {
    const one = typeof what === 'string' ? this.one(what) : what;
    const at = { ...this.middle(one), ...how };
    this.fire(one, 'pointerdown', at);
    this.fire(one, 'pointerup', at);
    if (one.isConnected) this.fire(one, 'click', at);
  }
  /** The same, and then everything comes to rest. */
  click(what, how) {
    this.tap(what, how);
    this.settle();
  }
  double(what) {
    this.tap(what);
    this.fire(typeof what === 'string' ? this.one(what) : what, 'dblclick');
    this.settle();
  }
  press(key, more = {}) {
    const at = () => (this.document.activeElement.isConnected ? this.document.activeElement : this.document.body);
    const before = at();
    const event = this.fire(before, 'keydown', { key, ...more });
    const does = before.tag === 'button' ? before : before.tag === 'input' && before.closest('form')?.querySelectorAll('button').find((one) => one.type === 'submit');
    if (key === 'Enter' && does && !event.prevented && !more.metaKey) this.fire(does, 'click', { detail: 0 });
    if (more.metaKey && key.toLowerCase() === 'z' && !event.prevented) this.document.turns(more.shiftKey ? 'redo' : 'undo');
    this.fire(at(), 'keyup', { key, ...more });
    return event;
  }
  key(key, more) {
    this.press(key, more);
    this.settle();
  }
  command(key) {
    this.press(key, { metaKey: true });
  }
  write(selector, words) {
    const field = this.one(selector);
    field.value = words;
    this.fire(field, 'input');
  }
  /** ⌘K, and some words. */
  ask(words) {
    if (!this.has('.cmd input')) this.command('k');
    this.write('.cmd input', words);
  }

  // ---------- every word on the screen ----------

  /** What is written, where, and how much of it is seen. */
  words(box = this.element) {
    const found = [];
    const walk = (element) => {
      for (const child of element.children) {
        const text = child.childNodes.filter((node) => node.nodeType === 3).map((node) => node.data).join('').trim();
        if (text) found.push({ element: child, text, light: lightOf(child), ...lineOf(child) });
        walk(child);
      }
    };
    walk(box);
    return found;
  }
  /** How well a button can be read, 0 to 1. */
  legible(button) {
    return Math.max(0, ...this.words({ children: [button] }).filter(({ element }) => !element.classList.contains('did')).map(({ light }) => light));
  }
  /** Texts that lie on each other while one of them is only half seen. */
  overlaps() {
    const words = this.words().filter(({ light, element }) => light > 0.15 && slotOf(element));
    return words.flatMap((a, i) => words.slice(i + 1).filter((b) => onEachOther(a, b)).map((b) => `“${a.text.slice(0, 24)}” ${a.light.toFixed(2)} and “${b.text.slice(0, 24)}” ${b.light.toFixed(2)}`));
  }
}

/** The words of a paragraph fill it from the top, also when it holds more room than it needs. */
function lineOf(element) {
  const { left, right, top, height } = element.getBoundingClientRect();
  if (element.tag === 'p' && element.closest('.col')) return { left, right, top: top + 3, bottom: top + 24 * linesOf(element) - 3 };
  const middle = top + height / 2;
  return { left, right, top: middle - 9, bottom: middle + 9 };
}

/** What moves as one: a row, a paragraph, a line of a button. Only these have true places here. */
const slotOf = (element) => element.closest('.said, .tr, .lr, .decide, [data-task], .under, .av, .note, .say, .col h1, .col h2, .col p');
const layerOf = (element) => element.closest('.win')?.dataset.file ?? element.closest('.asking, .notes')?.className ?? '';

function onEachOther(a, b) {
  if (a.light >= 0.85 && b.light >= 0.85) return false;
  if (layerOf(a.element) !== layerOf(b.element) || a.element.contains(b.element) || b.element.contains(a.element)) return false;
  const window = a.element.closest('.win');
  if (window && window === b.element.closest('.win') && (window.classList.contains('gone') || /scale/.test(window.style.transform))) return false; // moves as one picture
  const [one, other] = [slotOf(a.element), slotOf(b.element)];
  if (one === other ? !/\b(tr|lr|under)\b/.test(one.className) : one.contains(other) || other.contains(one)) return false;
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6;
}
