import { become, looksLike } from '../../desk/dom.js';
import { cannot, dim, facts, go, tale, top } from '../../desk/answer.js';
import { untold } from '../../desk/told.js';
import { draw, fill, html, icon } from '../../html.js';
import { onTopOf } from '../../store/edits.js';
import { tickedBy } from '../shared/ticked.js';

/** Pictures: the still from edge to edge, its state, and one thing to do under it. */

const media = (name) => new URL(`../../../media/${name}.jpg`, import.meta.url).href;

/** @param {{ photo: string }} picture @param {string} theme */
function photograph({ photo }, theme) {
  const small = (one) => media(`${photo}-${one}-480`);
  return html`<img decoding="sync" src="${media(`${photo}-${theme}`)}" data-dark="${media(`${photo}-dark`)}" data-light="${media(`${photo}-light`)}" data-small="${small(theme)}" data-small-dark="${small('dark')}" data-small-light="${small('light')}" alt="Kelvin Two">`;
}

/** What can be done with the still, and by whom. @param {any} desk */
function approving(desk) {
  const picture = () => desk.content.one('picture', 'still');
  const task = () => desk.content.one('task', picture()?.task);
  return {
    picture,
    /** What it takes to approve it may have been deleted. */
    gone: () => (!picture()?.photo ? 'The picture is gone' : !task() ? 'The task is gone' : ''),
    approver: () => desk.person(picture()?.approver),
    isApproved: () => task()?.state === 'done',
    /** Whoever did it, and not whoever was asked to. */
    approvedBy: () => tickedBy(desk, task().id),
    isMine: () => desk.who() === picture()?.approver,
    /** @param {HTMLElement | null} button */
    approve: (button) => desk.perform(button, 'Approved', { label: 'Approve the still', edits: [onTopOf(task(), { state: 'done' })] }),
    /** Whoever is asked is told on their own desk (see `tells`). Whoever has none isn't, and then it is only noted. @param {HTMLElement | null} button */
    remind(button) {
      const person = desk.person(picture().approver);
      const { short } = person;
      const why = untold(desk, person);
      const landed = why ? () => desk.note(`Noted. ${short} isn’t told: ${why}`) : undefined;
      desk.perform(button, why ? 'Noted' : 'Reminded', { label: `Remind ${short}`, edits: [onTopOf(picture(), { reminded: desk.time.moment() })] }, { landed });
    },
    /** When it was done, or nothing. */
    reminded: () => picture()?.reminded && `${untold(desk, desk.person(picture().approver)) ? 'Reminder noted' : 'Reminded'} ${desk.time.said(picture().reminded)}`,
  };
}

class Still {
  /** @param {any} host */
  constructor(host) {
    this.host = host;
    this.approving = approving(host);
    fill(host.element, html`<div class="film"><div class="still">${this.approving.picture()?.photo && photograph(this.approving.picture(), host.theme())}</div></div>`);
    this.film = host.element.firstElementChild;
    this.film.appendChild(this.state());
    const follow = ({ moment }) => {
      if (moment === 'near' && !looksLike(this.line(), this.state())) host.moves.near([this.line()]);
      if (moment === 'land') this.follow();
    };
    host.watch({ type: 'picture' }, follow);
    host.watch({ type: 'task' }, follow);
    host.element.addEventListener('click', (event) => this.click(event));
  }

  state() {
    const { approvedBy, approver, gone, isApproved, isMine, reminded } = this.approving;
    const { short } = approver();
    const next = reminded() ? html`<span class="sent">${icon('check', 14)}${reminded()}</span>` : html`<button class="bt" data-act="remind">Remind ${short}</button>`;
    let inside = html`<span>Waiting for ${short}</span><span class="grow"></span>${next}`;
    if (isMine()) inside = html`<span>Waiting for your yes, ${short}</span><span class="grow"></span><button class="bt do" data-act="approve">Approve</button>`;
    if (isApproved()) inside = html`${icon('check')}<span>Approved${approvedBy() && ` by ${approvedBy()}`}</span>`;
    if (gone()) inside = html`<span>${gone()}</span>`;
    return draw(this.host.document, html`<div class="under${isApproved() && ' ok'}">${inside}</div>`);
  }

  /** What stands under the still. */
  line() {
    return /** @type {HTMLElement} */ (this.film.lastElementChild);
  }

  follow() {
    if (become(this.line(), this.state())) this.host.moves.turned([this.line()]);
  }

  click(event) {
    const button = event.target.closest('button');
    if (button && this.host.press.counts(event, button)) this.approving[button.dataset.act](button);
  }
}

/** @param {any} desk @returns {import('../../desk/lines.js').Line[]} */
function lines(desk) {
  const file = desk.content.one('file', 'still');
  if (!file) return [];
  const { approve, approver, gone, isApproved, isMine, picture, remind, reminded } = approving(desk);
  const { short, title } = approver();
  const only = `Only ${short} can approve it.`;
  const why = untold(desk, approver());
  const how = why ? `This is only noted: ${why}.` : `${short} gets a note on their own desk.`;
  const todo = () => {
    if (isApproved() || gone()) return go(desk, 'enter', 'Open', { soft: true });
    if (isMine()) return go(desk, 'approve', 'Approve');
    return reminded() ? cannot(reminded(), only) : go(desk, 'remind', `Remind ${short}`, { soft: true, why: `${only} ${how}` });
  };
  const answer = () => [
    top(file.title, dim('Pictures')),
    picture()?.photo && html`<div class="thumb">${photograph(picture(), desk.theme())}</div>`,
    gone() ? tale(`${gone()}.`) : facts([['State', isApproved() ? 'Approved' : 'Not approved'], ['Task for', title]]),
    todo(),
  ];
  const acts = {
    remind,
    approve(button) {
      desk.open(file.id);
      approve(button);
    },
  };
  const about = gone().toLowerCase() || (isApproved() ? 'approved' : `waiting for ${short}`);
  return [{ group: 'Files', order: file.order, title: file.title, about: `Pictures · ${about}`, icon: 'image', words: file.words, first: true, answer, enter: () => desk.open(file.id), acts }];
}

/** A reminder is for whoever can approve the still, until it is done. @param {any} desk @param {import('../../store/contract.js').Edit} edit what somebody else has done */
function tells(desk, { type, set }) {
  const { gone, isApproved, picture } = approving(desk);
  const file = desk.content.one('file', 'still');
  const isForYou = type === 'picture' && set?.reminded && file && !gone() && !isApproved() && picture().approver === desk.me;
  return isForYou ? { file: file.id, what: `reminded you: ${file.title} is waiting for your yes` } : null;
}

export const pictures = {
  id: 'pictures',
  name: 'Pictures',
  icon: 'pictures',
  mark: 'image',
  opens: ['picture'],
  holds: 'picture',
  size: () => [560, 352],
  lines,
  tells,
  mount(host) {
    const still = new Still(host);
    return { viewed: () => still.follow(), unmount: () => host.stop() };
  },
};
