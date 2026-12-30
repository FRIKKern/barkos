/**
 * What a menu may ask a browser to do with words, and what was last copied. The browser can say no to both.
 *
 * As in Chrome, what is asked for in this way doesn't come by `beforeinput`: on a page it would go past the hand, so a test
 * hears of it if anybody tries.
 *
 * What can be undone is one list for the whole page, as in Chrome: its words and all its fields, the last first, whoever has
 * the keys. ⌘Z and the menu take from the same one.
 */
export function giveCommands(document, window) {
  const past = { back: [], on: [] };
  const field = () => (['input', 'textarea'].includes(document.activeElement.tag) ? document.activeElement : null);
  const chosen = (one) => [one.selectionStart ?? one.value.length, one.selectionEnd ?? one.value.length];
  const tell = (one, inputType) => one.isConnected && document.tells(one, 'input', { inputType });
  /** @param {any} box what was written in @param {(isBack: boolean) => void} go */
  const wrote = (box, go) => {
    past.back.push({ box, go });
    past.on = [];
  };
  const put = (one, words, inputType) => {
    const [from, to] = chosen(one);
    const was = one.value;
    const is = was.slice(0, from) + words + was.slice(to);
    wrote(one, (isBack) => (one.value = isBack ? was : is));
    one.value = is;
    one.selectionStart = one.selectionEnd = from + words.length;
    tell(one, inputType);
  };
  const turn = (from, to, inputType) => {
    const step = past[from].pop();
    if (!step) return false;
    past[to].push(step);
    step.box.focus(); // the caret goes to where it was written
    step.go(from === 'back');
    tell(step.box, inputType);
    return true;
  };
  const copy = () => {
    if (!document.mayCopy) return false;
    const one = field();
    document.copied = one ? one.value.slice(...chosen(one)) : wordsIn(document.selection, document.body);
    return true;
  };
  const does = {
    copy,
    cut: (one) => copy() && (put(one, '', 'deleteByCut'), true),
    insertText: (one, words) => (put(one, words, 'insertText'), true),
    undo: () => turn('back', 'on', 'historyUndo'),
    redo: () => turn('on', 'back', 'historyRedo'),
    selectAll: () => (chooseAll(document), true),
  };
  Object.assign(document, {
    mayCopy: true,
    mayPaste: true,
    copied: '',
    queryCommandEnabled: (what) => past[what === 'undo' ? 'back' : 'on'].length > 0,
    wrote,
    /** From the keys, in the field that has them. */
    writes(words) {
      const one = field();
      if (!document.tells(one, 'beforeinput', { inputType: 'insertText', data: words }).prevented) put(one, words, 'insertText');
    },
    /** ⌘Z and ⇧⌘Z, when nobody has taken the key, and the browser's own menu. As in Chrome, it asks where the words were written, and not where the caret is. */
    turns(what) {
      const inputType = what === 'undo' ? 'historyUndo' : 'historyRedo';
      const { activeElement } = document;
      const at = past[what === 'undo' ? 'back' : 'on'].at(-1)?.box ?? activeElement;
      const isAsked = document.queryCommandEnabled(what) && (field() || activeElement.getAttribute('contenteditable') === 'true');
      if (!isAsked || !document.tells(at, 'beforeinput', { inputType }).prevented) does[what]();
    },
    execCommand(what, _, words) {
      if (!field() && what !== 'copy' && what !== 'selectAll') throw new Error(`The browser would ${what} on the page in a way of its own`);
      return does[what](field(), words);
    },
  });
  window.navigator.clipboard = { readText: async () => (document.mayPaste ? document.copied : Promise.reject(new Error('NotAllowedError'))) };
}

const textsIn = (box) => box.childNodes.flatMap((node) => (node.nodeType === 3 ? [node] : textsIn(node)));

function wordsIn(selection, box) {
  const { startContainer: from, startOffset, endContainer: to, endOffset } = selection.getRangeAt();
  const texts = textsIn(box);
  return texts.slice(texts.indexOf(from), texts.indexOf(to) + 1).map(({ data }, i, all) => data.slice(i ? 0 : startOffset, i === all.length - 1 ? endOffset : undefined)).join('\n');
}

function chooseAll(document) {
  const texts = textsIn(document.activeElement);
  document.selection.setBaseAndExtent(texts[0], 0, texts.at(-1), texts.at(-1).data.length);
}
