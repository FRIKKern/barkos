/**
 * What is chosen on the page. It hangs on to the letters it stands between, as the rules for a browser's tree say: what is
 * put in before it pushes it along, what is put in right at it comes after it, and if its piece of text is taken away it
 * falls back to where that piece was.
 */
export class Selection {
  constructor(document) {
    this.document = document;
    /** @type {{ node: any, offset: number } | null} */
    this.anchor = null;
    /** @type {{ node: any, offset: number } | null} */
    this.focus = null;
  }

  get anchorNode() {
    return this.anchor?.node ?? null;
  }
  get anchorOffset() {
    return this.anchor?.offset ?? 0;
  }
  get focusNode() {
    return this.focus?.node ?? null;
  }
  get focusOffset() {
    return this.focus?.offset ?? 0;
  }
  get rangeCount() {
    return this.anchor ? 1 : 0;
  }

  get isCollapsed() {
    return this.anchor?.node === this.focus?.node && this.anchor?.offset === this.focus?.offset;
  }

  collapse(node, offset) {
    this.setBaseAndExtent(node, offset, node, offset);
  }
  setBaseAndExtent(from, start, to, end) {
    for (const [node, offset] of [[from, start], [to, end]]) {
      const most = node.nodeType === 3 ? node.data.length : node.childNodes.length;
      if (!(offset >= 0 && offset <= most)) throw new Error(`There is no place ${offset} in something with ${most}`);
      if (!node.isConnected) throw new Error('What is chosen isn’t on the page');
    }
    this.anchor = { node: from, offset: start };
    this.focus = { node: to, offset: end };
    this.placed = (this.placed ?? 0) + 1;
    this.say();
  }

  /** Told in a breath of its own, as a browser does, however many times it moved. */
  say() {
    if (this.saying) return;
    this.saying = true;
    queueMicrotask(() => {
      this.saying = false;
      for (const listen of this.document.listeners.get('selectionchange') ?? []) listen({ type: 'selectionchange' });
    });
  }

  /** From its beginning to its end, whichever way it was made. */
  getRangeAt() {
    const [a, b] = [this.anchor, this.focus];
    const isTurned = a.node === b.node ? a.offset > b.offset : isAfter(a, b);
    const [start, end] = isTurned ? [b, a] : [a, b];
    return { startContainer: start.node, startOffset: start.offset, endContainer: end.node, endOffset: end.offset };
  }

  // ---------- when the tree changes ----------

  get ends() {
    return [this.anchor, this.focus].filter(Boolean);
  }
  replaced(node, at, count, words) {
    for (const end of this.ends) {
      if (end.node !== node || end.offset <= at) continue;
      end.offset = end.offset <= at + count ? at : end.offset + words.length - count;
    }
  }
  removing(node) {
    const { parentNode } = node;
    const index = parentNode.childNodes.indexOf(node);
    for (const end of this.ends) {
      if (node.nodeType === 1 ? node.contains(end.node) : node === end.node) Object.assign(end, { node: parentNode, offset: index });
      else if (end.node === parentNode && end.offset > index) end.offset -= 1;
    }
  }
  inserted(node) {
    const index = node.parentNode.childNodes.indexOf(node);
    for (const end of this.ends) if (end.node === node.parentNode && end.offset > index) end.offset += 1;
  }
}

/** Whether one place comes after another on the page. */
function isAfter(a, b) {
  const way = ({ node, offset }) => {
    const steps = [offset];
    for (let one = node; one.parentNode; one = one.parentNode) steps.unshift(one.parentNode.childNodes.indexOf(one));
    return steps;
  };
  const [one, other] = [way(a), way(b)];
  const i = one.findIndex((step, at) => step !== other[at]);
  return i >= 0 && (one[i] ?? -1) > (other[i] ?? -1);
}
