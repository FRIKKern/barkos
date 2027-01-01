/**
 * A stand-in for a browser's tree of elements: enough to run the desk for real, and strict where a browser is forgiving.
 * Markup that doesn't close, or a length that isn't a number, is a fault here and not something to live with.
 */

const VOID = new Set(['img', 'input', 'hr', 'br', 'path', 'circle']);
const camel = (name) => (name.startsWith('--') ? name : name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()));
const kebab = (name) => (name.startsWith('--') ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
const unsafe = (text) => text.replace(/&(quot|lt|gt|nbsp|amp|#39);/g, (_, name) => ({ quot: '"', lt: '<', gt: '>', nbsp: '\u00a0', amp: '&', '#39': "'" })[name]);
const safe = (text) => text.replace(/[&<>"]/g, (mark) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[mark]);

// ---------- selectors ----------

const PIECE = /([.#]?[\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]|:not\(([^)]+)\)|(\*)/g;

function fits(element, compound) {
  if (element.nodeType !== 1) return false;
  for (const [, name, attribute, value, not] of compound.matchAll(PIECE)) {
    if (not !== undefined) {
      if (fits(element, not)) return false;
    } else if (attribute) {
      if (!element.hasAttribute(attribute) || (value !== undefined && element.getAttribute(attribute) !== value)) return false;
    } else if (name?.[0] === '.') {
      if (!element.classList.contains(name.slice(1))) return false;
    } else if (name && element.tag !== name) return false;
  }
  return true;
}

function matches(element, selector) {
  return selector.split(/,(?![^(]*\))/).some((one) => {
    const parts = one.trim().split(/\s*>\s*|\s+/);
    if (!fits(element, parts.pop())) return false;
    let above = element.parentNode;
    while (parts.length) {
      const wanted = parts.pop();
      while (above && !fits(above, wanted)) above = above.parentNode;
      if (!above) return false;
      above = above.parentNode;
    }
    return true;
  });
}

// ---------- style ----------

function makeStyle(changed) {
  const set = {};
  const read = (text) => {
    for (const declaration of text.split(';')) {
      const at = declaration.indexOf(':');
      if (at > 0) set[camel(declaration.slice(0, at).trim())] = declaration.slice(at + 1).trim();
    }
  };
  const text = () => Object.entries(set).filter(([, value]) => value !== '').map(([name, value]) => `${kebab(name)}:${value}`).join(';');
  return new Proxy(set, {
    get: (_, name) => (name === 'cssText' ? text() : name === 'setProperty' ? (key, value) => (set[key] = value) : name === 'getPropertyValue' ? (key) => set[key] ?? '' : (set[name] ?? (typeof name === 'string' ? '' : undefined))),
    set(_, name, value) {
      if (/NaN|undefined|Infinity/.test(String(value))) throw new Error(`Not a number in ${String(name)}: ${value}`);
      if (name === 'cssText') {
        for (const key of Object.keys(set)) delete set[key];
        read(value);
      } else set[name] = String(value);
      changed();
      return true;
    },
  });
}

// ---------- nodes ----------

/**
 * What leads from one node to the rest. A test that fails with a node in its hand writes out everything it can see in it, and
 * with these in sight that is the whole desk, many times over. So `deepEqual` doesn't see them either: compare what is in them.
 */
const hide = (node, links) => {
  for (const [name, value] of Object.entries(links)) Object.defineProperty(node, name, { value, writable: true, enumerable: false });
};

class Node {
  constructor(document) {
    hide(this, { ownerDocument: document, parentNode: null, childNodes: [] });
  }
  get parentElement() {
    return this.parentNode;
  }
  get isConnected() {
    let node = this;
    while (node.parentNode) node = node.parentNode;
    return node === this.ownerDocument.body;
  }
  get nextSibling() {
    const { childNodes } = this.parentNode ?? { childNodes: [] };
    return childNodes[childNodes.indexOf(this) + 1] ?? null;
  }
  remove() {
    if (!this.parentNode) return;
    const { ownerDocument, parentNode } = this;
    for (let at = ownerDocument.activeElement; at; at = at.parentNode) if (at === this) ownerDocument.body.takeFocus(); // as in Chrome, before it is gone
    ownerDocument.selection.removing(this);
    parentNode.childNodes.splice(parentNode.childNodes.indexOf(this), 1);
    this.parentNode = null;
    this.ownerDocument.changed(parentNode, 'childList');
  }
  after(other) {
    this.parentNode.insertBefore(other, this.nextSibling);
  }
  replaceWith(...others) {
    for (const other of others) this.parentNode.insertBefore(other, this);
    this.remove();
  }
}

export class Text extends Node {
  nodeType = 3;
  constructor(document, data) {
    super(document);
    this.words = data;
  }
  get data() {
    return this.words;
  }
  set data(words) {
    this.replaceData(0, this.words.length, words);
  }
  replaceData(at, count, words) {
    if (at > this.words.length) throw new Error(`There is no letter ${at} in “${this.words}”`);
    const end = Math.min(at + count, this.words.length);
    this.words = this.words.slice(0, at) + words + this.words.slice(end);
    this.ownerDocument.selection.replaced(this, at, end - at, words);
    if (this.parentNode) this.ownerDocument.changed(this.parentNode, 'characterData');
  }
  get textContent() {
    return this.data;
  }
  get html() {
    return safe(this.data);
  }
  cloneNode() {
    return new Text(this.ownerDocument, this.data);
  }
}

export class Element extends Node {
  nodeType = 1;
  constructor(document, tag) {
    super(document);
    this.tag = tag;
    this.attributes = new Map();
    hide(this, { listeners: new Map() });
    this.scrollTop = 0;
    this.style = makeStyle(() => document.changed(this, 'attributes'));
  }

  get tagName() {
    return this.tag.toUpperCase();
  }
  getAttribute(name) {
    if (name === 'style') return this.style.cssText || null;
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name) {
    return name === 'style' ? this.style.cssText !== '' : this.attributes.has(name);
  }
  setAttribute(name, value) {
    if (name === 'style') this.style.cssText = value;
    else this.attributes.set(name, String(value));
    this.ownerDocument.changed(this, 'attributes');
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  get dataset() {
    return new Proxy({}, {
      get: (_, name) => this.getAttribute(`data-${kebab(String(name))}`) ?? undefined,
      set: (_, name, value) => (this.setAttribute(`data-${kebab(String(name))}`, value), true),
    });
  }
  get className() {
    return this.getAttribute('class') ?? '';
  }
  set className(value) {
    this.setAttribute('class', value);
  }
  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    const put = (names) => this.setAttribute('class', names.join(' '));
    return {
      contains: (name) => list().includes(name),
      add: (...names) => put([...new Set([...list(), ...names])]),
      remove: (...names) => put(list().filter((name) => !names.includes(name))),
      toggle(name, on = !list().includes(name)) {
        if (on !== list().includes(name)) put(on ? [...list(), name] : list().filter((one) => one !== name));
      },
    };
  }

  // a field, an image, a canvas
  get value() {
    return this.written ?? this.getAttribute('value') ?? '';
  }
  set value(value) {
    this.written = value;
  }
  get type() {
    return this.getAttribute('type') ?? (this.tag === 'button' ? 'submit' : 'text');
  }
  set type(type) {
    this.setAttribute('type', type);
  }
  get disabled() {
    return this.hasAttribute('disabled');
  }
  get naturalWidth() {
    return this.tag === 'img' ? 1600 : 0;
  }
  get naturalHeight() {
    return this.tag === 'img' ? 1000 : 0;
  }
  decode() {
    return Promise.resolve();
  }
  getContext() {
    return this.ownerDocument.canPaint ? this.ownerDocument.pen : null;
  }

  // ---------- the tree ----------
  get children() {
    return this.childNodes.filter((node) => node.nodeType === 1);
  }
  get firstElementChild() {
    return this.children[0] ?? null;
  }
  get lastElementChild() {
    return this.children.at(-1) ?? null;
  }
  get nextElementSibling() {
    const { children } = this.parentNode ?? { children: [] };
    return children[children.indexOf(this) + 1] ?? null;
  }
  get firstChild() {
    return this.childNodes[0] ?? null;
  }
  get textContent() {
    return this.childNodes.map((node) => node.textContent).join('');
  }
  set textContent(text) {
    this.empty();
    if (text !== '') this.appendChild(new Text(this.ownerDocument, String(text)));
  }
  get innerHTML() {
    return this.childNodes.map((node) => node.html).join('');
  }
  set innerHTML(html) {
    this.empty();
    this.append(...parse(this.ownerDocument, String(html)));
  }
  get html() {
    const names = [...this.attributes].map(([name, value]) => ` ${name}="${safe(value)}"`).join('');
    const style = this.style.cssText ? ` style="${safe(this.style.cssText)}"` : '';
    return `<${this.tag}${names}${style}>${VOID.has(this.tag) ? '' : `${this.innerHTML}</${this.tag}>`}`;
  }
  empty() {
    for (const node of [...this.childNodes]) node.remove();
    this.ownerDocument.changed(this, 'childList');
  }
  replaceChildren(...nodes) {
    this.empty();
    this.append(...nodes);
  }
  append(...nodes) {
    for (const node of nodes) this.appendChild(node);
  }
  appendChild(node) {
    return this.insertBefore(node, null);
  }
  insertBefore(node, before) {
    if (node === before) return node;
    node.remove();
    node.parentNode = this;
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node);
    this.ownerDocument.selection.inserted(node);
    this.ownerDocument.changed(this, 'childList', [node]);
    return node;
  }
  cloneNode() {
    const copy = new Element(this.ownerDocument, this.tag);
    copy.attributes = new Map(this.attributes);
    copy.style.cssText = this.style.cssText;
    copy.append(...this.childNodes.map((node) => node.cloneNode()));
    return copy;
  }
  contains(other) {
    for (let node = other; node; node = node.parentNode) if (node === this) return true;
    return false;
  }
  matches(selector) {
    return matches(this, selector);
  }
  closest(selector) {
    for (let node = this; node; node = node.parentNode) if (node.nodeType === 1 && matches(node, selector)) return node;
    return null;
  }
  querySelectorAll(selector) {
    const found = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (matches(child, selector)) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  // ---------- events and focus ----------
  addEventListener(type, listen, how) {
    const key = how === true || how?.capture ? `${type} first` : type;
    this.listeners.set(key, [...(this.listeners.get(key) ?? []), listen]);
  }
  removeEventListener(type, listen, how) {
    const key = how === true || how?.capture ? `${type} first` : type;
    this.listeners.set(key, (this.listeners.get(key) ?? []).filter((one) => one !== listen));
  }
  focus() {
    if (this !== this.ownerDocument.body) this.takeFocus();
  }
  takeFocus() {
    const before = this.ownerDocument.activeElement;
    if (!this.isConnected || before === this) return;
    for (let node = this; node; node = node.parentNode) if (node.inert) return;
    this.ownerDocument.activeElement = this;
    const tell = (type, target, relatedTarget = null) => {
      const path = [this.ownerDocument];
      for (let node = target; node; node = node.parentNode) path.splice(-1, 0, node);
      for (const listen of [...(this.ownerDocument.listeners.get(`${type} first`) ?? []), ...path.flatMap((node) => node.listeners.get(type) ?? [])]) listen({ type, target, relatedTarget });
    };
    tell('focusout', before, this === this.ownerDocument.body ? null : this);
    if (this.ownerDocument.activeElement === this) tell('focusin', this);
  }
  blur() {
    if (this.ownerDocument.activeElement === this) this.ownerDocument.body.takeFocus();
  }
  select() {
    [this.selectionStart, this.selectionEnd] = [0, this.value.length];
  }
  setSelectionRange() {}
  setPointerCapture() {}
  scrollIntoView() {}
}

/** @returns {Node[]} */
export function parse(document, html) {
  const root = new Element(document, 'root');
  let at = root;
  let last = 0;
  const pieces = /<\/([\w-]+)>|<([\w-]+)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)|</g;
  for (const piece of html.matchAll(pieces)) {
    const [whole, closes, opens, attributes, ends, text] = piece;
    const near = html.slice(Math.max(0, piece.index - 60), piece.index + 40);
    if (piece.index !== last || whole === '<') throw new Error(`Broken markup near ${near}`);
    last = piece.index + whole.length;
    if (closes) {
      if (at.tag !== closes) throw new Error(`</${closes}> closes <${at.tag}> near ${near}`);
      at = at.parentNode;
    } else if (text !== undefined) at.appendChild(new Text(document, unsafe(text)));
    else {
      const element = new Element(document, opens);
      for (const [, name, value = ''] of attributes.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) element.setAttribute(name, unsafe(value));
      at.appendChild(element);
      if (!VOID.has(opens) && !ends) at = element;
    }
  }
  if (at !== root) throw new Error(`<${at.tag}> is never closed`);
  const nodes = [...root.childNodes];
  for (const node of nodes) node.parentNode = null;
  root.childNodes = [];
  return nodes;
}
