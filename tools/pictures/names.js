/**
 * What just happened is said under the windows, and must be seen whole and cover neither of them. Runs in the page. @returns what is wrong
 */
export const SAID = `(() => {
  const note = document.querySelector('.note:not(.leaving)')?.getBoundingClientRect();
  if (!note) return '';
  if (note.left < 0 || note.right > innerWidth || note.bottom > innerHeight) return 'what is said isn’t seen whole';
  for (const window of document.querySelectorAll('.win')) {
    const box = window.getBoundingClientRect();
    if (Math.min(box.right, note.right) > Math.max(box.left, note.left) && Math.min(box.bottom, note.bottom) > Math.max(box.top, note.top)) return 'what is said begins at ' + note.top + ' and lies over “' + window.querySelector('.title').textContent + '”, which ends at ' + box.bottom;
  }
  return '';
})()`;

/** What the README asks you to look at must be seen whole: Italy's row, the first sentence about where we stand, and the table on the page. Runs in the page. @returns what is wrong */
export const SEEN = `(() => {
  const isIn = (box, edge) => box.width > 0 && box.left >= edge.left - 0.5 && box.right <= edge.right + 0.5 && box.top >= edge.top - 0.5 && box.bottom <= edge.bottom + 0.5;
  const row = document.querySelector('.win.sheets [data-market="IT"]');
  if (!row || !isIn(row.getBoundingClientRect(), row.closest('.rows').getBoundingClientRect())) return 'Italy isn’t seen whole';
  const words = document.querySelector('.win.document [data-para="launch-stand"]')?.firstChild;
  const end = words?.nodeType === 3 ? words.data.indexOf('.') + 1 : 0;
  if (!end) return 'the page doesn’t say where we stand';
  const range = document.createRange();
  range.setStart(words, 0);
  range.setEnd(words, end);
  const page = words.parentNode.closest('.page');
  const edge = page.getBoundingClientRect();
  if (![...range.getClientRects()].every((line) => isIn(line, edge))) return 'the sentence “' + words.data.slice(0, end) + '” isn’t seen whole';
  const table = page.querySelector('.live');
  return table && isIn(table.getBoundingClientRect(), edge) ? '' : 'the table on the page isn’t seen whole';
})()`;

/** Where the two windows and every market in the table stand. Runs in the page. */
export const PLACES = `[...document.querySelectorAll('.win, .win.sheets .tr')].map((one) => { const { x, y, width, height } = one.getBoundingClientRect(); return [one.dataset.file ?? one.dataset.market, x, y, width, height].map((part) => (typeof part === 'number' ? Math.round(part) : part)).join(' '); }).sort().join('; ')`;

/**
 * The names beside the cursors on the page: each must be seen whole, and lie on nobody's words. Runs in the page. A name may touch
 * the line it belongs to by a px or two. On a narrow page only the first letter of “Aiko” is drawn, though all of it is in the text.
 * @returns what is wrong
 */
export const NAMES = `(() => {
  const page = document.querySelector('.win.document .page');
  const [edge, names] = [page.getBoundingClientRect(), [...page.querySelectorAll('.tag')]];
  if (!names.some((name) => name.textContent === 'Aiko')) return 'Aiko isn’t there';
  for (const name of names) {
    const box = name.getBoundingClientRect();
    if (box.top >= edge.bottom) continue; // further down the page than is seen
    if (!box.width || box.left < edge.left || box.right > edge.right || box.top < edge.top || (box.bottom > edge.bottom && name.textContent === 'Aiko')) return name.textContent + ' isn’t seen whole';
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (name.contains(node) || !node.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const one of range.getClientRects()) if (Math.min(one.right, box.right) > Math.max(one.left, box.left) && Math.min(one.bottom, box.bottom) - Math.max(one.top, box.top) > box.height / 3) return name.textContent + ' lies over “' + node.data + '”';
    }
  }
  return '';
})()`;
