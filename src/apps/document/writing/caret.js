import { lettersBefore, spotAt } from './letters.js';
import { inOrder } from './places.js';

/**
 * Where the person is on the page, in letters and not in the browser's own pieces: a paragraph, and how many letters stand
 * before the caret. So it can be found again after the page has been drawn anew, by the same letters.
 *
 * @typedef {{ para: import('./paras.js').Para, offset: number }} Spot
 * @typedef {{ start: Spot, end: Spot }} Range
 */

const EDGE = 24; // px the line you are on keeps from the edge of the page

export class Caret {
  /** @param {import('./hand.js').Hand} hand */
  constructor(hand) {
    this.hand = hand;
    this.window = hand.window;
    this.box = hand.box;
    this.column = hand.column;
    this.paper = hand.paper;
    /** The two ends of what was chosen when the keys left the page, for as long as they are away. @type {Spot[] | undefined} */
    this.left = undefined;
  }

  // ---------- reading ----------

  /** Beside the paragraphs, it is the nearest one. @param {Node | null} node @param {number} offset @param {boolean} isEnd of what is chosen @returns {Spot | null} */
  spotOf(node, offset, isEnd) {
    if (!node || !this.box.contains(node)) return null;
    const block = this.hand.blockOf(node);
    const inside = block && this.paper.paras.get(block.dataset.para);
    if (inside) return { para: inside, offset: lettersBefore(block, node, offset) };
    const nodes = [...this.column.childNodes];
    const at = node === this.column ? offset : node === this.box ? (offset ? Infinity : 0) : nodes.findIndex((one) => one.contains(node));
    const blocks = [...this.hand.standing().values()];
    const isBefore = (one) => nodes.indexOf(one) < at;
    const found = isEnd ? (blocks.filter(isBefore).at(-1) ?? blocks[0]) : (blocks.find((one) => !isBefore(one)) ?? blocks.at(-1));
    const para = found && this.paper.paras.get(found.dataset.para);
    return para ? { para, offset: isEnd ? para.text.length : 0 } : null;
  }

  /** @param {{ startContainer: Node, startOffset: number, endContainer: Node, endOffset: number }} range @returns {Range | null} */
  rangeOf({ startContainer, startOffset, endContainer, endOffset }) {
    const one = startContainer === endContainer && startOffset === endOffset;
    const [start, end] = [this.spotOf(startContainer, startOffset, false), this.spotOf(endContainer, endOffset, !one)];
    if (!start || !end) return null;
    const isTurned = (inOrder(start.para, end.para) || start.offset - end.offset) > 0;
    return isTurned ? { start: end, end: start } : { start, end: this.wholeLines(start, end) };
  }

  /** Pressed three times, a browser chooses a paragraph and the edge of the next. The next one isn't meant. @param {Spot} start @param {Spot} end @returns {Spot} */
  wholeLines(start, end) {
    if (start.para === end.para || start.offset || end.offset) return end;
    const shown = this.paper.shown();
    const para = shown[shown.indexOf(end.para) - 1] ?? end.para;
    return { para, offset: para.text.length };
  }

  /** @returns {Range | null} what is chosen, from its beginning */
  chosen() {
    const selection = this.window.getSelection();
    return selection?.rangeCount ? this.rangeOf(selection.getRangeAt(0)) : null;
  }

  /** The two ends of what is chosen, the one the person moves last. @returns {(Spot | null)[]} */
  ends() {
    const { anchorNode, anchorOffset, focusNode, focusOffset } = this.window.getSelection();
    return [this.spotOf(anchorNode, anchorOffset, false), this.spotOf(focusNode, focusOffset, false)];
  }

  // ---------- putting it somewhere ----------

  /** @param {Spot | null} from @param {Spot | null} [to] */
  place(from, to = from) {
    const [start, end] = [from, to].map((spot) => {
      const element = spot && this.hand.elementOf(spot.para.id);
      return element ? spotAt(element, spot.offset) : null;
    });
    if (start && end) this.window.getSelection().setBaseAndExtent(start.node, start.offset, end.node, end.offset);
  }

  /** Does something to the page, and the caret, or what is chosen, stands by the same letters afterwards. @param {() => void} run @param {(spot: Spot) => Spot} [moved] */
  keep(run, moved = (spot) => spot) {
    const isAway = !this.hand.isWriting || this.paper.composing;
    const [from, to] = isAway ? [] : this.ends();
    run();
    this.left = this.left?.map(moved);
    if (from && to) this.standBy([from, to].map(moved));
  }

  /** @param {Spot[]} spots */
  standBy(spots) {
    const wanted = spots.map((spot) => (spot.para.gone ? this.nearest(spot.para) : spot));
    const now = this.ends();
    // left alone where it stands already: placed anew, it would forget which column the arrows go in
    if (!wanted.every((spot, i) => spot.para === now[i]?.para && spot.offset === now[i].offset)) this.place(wanted[0], wanted[1]);
  }

  /** The keys leave the page. A field somewhere else takes the browser's own caret along, so where it stood is kept here. */
  leave() {
    const [from, to] = this.ends();
    this.left = from && to ? [from, to] : undefined;
  }

  /** They are back, and the caret with them. By itself a browser would begin at the top of the page. */
  comeBack() {
    const { left } = this;
    this.left = undefined;
    if (left) this.standBy(left);
  }

  /** The end of what stands above something that is gone. @param {import('./paras.js').Para} para @returns {Spot} */
  nearest(para) {
    const shown = this.paper.shown();
    const above = shown.filter((one) => inOrder(one, para) < 0).at(-1) ?? shown[0];
    return { para: above, offset: above.text.length };
  }

  // ---------- on the screen ----------

  /** The line a spot is on. @param {Spot | null | undefined} spot @returns {{ top: number, bottom: number } | null} */
  line(spot) {
    const element = spot && this.hand.elementOf(spot.para.id);
    if (!element) return null;
    const { node, offset } = spotAt(element, spot.offset);
    const range = this.window.document.createRange();
    range.setStart(node, offset);
    range.collapse(true);
    return [...range.getClientRects()].at(-1) ?? element.getBoundingClientRect();
  }

  /** The browser scrolls to what it writes itself, and not to what is written here. @param {Spot | null} spot */
  inSight(spot) {
    const line = this.line(spot);
    if (!line) return;
    const { top, bottom } = this.box.getBoundingClientRect();
    if (line.bottom > bottom - EDGE) this.box.scrollTop += line.bottom - bottom + EDGE;
    else if (line.top < top + EDGE) this.box.scrollTop += line.top - top - EDGE;
  }

  /** With as much of the page over it as under it, or from where it begins if there isn’t room for all of it. @param {HTMLElement} element */
  inMiddle(element) {
    const [page, words] = [this.box, element].map((one) => one.getBoundingClientRect());
    this.box.scrollTop += words.top - page.top - Math.max(EDGE, (page.height - words.height) / 2);
  }
}
