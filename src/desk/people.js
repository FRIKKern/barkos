import { draw, html } from '../html.js';

/** People: one letter, one disc in their own quiet hue. An agent is a square. */

/** Somebody's hue. Whoever has none of their own has a grey one, and so has an id that is no name: it would be written into a style. @param {string} id */
export const hue = (id) => (/^[a-z][\w-]*$/i.test(id) ? `var(--${id}, var(--scout))` : 'var(--scout)');

/** The first sign of a name, whole: an emoji can be made of several. @param {string} name */
const initial = (name) => [...new Intl.Segmenter().segment(name)][0]?.segment;

/** @param {{ id: string, title: string, agent?: boolean }} person */
export const disc = ({ id, title, agent }) => html`<span class="p${agent ? ' agent' : ''}" data-person="${id}" style="--c:${hue(id)}" title="${title}${agent ? ', agent' : ''}">${initial(title)}</span>`;

/** @param {Parameters<typeof disc>[0][]} people */
export const discs = (people) => html`<div class="pp">${people.map(disc)}</div>`;

/** Whoever has come comes up, and whoever has gone fades away. Nobody else moves. @param {HTMLElement} box @param {Parameters<typeof disc>[0][]} people @param {import('../motion/moves.js').Moves} moves */
export function followPeople(box, people, moves) {
  const { come, shut } = moves.T.light;
  const standing = new Map([...box.children].filter((one) => !one.classList.contains('leaving')).map((one) => [one.getAttribute('data-person'), /** @type {HTMLElement} */ (one)]));
  for (const person of people) {
    if (standing.delete(person.id)) continue;
    const fresh = draw(box.ownerDocument, disc(person));
    box.appendChild(fresh);
    moves.fade(fresh, 0, 1, come);
    moves.value(fresh, 's').set(0.5).to(1, { rest: moves.T.rest.freed });
  }
  for (const gone of standing.values()) {
    gone.classList.add('leaving');
    moves.fade(gone, null, 0, shut, () => gone.remove());
  }
}
