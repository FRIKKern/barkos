/**
 * The small icons, 16 by 16, in one line and one hand.
 *
 * The line is 1.5 wide, cut flat at its ends and rounded where it turns. Straight lines have
 * their edges on whole or half pixels, so they are sharp; a lone middle line sits at 7.75, not 8.
 * Show them at 16 or 32, on whole pixels. They take the colour of the text around them.
 */

/** @param {string} path @param {string} [more] */
const line = (path, more = '') =>
  `<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="butt" stroke-linejoin="round"><path d="${path}"/>${more}</g>`;
/** @param {string} shapes */
const solid = (shapes) => `<g fill="currentColor" stroke="none">${shapes}</g>`;

const ring = 'M8 2.25A5.75 5.75 0 1 1 8 13.75A5.75 5.75 0 1 1 8 2.25Z';
const box = 'M4.5 2.75H11.5A1.75 1.75 0 0 1 13.25 4.5V11.5A1.75 1.75 0 0 1 11.5 13.25H4.5A1.75 1.75 0 0 1 2.75 11.5V4.5A1.75 1.75 0 0 1 4.5 2.75Z';
const wide = 'M3.5 3.25H12.5A1.75 1.75 0 0 1 14.25 5V11A1.75 1.75 0 0 1 12.5 12.75H3.5A1.75 1.75 0 0 1 1.75 11V5A1.75 1.75 0 0 1 3.5 3.25Z';

/** Every small icon by name: what goes inside an svg of 16 by 16. */
export const icons = {
  /* window controls */
  close: line('M3.5 4.25L7.25 8L3.5 11.75M12.5 4.25L8.75 8L12.5 11.75'),
  minimise: line('M3 7.75H13'),
  expand: line('M8 3.75H12.25V8M8 12.25H3.75V8'),

  /* direction */
  'chevron-down': line('M4.25 6.25L8 10L11.75 6.25'),
  'chevron-right': line('M6.25 4.25L10 8L6.25 11.75'),
  'chevron-up-down': line('M4.75 6L8 2.75L11.25 6M4.75 10L8 13.25L11.25 10'),
  'arrow-up': line('M7.75 13.5V2.75M3.25 7.25L7.75 2.75L12.25 7.25'),
  'arrow-down': line('M7.75 2.5V13.25M3.25 8.75L7.75 13.25L12.25 8.75'),
  'arrow-return': line('M13.25 3V7.5A1.75 1.75 0 0 1 11.5 9.25H2.75M6.25 5.75L2.75 9.25L6.25 12.75'),
  undo: line('M2.75 5.75H9.75A3.5 3.5 0 0 1 9.75 12.75H6M6 2.5L2.75 5.75L6 9'),
  redo: line('M13.25 5.75H6.25A3.5 3.5 0 0 0 6.25 12.75H10M10 2.5L13.25 5.75L10 9'),
  'sort-up': line('M7.75 12V4.25M4.5 7.5L7.75 4.25L11 7.5'),
  'sort-down': line('M7.75 4V11.75M4.5 8.5L7.75 11.75L11 8.5'),

  /* doing */
  search: line('M7 2.25A4.75 4.75 0 1 1 7 11.75A4.75 4.75 0 1 1 7 2.25ZM10.4 10.4L14 14'),
  plus: line('M7.75 2.5V13M2.5 7.75H13'),
  cross: line('M4 4L12 12M12 4L4 12'),
  pin: line('M5 2.25H10.5M6 2.25V6.25L4 9.25H11.5L9.5 6.25V2.25M7.75 9.25V14'),
  more: solid('<circle cx="3.25" cy="8" r="1.25"/><circle cx="8" cy="8" r="1.25"/><circle cx="12.75" cy="8" r="1.25"/>'),
  share: line('M5.52 6.95L10.48 4.45M5.52 9.05L10.48 11.55', '<circle cx="3.75" cy="8" r="1.75"/><circle cx="12.25" cy="3.75" r="1.75"/><circle cx="12.25" cy="12.25" r="1.75"/>'),
  filter: line('M2 4.25H14M4.5 7.75H11.5M6.5 11.25H9.5'),
  check: line('M2.75 8.25L6.25 11.75L13.25 4.75'),
  link: line('M6.75 5.25H4.75A2.75 2.75 0 0 0 4.75 10.75H6.75M9.25 5.25H11.25A2.75 2.75 0 0 1 11.25 10.75H9.25M5.5 8H10.5').replace('<g ', '<g transform="rotate(-45 8 8)" '),
  command: line('M5.75 5.75H10.25V10.25H5.75ZM5.75 5.75H4.25A1.5 1.5 0 1 1 5.75 4.25ZM10.25 5.75V4.25A1.5 1.5 0 1 1 11.75 5.75ZM10.25 10.25H11.75A1.5 1.5 0 1 1 10.25 11.75ZM5.75 10.25V11.75A1.5 1.5 0 1 1 4.25 10.25Z'),

  /* state */
  circle: line(ring),
  'circle-dashed': line(ring).replace('<path ', '<path stroke-dasharray="2.6 1.9165" stroke-dashoffset="1.3" '),
  progress: line(ring) + solid('<path d="M8 4.75A3.25 3.25 0 0 1 8 11.25Z"/>'),
  task: line(ring + 'M5.25 8.25L7.25 10.25L10.75 6.25'),
  clock: line(ring + 'M7.75 4.5V8.25H10.75'),
  lock: line('M5.5 7.25H10.5A1.75 1.75 0 0 1 12.25 9V11.5A1.75 1.75 0 0 1 10.5 13.25H5.5A1.75 1.75 0 0 1 3.75 11.5V9A1.75 1.75 0 0 1 5.5 7.25ZM5.25 7.25V5A2.75 2.75 0 0 1 10.75 5V7.25'),
  sun: line('M7.75 1.5V3.25M7.75 12.25V14M1.5 7.75H3.25M12.25 7.75H14M3.33 3.33L4.57 4.57M10.93 10.93L12.17 12.17M3.33 12.17L4.57 10.93M10.93 4.57L12.17 3.33', '<circle cx="7.75" cy="7.75" r="2.25"/>'),
  moon: line('M13.5 9.25A5.75 5.75 0 1 1 6.75 2.5A4.9 4.9 0 0 0 13.5 9.25Z'),
  spark: line('M8 1.75C8.4 5.6 10.4 7.6 14.25 8C10.4 8.4 8.4 10.4 8 14.25C7.6 10.4 5.6 8.4 1.75 8C5.6 7.6 7.6 5.6 8 1.75Z'),

  /* things */
  columns: line(wide + 'M5.75 3.25V12.75M10.25 3.25V12.75'),
  table: line(box + 'M2.75 6.25H13.25M6.25 6.25V13.25'),
  image: line(box + 'M2.75 10.25L5.5 7.5L11.25 13.25') + solid('<circle cx="10" cy="6" r="1"/>'),
  sidebar: line(wide + 'M6.25 3.25V12.75'),
  document: line('M8.75 1.75H5.5A1.75 1.75 0 0 0 3.75 3.5V12.5A1.75 1.75 0 0 0 5.5 14.25H10.5A1.75 1.75 0 0 0 12.25 12.5V5.25ZM6 8.25H10M6 11.25H8.5'),
  folder: line('M1.75 5V11A1.75 1.75 0 0 0 3.5 12.75H12.5A1.75 1.75 0 0 0 14.25 11V7A1.75 1.75 0 0 0 12.5 5.25H8.5L6.5 3.25H3.5A1.75 1.75 0 0 0 1.75 5Z'),
  comment: line('M4.5 2.75H11.5A1.75 1.75 0 0 1 13.25 4.5V9A1.75 1.75 0 0 1 11.5 10.75H8.75L5.75 13.75V10.75H4.5A1.75 1.75 0 0 1 2.75 9V4.5A1.75 1.75 0 0 1 4.5 2.75Z'),
  people: line('M1.75 13.5C1.75 11.4 3.6 9.75 6 9.75S10.25 11.4 10.25 13.5M10.5 2.6A2.1 2.1 0 0 1 10.5 6.6M12 10.1C13.4 10.7 14.25 12 14.25 13.5', '<circle cx="6" cy="4.6" r="2.1"/>'),
  brush: line('M7.4 8.6L13.75 2.25M6.25 8A2.75 2.75 0 0 1 9 10.75C9 12.9 6.6 13.6 2.25 13.6C3.2 12.9 3.5 12 3.5 10.75A2.75 2.75 0 0 1 6.25 8Z'),
};

/**
 * One small icon as markup, ready to put in a page.
 * It says nothing to a screen reader: the button around it carries the words.
 * @param {keyof typeof icons} name
 * @param {number} [size]
 */
export function icon(name, size = 16) {
  if (!Object.hasOwn(icons, name)) throw new Error(`There is no icon called "${name}"`);
  return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true">${icons[name]}</svg>`;
}
