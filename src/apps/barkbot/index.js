import { go, tale, top } from '../../desk/answer.js';
import { fill, html } from '../../html.js';
import { Talking } from './talking.js';

/** BarkBot: conversations about what stands on the desk. Where nobody answers, the window says so. */

/** @param {any} desk @returns {import('../../desk/lines.js').Line[]} */
function lines(desk) {
  const { talk } = desk;
  const about = talk ? 'Ask about the launch' : 'Not connected here yet';
  const line = { group: 'Files', order: 90, title: 'BarkBot', about, icon: 'comment', words: 'ask chat' };
  const answer = () => [top('BarkBot'), tale(talk ? 'Answers from what stands on this desk. Whatever an answer rests on can be opened.' : 'BarkBot isn’t connected to this desk yet.'), go(desk, 'enter', 'Open BarkBot', { soft: true })];
  const questions = (talk?.offers() ?? []).map((ask, i) => ({
    group: 'Actions',
    order: 20 + i,
    title: ask,
    about: 'BarkBot',
    icon: 'comment',
    words: 'ask',
    answer: () => [top(ask), tale('BarkBot works it out from what stands on this desk now.'), go(desk, 'enter', 'Ask BarkBot', { soft: true })],
    enter: () => desk.open('barkbot', { ask }),
  }));
  return [{ ...line, answer, enter: () => desk.open('barkbot') }, ...questions];
}

export const barkbot = {
  id: 'barkbot',
  name: 'BarkBot',
  icon: 'barkbot',
  mark: 'comment',
  opens: ['barkbot'],
  own: { id: 'barkbot', kind: 'barkbot', title: 'BarkBot', people: [] },
  size: (low) => [840, low ? 540 : 640],
  least: { w: 320, h: 320 },
  lines,
  mount(host) {
    if (!host.talk) {
      fill(host.element, html`<div class="empty">BarkBot isn’t connected to this desk yet</div>`);
      return { stands: () => ({}), unmount: () => host.stop() };
    }
    const talking = new Talking(host);
    return {
      stands: () => talking.stands(),
      show: ({ ask }) => talking.ask(ask),
      focus: () => talking.focus(),
      write: () => talking.focus(), // a finger that opens the window has not asked for the keys
      letter: () => talking.focus(), // the browser writes it where the keys are then
      reopen: () => talking.keepUp(),
      unmount: () => {
        talking.stop();
        host.stop();
      },
    };
  },
};
