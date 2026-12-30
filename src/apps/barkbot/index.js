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

/** @param {any} _desk @param {any} work what stands in the window */
function menu(_desk, { tabs } = /** @type {any} */ ({})) {
  if (!tabs) return {};
  const { front } = tabs;
  return {
    view: [
      { text: 'Close Tab', run: front && (() => tabs.close(front)) },
      { text: 'Keep Tab', run: front?.isPreview ? () => tabs.keep(front) : undefined },
      { text: front?.isPinned ? 'Unpin Tab' : 'Pin Tab', run: front && (() => tabs.pin(front)) },
    ],
  };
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
  menu,
  mount(host) {
    if (!host.talk) {
      fill(host.element, html`<div class="empty">BarkBot isn’t connected to this desk yet</div>`);
      return { stands: () => ({}), unmount: () => host.stop() };
    }
    const talking = new Talking(host);
    const { tabs } = talking;
    /** Whoever was in the file last has the keys there, and so has everybody where it is all there is to see. */
    const focus = () => (tabs.isAlone || (tabs.isInside && tabs.work) ? tabs.focus() : talking.focus());
    return {
      tabs,
      /** What the Edit menu and ⌘Z can do where the keys are. */
      get writing() {
        return tabs.hasKeys ? tabs.work?.writing : undefined;
      },
      save: (how) => tabs.work?.save?.(how),
      viewed: () => tabs.viewed(),
      /** ⌘W goes to the tab first, if the keys are in it, or nobody has them and you are. */
      closeInside() {
        const { activeElement, body } = host.document;
        if (!tabs.front || !(tabs.hasKeys || (tabs.isInside && activeElement === body))) return false;
        tabs.close(tabs.front);
        return true;
      },
      stands: () => talking.stands(),
      show({ ask }) {
        talking.ask(ask);
        if (!host.press.byFinger) talking.focus(); // the window came with the keys where they were last
      },
      focus,
      write: focus, // a finger that opens the window has not asked for the keys
      letter(event, isAsked) {
        if (tabs.isInside && tabs.work?.letter) tabs.work.letter(event, isAsked || tabs.isAlone);
        else focus(); // the browser writes it where the keys are then
      },
      reopen() {
        talking.keepUp();
        tabs.work?.reopen?.();
      },
      unmount: () => {
        talking.stop();
        host.stop();
      },
    };
  },
};
