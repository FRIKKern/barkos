/**
 * Which files stand beside each conversation, which of them is in front, and where you were in it. Nothing here is seen: it only
 * keeps count, for as long as the page lives.
 *
 * @typedef {object} Tab
 * @property {string} file
 * @property {boolean} isPreview the next thing that is cited takes its place, so there is never more than one in a conversation
 * @property {boolean} isPinned it stands first in every conversation, and is one and the same in all of them
 * @property {string} [row] where in the file you were
 * @property {any} [at] what is to be shown in it the next time it is seen
 * @property {number[]} [scrolled] how far down each part of it was
 *
 * @typedef {{ tabs: Tab[], front: string | null, follows: boolean, isReading: boolean, cited?: string }} Side what one conversation has beside it.
 *   `isReading`: where there is room for only one of the two, it is the file you see. `cited`: which figure in the conversation led there (cites.js)
 */

export class Shelf {
  constructor() {
    /** @type {Tab[]} */
    this.pins = [];
    /** @type {Map<string, Side>} */
    this.sides = new Map();
    /** @type {number | null} px, if somebody has chosen how wide the file is */
    this.width = null;
    /** @type {import('./tabs.js').Tabs | undefined} what shows it */
    this.view = undefined;
  }

  /** The desk saves what lasts. There is nothing half done here. */
  save() {}

  /** @param {string} id @returns {Side} */
  side(id) {
    if (!this.sides.has(id)) this.sides.set(id, { tabs: [], front: null, follows: false, isReading: false });
    return this.sides.get(id);
  }

  /** @param {string} id */
  tabs(id) {
    return [...this.pins, ...this.side(id).tabs];
  }

  /** @param {string} id @returns {Tab | undefined} */
  front(id) {
    const tabs = this.tabs(id);
    return tabs.find(({ file }) => file === this.side(id).front) ?? tabs[0];
  }

  /** Whether it stands beside any conversation. @param {string} file */
  has(file) {
    return [this.pins, ...[...this.sides.values()].map(({ tabs }) => tabs)].some((tabs) => tabs.some((tab) => tab.file === file));
  }

  /** The same file is the same tab. @param {string} id @param {string} file @param {boolean} isPreview @returns {Tab} */
  open(id, file, isPreview) {
    const side = this.side(id);
    side.front = file;
    const old = this.tabs(id).find((tab) => tab.file === file);
    if (old) return Object.assign(old, { isPreview: old.isPreview && isPreview });
    const tab = { file, isPreview, isPinned: false };
    const at = isPreview ? side.tabs.findIndex((one) => one.isPreview) : -1;
    if (at < 0) side.tabs.push(tab);
    else side.tabs[at] = tab;
    return tab;
  }

  /** @param {string} id @param {Tab} tab */
  pin(id, tab) {
    if (tab.isPinned) {
      this.pins = this.pins.filter((one) => one !== tab);
      this.side(id).tabs.unshift(tab);
    } else {
      for (const side of this.sides.values()) side.tabs = side.tabs.filter(({ file }) => file !== tab.file);
      this.pins.push(tab);
    }
    Object.assign(tab, { isPinned: !tab.isPinned, isPreview: false });
  }

  /** The one beside it is in front then. A pinned one goes from every conversation. @param {string} id @param {Tab} tab */
  close(id, tab) {
    const tabs = this.tabs(id);
    const at = tabs.indexOf(tab);
    const side = this.side(id);
    if (this.front(id) === tab) side.front = (tabs[at + 1] ?? tabs[at - 1])?.file ?? null;
    side.tabs = side.tabs.filter((one) => one !== tab);
    this.pins = this.pins.filter((one) => one !== tab);
  }
}

/** The shelf as it stood, with only the conversation you were in. @param {any} like */
export function likeThen({ id, beside: { tabs, side, front, width } }) {
  const shelf = new Shelf();
  shelf.pins = tabs.filter(({ isPinned }) => isPinned);
  shelf.sides.set(id, { ...side, front, tabs: tabs.filter(({ isPinned }) => !isPinned) });
  shelf.width = width;
  return shelf;
}
