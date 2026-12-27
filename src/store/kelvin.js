/**
 * Invented content, one set of facts for every window. Kelvin makes a small thermostat; Kelvin Two ships in January.
 *
 * @typedef {import('./contract.js').Doc} Doc
 */

/** Fourteen days, 1 to 14 January; the 2nd, 3rd, 9th and 10th are a weekend. The two short markets took off, and Switzerland fell when customs stopped it. */
const SHAPES = {
  DE: [61, 40, 36, 66, 72, 70, 83, 91, 64, 52, 78, 74, 86, 82],
  GB: [22, 18, 17, 24, 25, 27, 30, 58, 71, 69, 84, 92, 96, 100],
  FR: [44, 30, 26, 52, 55, 49, 58, 63, 57, 61, 88, 79, 70, 66],
  NO: [30, 26, 28, 44, 88, 100, 81, 66, 47, 42, 45, 41, 38, 36],
  SE: [38, 29, 30, 42, 66, 90, 78, 61, 44, 39, 46, 43, 42, 40],
  NL: [86, 60, 52, 80, 71, 69, 60, 62, 38, 41, 58, 66, 73, 79],
  IT: [20, 16, 15, 22, 21, 24, 23, 26, 22, 25, 48, 77, 91, 100],
  DK: [100, 78, 74, 90, 84, 80, 71, 66, 44, 40, 52, 47, 45, 42],
  ES: [48, 34, 30, 44, 40, 18, 47, 55, 41, 43, 66, 70, 78, 83],
  CH: [60, 44, 42, 68, 72, 76, 78, 81, 58, 55, 49, 28, 17, 12],
  FI: [36, 30, 28, 39, 41, 52, 49, 44, 33, 30, 42, 40, 43, 41],
  AT: [30, 24, 26, 33, 31, 58, 62, 49, 40, 34, 46, 44, 51, 49],
  PL: [26, 22, 20, 31, 34, 24, 42, 46, 37, 35, 55, 58, 66, 71],
  IE: [28, 21, 20, 30, 29, 33, 34, 49, 55, 52, 63, 66, 70, 73],
};

/** Country, code, orders, stock, price, ships in week, owner. */
const MARKETS = [
  ['Germany', 'DE', 9364, 9800, '€149', 3, 'mateo'],
  ['United Kingdom', 'GB', 7815, 6200, '£129', 4, 'mateo'],
  ['France', 'FR', 5482, 5600, '€149', 3, 'nora'],
  ['Norway', 'NO', 4218, 4400, '1 690 kr', 3, 'nora'],
  ['Sweden', 'SE', 3906, 4000, '1 690 kr', 3, 'aiko'],
  ['Netherlands', 'NL', 3127, 3200, '€149', 3, 'mateo'],
  ['Italy', 'IT', 2893, 2400, '€149', 4, 'aiko'],
  ['Denmark', 'DK', 2741, 2900, '1 099 kr', 3, 'nora'],
  ['Spain', 'ES', 2269, 2300, '€149', 4, 'aiko'],
  ['Switzerland', 'CH', 2206, 0, 'CHF 159', 6, 'mateo'],
  ['Finland', 'FI', 1988, 2100, '€149', 3, 'nora'],
  ['Austria', 'AT', 1574, 1600, '€149', 3, 'mateo'],
  ['Poland', 'PL', 1331, 1400, '649 zł', 4, 'aiko'],
  ['Ireland', 'IE', 1046, 1100, '€149', 4, 'nora'],
];

/** 45 % of the orders came in these fourteen days. */
function daily(orders, shape) {
  const all = shape.reduce((sum, day) => sum + day, 0);
  return shape.map((day) => Math.round((orders * 0.45 * day) / all));
}

/** @returns {Doc[]} */
const markets = () =>
  MARKETS.map(([title, id, orders, stock, price, week, owner], order) => ({
    type: 'market',
    id,
    order,
    title,
    article: /GB|NL/.test(id) ? 'the' : '',
    orders,
    stock,
    price,
    week,
    owner,
    days: daily(orders, SHAPES[id]),
    words: id === 'GB' ? 'uk britain' : '',
  }));

/** `at` is what ⌘K says about them. The one at the keyboard is never among the people who are here. */
const PEOPLE = [
  { id: 'mateo', title: 'Mateo Cruz', short: 'Mateo', role: 'Supply', at: { file: 'markets', row: 'GB' }, words: 'uk' },
  { id: 'nora', title: 'Nora Lind', short: 'Nora', role: 'Product', at: { file: 'launch' } },
  { id: 'aiko', title: 'Aiko Mori', short: 'Aiko', role: 'Design', at: { file: 'launch' } },
  { id: 'scout', title: 'Scout', short: 'Scout', role: 'Agent', agent: true, at: { file: 'tasks' }, words: 'agent' },
  { id: 'priya', title: 'Priya Nair', short: 'Priya', role: 'Guest' },
  { id: 'you', title: 'You', short: 'You', role: 'Decides' },
];

const FILES = [
  { id: 'markets', kind: 'sheet', title: 'Launch markets', people: ['mateo', 'scout'] },
  { id: 'launch', kind: 'page', title: 'Kelvin Two launch', status: 'Draft', people: ['nora', 'aiko'], words: 'document' },
  { id: 'still', kind: 'picture', title: 'Front page still', people: [], words: 'still kelvin approve' },
  { id: 'tasks', kind: 'tasks', title: 'Tasks', people: ['scout'] },
];

const TASKS = [
  { id: 'batch', title: 'Confirm the February batch with the factory', who: 'mateo', state: 'done' },
  { id: 'insert', title: 'Translate the box insert to Polish', who: 'scout', state: 'done' },
  { id: 'check', title: 'Check stock against orders, all markets', who: 'scout', state: 'open' },
  { id: 'decide', title: 'Decide on the 1,700 units', who: 'you', state: 'open' },
  { id: 'customs', title: 'Swiss customs form, second page', who: 'mateo', state: 'open' },
  { id: 'approve', title: 'Approve the still for the front page', who: 'aiko', state: 'open' },
  { id: 'press', title: 'Write to the press list', who: 'nora', state: 'open' },
];

const all = (type, docs) => docs.map((doc, order) => ({ type, order, ...doc }));

/** @returns {Doc[]} */
export const kelvin = () => [
  // the time only stands on pictures that are to be compared: see src/desk/time.js
  { type: 'workspace', id: 'kelvin', title: 'Kelvin', date: 'Thu 14 Jan', time: '14:20', here: ['nora', 'aiko', 'mateo', 'scout'], viewAs: ['aiko'] },
  ...markets(),
  ...all('file', FILES),
  ...all('person', PEOPLE),
  ...all('task', TASKS),
  { type: 'decision', id: 'february', units: 1700, market: 'GB', task: 'decide', state: 'open', at: null },
  { type: 'picture', id: 'still', photo: 'kelvin-two', approver: 'aiko', task: 'approve', reminded: null },
  {
    type: 'page',
    id: 'launch',
    title: 'Kelvin Two launch',
    lead: 'Kelvin Two ships to fourteen countries from week 3. This page says what is ready, what is short, and what we decide today.',
    stand: 'Where we stand',
    heading: 'What we decide today',
    what: 'Move 1,700 units from the February batch to the United Kingdom, or tell customers there that some orders ship in week 6.',
    why: 'Nora recommends moving the units. It costs four days in Spain and Poland, and no customer is told a new date.',
  },
];
