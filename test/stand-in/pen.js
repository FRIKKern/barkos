/**
 * A hand that writes on a page, key by key, as a browser does it: first it asks (`beforeinput`), then it changes the letters
 * itself, and then it tells (`input`). It is as strict as a browser is free: what a browser would do in a way of its own,
 * such as splitting or joining paragraphs, must have been done by the page, or it is a fault here.
 */

const isIsland = (node) => node.nodeType === 1 && node.getAttribute('contenteditable') === 'false';
const pieces = (node) => (node.nodeType === 3 ? [node] : isIsland(node) ? [] : node.childNodes.flatMap(pieces));

export class Pen {
  /** @param {any} browser @param {string} [box] what is written in */
  constructor(browser, box = '.page') {
    this.browser = browser;
    this.box = browser.one(box);
    this.selection = browser.window.getSelection();
    /** The letter being put together, and where in its piece it begins. */
    this.half = null;
  }

  // ---------- where ----------

  /** The paragraph with these words in it. @param {string} words */
  para(words) {
    const found = this.browser.all('.col [data-para]').filter((one) => this.text(one).includes(words));
    if (found.length !== 1) throw new Error(`${found.length} paragraphs say “${words}”`);
    return found[0];
  }
  /** Its words, without the islands. */
  text(element) {
    return pieces(element).map(({ data }) => data).join('');
  }
  spot(element, offset) {
    let left = offset;
    const all = pieces(element);
    for (const piece of all) {
      if (left <= piece.data.length) return [piece, left];
      left -= piece.data.length;
    }
    return all.length ? [all.at(-1), all.at(-1).data.length] : [element, 0];
  }

  /** From one letter to another in a paragraph. */
  between(element, from, to) {
    const [[startContainer, startOffset], [endContainer, endOffset]] = [this.spot(element, from), this.spot(element, to)];
    return { startContainer, startOffset, endContainer, endOffset };
  }

  /** Puts the caret in a paragraph, at its end or after so many letters. @param {string} words @param {number} [offset] */
  at(words, offset) {
    return this.into(this.para(words), offset);
  }
  /** @param {any} element @param {number} [offset] */
  into(element, offset) {
    this.box.focus();
    const [node, letters] = this.spot(element, offset ?? this.text(element).length);
    this.selection.setBaseAndExtent(node, letters, node, letters);
    return this;
  }
  /** Pressed three times: the paragraph, and as browsers have it, the edge of the next. @param {string} words */
  thrice(words) {
    const element = this.para(words);
    this.box.focus();
    const [a, b] = [this.spot(element, 0), this.spot(element.nextElementSibling, 0)];
    this.selection.setBaseAndExtent(a[0], a[1], b[0], b[1]);
    return this;
  }
  /** From one place to another, also backwards. Each is the words of a paragraph, or the paragraph itself. @param {[any, number]} from @param {[any, number]} to */
  choose(from, to) {
    this.box.focus();
    const [a, b] = [from, to].map(([words, offset]) => this.spot(typeof words === 'string' ? this.para(words) : words, offset));
    this.selection.setBaseAndExtent(a[0], a[1], b[0], b[1]);
    return this;
  }
  /** How many letters stand before the caret. */
  get offset() {
    const { focusNode: node, focusOffset } = this.selection;
    if (!this.block(node)) throw new Error(`The caret has fallen off the paragraphs, onto ${node.html?.slice(0, 80)}`);
    if (node.nodeType !== 3) return 0;
    const all = pieces(this.block(node));
    return all.slice(0, all.indexOf(node)).reduce((sum, { data }) => sum + data.length, focusOffset);
  }
  /** What stands around the caret: `Move 1,700| units`. */
  get where() {
    const text = this.text(this.block(this.selection.focusNode));
    return `${text.slice(0, this.offset)}|${text.slice(this.offset)}`;
  }
  /** px from the top of the page to the line the caret is on. */
  get line() {
    const range = this.browser.document.createRange();
    range.setStart(this.selection.focusNode, this.selection.focusOffset);
    range.collapse(true);
    return range.getClientRects()[0].top;
  }

  block(node) {
    return (node.nodeType === 3 ? node.parentNode : node).closest('[data-para]');
  }

  // ---------- one key ----------

  range() {
    return this.selection.getRangeAt(0);
  }

  ask(inputType, data = null, range = this.range()) {
    return this.browser.fire(this.box, 'beforeinput', { inputType, data, isComposing: false, getTargetRanges: () => [range] }).prevented;
  }
  told(inputType, data = null, isComposing = false) {
    this.browser.fire(this.box, 'input', { inputType, data, isComposing });
  }

  /** The browser changes the letters between two places in one paragraph. */
  change({ startContainer: from, startOffset, endContainer: to, endOffset }, words) {
    const block = this.block(from);
    if (!block || block !== this.block(to)) throw new Error(`The browser would write “${words}” across paragraphs in a way of its own`);
    if (from !== to) {
      const all = pieces(block);
      for (const piece of all.slice(all.indexOf(from) + 1, all.indexOf(to))) piece.data = '';
      to.replaceData(0, endOffset, '');
      from.replaceData(startOffset, from.data.length - startOffset, words);
      this.selection.collapse(from, startOffset + words.length);
    } else if (from.nodeType === 3) {
      const [was, is] = [from.data.slice(startOffset, endOffset), words];
      from.replaceData(startOffset, was.length, is);
      this.selection.collapse(from, startOffset + is.length);
      this.browser.document.wrote(this.box, (isBack) => {
        const [old, now] = isBack ? [is, was] : [was, is];
        if (!from.isConnected || from.data.slice(startOffset, startOffset + old.length) !== old) return; // it has been drawn anew since
        from.replaceData(startOffset, old.length, now);
        this.selection.collapse(from, startOffset + now.length);
      });
    } else if (words) {
      from.replaceChildren(this.browser.document.createTextNode(words)); // an empty paragraph held only a break
      this.selection.collapse(from.firstChild, words.length);
    }
    if (from.nodeType === 3 && !from.data && !this.text(block)) {
      block.replaceChildren(this.browser.document.createElement('br'));
      this.selection.collapse(block, 0);
    }
  }

  /** @param {string} words letter by letter @param {(letter: string) => void} [between] */
  type(words, between = () => {}) {
    for (const letter of words) {
      if (!this.ask('insertText', letter)) {
        this.change(this.range(), letter);
        this.told('insertText', letter);
      }
      between(letter);
    }
    return this;
  }

  /** @param {'insertParagraph' | 'insertLineBreak'} [what] the second is ⇧Enter */
  enter(what = 'insertParagraph') {
    if (!this.ask(what)) throw new Error('The browser would split the paragraph in a way of its own');
    return this;
  }

  /** ⌘X with something chosen. @returns {string} what was copied */
  cut() {
    const { document } = this.browser;
    const range = this.range();
    document.execCommand('copy');
    if (!this.ask('deleteByCut', null, range)) {
      this.change(range, '');
      this.told('deleteByCut');
    }
    return document.copied;
  }
  /** ⌘B and the like. */
  format(what = 'formatBold') {
    if (!this.ask(what)) throw new Error('The browser would give the words a look of their own');
    return this;
  }

  /** @param {-1 | 1} [way] backwards, or forwards with Delete */
  erase(way = -1) {
    const range = this.range();
    const what = way < 0 ? 'deleteContentBackward' : 'deleteContentForward';
    const isOne = range.startContainer === range.endContainer && range.startOffset === range.endOffset;
    const block = this.block(range.startContainer);
    const offset = isOne ? this.offset : 0;
    const isEdge = way < 0 ? offset === 0 : offset === this.text(block).length;
    const [from, to] = [Math.min(offset, offset + way), Math.max(offset, offset + way)];
    const given = isOne && !isEdge ? this.between(block, from, to) : range;
    if (this.ask(what, null, given)) return this;
    if (isOne && isEdge) throw new Error('The browser would join two paragraphs in a way of its own');
    this.change(given, '');
    this.told(what);
    return this;
  }

  /**
   * What a browser does by itself with what is chosen: everything between goes, with whatever lies there, and what is left of the
   * last paragraph comes up into the first.
   */
  takes() {
    const range = this.range();
    const { startContainer: from, startOffset, endContainer: to, endOffset } = range;
    const [first, last] = [this.block(from), this.block(to)];
    if (first === last) return this.change(range, '');
    const all = [...first.parentNode.children];
    from.replaceData(startOffset, from.data.length - startOffset, to.data.slice(endOffset));
    for (const element of all.slice(all.indexOf(first) + 1, all.indexOf(last) + 1)) element.remove();
    this.selection.collapse(from, startOffset);
  }

  // ---------- several keys for one letter ----------

  /** @param {string[]} steps what stands there after each key, the last one finished: `['´', 'é']` */
  compose(steps) {
    for (const step of steps) this.begins(step);
    return this.ends();
  }
  /** The letter isn't finished, and looks like this so far. @param {string} step */
  begins(step) {
    if (!this.half) {
      this.browser.fire(this.box, 'compositionstart');
      this.takes(); // what is chosen, and nobody can stop it
      let { startContainer: node, startOffset: at } = this.range();
      if (node.nodeType !== 3) {
        node.replaceChildren(this.browser.document.createTextNode(''));
        [node, at] = [node.firstChild, 0];
        this.selection.collapse(node, 0);
      }
      this.half = { node, at, words: '' };
    }
    const { half } = this;
    const { focusNode, focusOffset, placed } = this.selection;
    const end = half.at + half.words.length;
    if (!half.node.isConnected || half.node.data.slice(half.at, end) !== half.words || focusNode !== half.node || focusOffset !== end || (half.placed ?? placed) !== placed) throw new Error('The letter being put together was disturbed');
    this.browser.fire(this.box, 'beforeinput', { inputType: 'insertCompositionText', data: step, isComposing: true, getTargetRanges: () => [] });
    half.node.replaceData(half.at, half.words.length, step);
    half.words = step;
    this.selection.collapse(half.node, half.at + step.length);
    half.placed = this.selection.placed;
    this.told('insertCompositionText', step, true);
    return this;
  }
  ends() {
    const { words } = this.half;
    this.half = null;
    this.browser.fire(this.box, 'compositionend', { data: words });
    return this;
  }

  // ---------- from elsewhere, and back ----------

  /** @param {string} text @param {string} [html] what it looked like where it came from */
  paste(text, html = `<p style="color:red">${text}</p>`) {
    const clipboardData = { getData: (kind) => (kind === 'text/plain' ? text : html) };
    if (!this.browser.fire(this.box, 'paste', { clipboardData }).prevented) throw new Error('The browser would paste it with all its looks');
    return this;
  }

  /** Let go of over a letter. What was chosen before stays chosen while it is dragged. @param {string} text @param {[any, number]} at @param {'range' | 'position'} [way] how this browser says where */
  drop(text, [words, offset], way = 'range') {
    const { document } = this.browser;
    const [node, at] = this.spot(typeof words === 'string' ? this.para(words) : words, offset);
    document.caretRangeFromPoint = way === 'range' ? () => ({ startContainer: node, startOffset: at }) : undefined;
    document.caretPositionFromPoint = way === 'position' ? () => ({ offsetNode: node, offset: at }) : undefined;
    const dataTransfer = { getData: (kind) => (kind === 'text/plain' ? text : `<b>${text}</b>`) };
    if (!this.browser.fire(this.box, 'drop', { dataTransfer, clientX: 0, clientY: 0 }).prevented) throw new Error('The browser would drop it with all its looks');
    return this;
  }

  /** ⌘Z, or ⇧⌘Z */
  undo(more = {}) {
    if (!this.browser.press('z', { metaKey: true, ...more }).prevented) throw new Error('The browser would undo in a way of its own');
    return this;
  }
  redo() {
    return this.undo({ shiftKey: true });
  }
}
