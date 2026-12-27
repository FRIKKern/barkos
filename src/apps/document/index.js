import { dim, facts, go, tale, top } from '../../desk/answer.js';
import { fill, html } from '../../html.js';
import { deciding } from '../shared/deciding.js';
import { byMenu } from './by-menu.js';
import { Page } from './page.js';

/** Agility: pages people write together. */

/** @param {any} desk @returns {import('../../desk/lines.js').Line[]} */
function lines(desk) {
  const file = desk.content.one('file', 'launch');
  if (!file) return [];
  const page = desk.content.one('page', file.id);
  const here = () => (desk.here.areOthers ? desk.here.inFile(file).map(({ short }) => short) : file.people.map((id) => desk.person(id).short));
  const answer = () => [
    top(file.title, dim(file.status)),
    tale(page ? page.lead : 'The page is gone.'),
    here().length > 0 && facts([['Here now', here().join(', ')]]),
    go('enter', 'Open', { soft: true }),
  ];
  return [{ group: 'Files', order: file.order, title: file.title, about: `Agility · ${file.status.toLowerCase()}`, icon: 'document', words: file.words, first: true, answer, enter: () => desk.open(file.id) }];
}

export const document = {
  id: 'document',
  name: 'Agility',
  icon: 'agility',
  mark: 'document',
  opens: ['page'],
  shares: true,
  writes: ['passage', 'page'],
  size: () => [816, 777],
  lines,
  met: (desk, met) => (met.type === 'decision' ? deciding(desk).met(met) : undefined),
  mount(host) {
    if (!host.content.one('page', host.file.id)) {
      const isKept = host.writing.drafts(host.file.id).any();
      fill(host.element, html`<div class="empty">The page is gone${isKept && '. What you wrote there last is kept in this browser'}</div>`);
      return { unmount: () => host.stop() };
    }
    const page = new Page(host);
    return {
      writing: byMenu(page.face.hand, host.document),
      reopen: () => page.reopen(),
      viewed: () => page.showDecision(),
      show: ({ row }) => page.face.cursors?.goTo(row),
      unmount: () => {
        page.paper.leave(page.face);
        page.face.cursors?.stop();
        host.stop();
      },
    };
  },
};
