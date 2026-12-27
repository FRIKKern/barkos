import { History } from './history.js';
import { Paper } from './paper.js';

/**
 * What goes on when the window is closed: the paper, and what this person can take back. It is saved when the page is hidden,
 * and the desk saves it when the page is left.
 * @param {any} host what the app may ask for
 */
export function begin({ file, content, writing: { store, drafts, window } }) {
  const paper = new Paper({ page: file.id, title: file.title, store, all: content.all, window, drafts: drafts(file.id) });
  const save = () => paper.save(true);
  window.document.addEventListener('visibilitychange', () => window.document.hidden && save());
  return { paper, history: new History(paper, () => window.performance.now()), choices: new Map(), save };
}
