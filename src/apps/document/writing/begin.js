import { History } from './history.js';
import { Paper } from './paper.js';

/**
 * What goes on when the window is closed: the paper, and what this person can take back. It is saved when the page is hidden,
 * and the desk saves it when the page is left.
 * @param {any} host what the app may ask for
 */
export function writing(host) {
  return host.lasting(`writing ${host.file.id}`, () => begin(host));
}

function begin({ file, content, whoElse, writing: { store, drafts, window } }) {
  const paper = new Paper({ page: file.id, title: file.title, store, all: content.all, window, drafts: drafts(file.id) });
  // A question can come while no window shows the page. It waits with the words that need it.
  const choices = new Map();
  const who = (para) => whoElse({ type: para.type, id: para.type === 'page' ? file.id : paper.idOf(para.id), field: para.field });
  paper.away.parted = (mine, theirs) => choices.set(theirs.id, { who: who(theirs), mine: mine.id });
  paper.away.cameBack = (para, isMine) => choices.set(para.id, { who: who(para), mine: null, isMine });
  const save = () => paper.save(true);
  window.document.addEventListener('visibilitychange', () => window.document.hidden && save());
  return { paper, history: new History(paper, () => window.performance.now()), choices, save };
}
