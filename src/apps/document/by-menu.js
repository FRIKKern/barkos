const LINES = /[\r\n\u2028\u2029]+/;

/**
 * What the Edit menu can do in the words of a page. They go the same way as from the keys, so ⌘Z knows of them all.
 * @param {import('./writing/hand.js').Hand} hand @param {Document} document
 */
export const byMenu = (hand, document) => ({
  isHere: () => hand.isWriting,
  get canUndo() {
    return hand.canTurn(true);
  },
  get canRedo() {
    return hand.canTurn(false);
  },
  undo: () => hand.turn(null, true),
  redo: () => hand.turn(null, false),
  get hasChosen() {
    const chosen = hand.caret.chosen();
    return Boolean(chosen) && (chosen.start.para !== chosen.end.para || chosen.start.offset !== chosen.end.offset);
  },
  /** The browser would take the block of markets along, so it only copies, and the hand takes the words away. */
  cut() {
    const chosen = hand.caret.chosen();
    if (!chosen || !document.execCommand('copy')) return false;
    hand.replace(null, chosen, ['']);
    return true;
  },
  /** Only the words, a paragraph for each line, as from the keys. */
  paste(words) {
    const chosen = hand.caret.chosen();
    if (chosen) hand.replace(null, chosen, words.split(LINES));
  },
  all: () => document.execCommand('selectAll'),
});
