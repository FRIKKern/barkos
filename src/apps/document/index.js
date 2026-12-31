import { dim, facts, go, tale, top } from '../../desk/answer.js';
import { fill, html } from '../../html.js';
import { deciding } from '../shared/deciding.js';
import { byMenu } from './by-menu.js';
import { Page } from './page.js';
import { writing } from './writing/begin.js';

/** Agility: pages people write together. */

/** @param {any} desk @param {any} file @param {boolean} first @returns {import('../../desk/lines.js').Line} */
function line(desk, file, first) {
  const page = desk.content.one('page', file.id);
  const here = () => (desk.here.areOthers ? desk.here.inFile(file).map(({ short }) => short) : file.people.map((id) => desk.person(id).short));
  const answer = () => [
    top(file.title, file.status && dim(file.status)),
    (!page || page.lead) && tale(page ? page.lead : 'The page is gone.'),
    here().length > 0 && facts([['Here now', here().join(', ')]]),
    go(desk, 'enter', 'Open', { soft: true }),
  ];
  return { group: 'Files', order: file.order, title: file.title, about: file.status ? `Agility · ${file.status.toLowerCase()}` : 'Agility', icon: 'document', words: file.words, first, answer, enter: () => desk.open(file.id) };
}

/** Every page is found by its name, and the first one is offered before anything has been written. @param {any} desk */
const lines = (desk) => desk.content.all('file').filter(({ kind }) => kind === 'page').map((file, i) => line(desk, file, !i));

/** A page with nothing on it but a name, which is chosen: what is written first takes its place. @param {any} desk what an app may ask for */
function make(desk) {
  const files = desk.content.all('file');
  const names = new Set(files.map((file) => file.title));
  let title = 'Untitled';
  for (let n = 2; names.has(title); n++) title = `Untitled ${n}`;
  const id = crypto.randomUUID();
  const order = Math.max(...files.map((file) => file.order ?? 0)) + 1;
  desk.commit({ label: `Make ${title}`, edits: [{ type: 'page', id, set: { title } }, { type: 'file', id, set: { kind: 'page', title, people: [], order } }] });
  desk.open(id).work.name();
}

export const document = {
  id: 'document',
  name: 'Agility',
  icon: 'agility',
  mark: 'document',
  opens: ['page'],
  holds: 'page',
  makes: { name: 'Page', run: make },
  shares: true,
  writes: ['passage', 'page'],
  size: () => [816, 727],
  lines,
  met: (desk, met) => (met.type === 'decision' ? deciding(desk).met(met) : undefined),
  resume(host) {
    if (host.content.one('page', host.file.id)) writing(host).paper.open();
  },
  mount(host) {
    if (!host.content.one('page', host.file.id)) {
      const isKept = host.writing.drafts(host.file.id).any();
      fill(host.element, html`<div class="empty">The page is gone${isKept && '. What you wrote there last is kept in this browser'}</div>`);
      return { unmount: () => host.stop() };
    }
    const page = new Page(host);
    return {
      write() {
        const { hand, paper } = page.face;
        if (page.isStory || hand.isWriting || paper.composing) return;
        const para = paper.shown().find((one) => one.type === 'passage') ?? paper.paras.get('title');
        hand.goTo(hand.caret.chosen()?.end ?? { para, offset: para.text.length });
      },
      /** The first letter, when nobody has the keys. The browser has nowhere to write it, so it is done here. @param {KeyboardEvent} event @param {boolean} [isAsked] somebody has opened the page: it needn’t have been written on before */
      letter(event, isAsked) {
        const { hand } = page.face;
        hand.goOn();
        if (isAsked) this.write();
        const end = hand.isWriting && hand.caret.chosen()?.end;
        if (end) hand.replace(event, { start: end, end }, [event.key], true); // what was chosen before the tap stays
      },
      writing: byMenu(page.face.hand, host.document),
      name: () => page.name(),
      stands: () => page.markets.filter(({ id }) => page.rowOf(id)),
      reopen: () => page.reopen(),
      viewed: () => page.showDecision(),
      focus: () => page.face.hand.goOn(),
      show: ({ row, para, field }) => (para ? page.goTo(para, field) : page.face.cursors?.goTo(row)),
      unmount: () => {
        page.paper.leave(page.face);
        page.face.cursors?.stop();
        host.stop();
      },
    };
  },
};
