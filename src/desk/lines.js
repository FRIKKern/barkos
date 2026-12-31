import { html } from '../html.js';
import { onTopOf } from '../store/edits.js';
import { dim, facts, go, tale, top } from './answer.js';
import { untold } from './told.js';

/**
 * What ⌘K can offer: lines from every app, and a few from the desk itself.
 *
 * @typedef {object} Line
 * @property {'Files' | 'People' | 'Actions' | 'Tasks' | string} group
 * @property {number} order its place in the group
 * @property {string} title
 * @property {string} about
 * @property {string} [icon] a small icon, or
 * @property {any} [person] a person's disc
 * @property {string} [words] more words it is found by
 * @property {boolean} [first] offered before anything has been written
 * @property {() => import('../html.js').Piece[]} answer what stands beside it when it is chosen
 * @property {(button: HTMLElement | null) => void} [enter] what Enter does; without it there is nothing behind the name
 * @property {boolean} [presses] Enter presses the answer's button, and the button says so
 * @property {Record<string, (button: HTMLElement) => void>} [acts] what the other buttons in the answer do
 */

const GROUPS = ['Files', 'People', 'Actions', 'Tasks'];
const MOST = 5; // of each kind, when something has been written
const FIRST = 8;

/** @param {Line} line @param {string[]} parts */
const fits = ({ title, about, words = '' }, parts) => {
  const text = ` ${title} ${about} ${words}`.toLowerCase();
  return parts.every((part) => text.includes(` ${part}`));
};

/** @param {Line[]} lines @param {string} written @returns {Line[]} */
export function choose(lines, written) {
  const parts = written.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const place = ({ group, order }) => Math.max(0, GROUPS.indexOf(group)) * 1000 + order;
  const sorted = [...lines].sort((a, b) => place(a) - place(b));
  if (!parts.length) return sorted.filter((line) => line.first).slice(0, FIRST);
  const seen = {};
  return sorted.filter((line) => fits(line, parts) && (seen[line.group] = (seen[line.group] ?? 0) + 1) <= MOST);
}

/** @param {import('./desk.js').Desk} desk @returns {Line[]} */
export function deskLines(desk) {
  const { look } = desk;
  const other = desk.viewers.find((person) => person.id !== desk.viewer && (desk.viewer === desk.me || person.id === desk.me));
  const away = desk.viewer === desk.me;
  const dark = look.theme === 'dark';
  return [
    other && {
      group: 'Actions',
      order: 10,
      title: away ? `View as ${other.short}` : `Stop viewing as ${desk.person(desk.viewer).short}`,
      about: away ? `See what ${other.short} can do` : 'Back to you',
      icon: 'people',
      words: 'approve',
      answer: () => [
        top(away ? `View as ${other.short}` : `Stop viewing as ${desk.person(desk.viewer).short}`),
        tale(away ? `${other.short} approves the still, and can’t decide on the units. You are still the one at the keyboard, and the menu bar says so.` : 'Your own buttons come back.'),
        go(desk, 'enter', away ? `View as ${other.short}` : 'Stop', { soft: true }),
      ],
      enter: () => desk.viewAs(other.id),
    },
    {
      group: 'Actions',
      order: 11,
      title: dark ? 'Use the light theme' : 'Use the dark theme',
      about: 'The whole desk',
      icon: dark ? 'sun' : 'moon',
      words: 'appearance dark light',
      answer: () => [top(dark ? 'Use the light theme' : 'Use the dark theme'), tale('Changes the whole desk at once. Your windows stay where they are.'), go(desk, 'enter', 'Change', { soft: true })],
      enter: () => look.to(),
    },
  ].filter(Boolean);
}

/** Put somebody's name on the list of one window. Where others can be, they are told: see told.js. @param {import('./desk.js').Desk} desk @param {any} file @returns {Line[]} */
export function shareLines(desk, file) {
  const { content } = desk;
  const tells = (person) => {
    const [{ short }, why] = [person, untold(desk, person)];
    if (why) return html`Puts ${short} on the list of <b>${file.title}</b>. ${short} isn’t told: ${why}.`;
    return html`${short} gets a note on their own desk, with a button that opens <b>${file.title}</b>.`;
  };
  return desk
    .others(content.all('person').map((person) => person.id))
    .filter((person) => !file.people.includes(person.id))
    .map((person) => ({
      group: `Share ${file.title} with`,
      order: person.order,
      title: person.title,
      about: person.role,
      person,
      first: true,
      answer: () => [top(person.title, person.role && dim(person.role)), tale(tells(person)), go(desk, 'enter', `Share with ${person.short}`)],
      presses: true,
      enter: (button) => desk.perform(button, 'Shared', { label: `Share ${file.title} with ${person.short}`, edits: [onTopOf(file, { people: [...file.people, person.id] })] }),
    }));
}

/** The line that leads to the ones above. @param {import('./desk.js').Desk} desk @param {any} file @param {number} order @returns {Line} */
export const shareLine = (desk, file, order) => ({
  group: 'Actions',
  order,
  title: `Share ${file.title}`,
  about: desk.here.areOthers ? 'Tell someone about it' : 'Put someone on its list',
  icon: 'share',
  words: 'uk',
  answer: () => [
    top(`Share ${file.title}`),
    tale(desk.here.areOthers ? 'Whoever has an account here gets a note on their own desk, with a button that opens this window.' : 'Puts a name on the list of this window. Nobody is told: nobody else can be on this desk.'),
    facts([['On its list', file.people.map((id) => desk.person(id).short).join(', ') || 'Nobody']]),
    go(desk, 'enter', 'Choose a person', { soft: true }),
  ],
  enter: () => desk.palette.share(file.id),
});
