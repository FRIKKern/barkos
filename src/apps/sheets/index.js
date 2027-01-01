import { measures } from '../../desk/density.js';
import { focus } from '../../desk/dom.js';
import { inText } from '../../launch/markets.js';
import { number } from '../../launch/words.js';
import { lines } from './answers.js';
import { Sheet } from './sheet.js';

/** Sheets: tables of markets. */

const FILE = 'markets';
const TITLE_BAR = 48;

/** The height fourteen whole markets need. @param {import('../../desk/density.js').Density} density */
export function tall(density) {
  const { rh, sum } = measures(density);
  return TITLE_BAR + sum + 32 + 1 + 6 + 14 * rh + 16;
}

/** @param {any} desk @param {any} [work] the open table */
function menu(desk, work) {
  const chosen = desk.content.one('market', work?.sheet.chosen ?? 'GB');
  const only = work?.sheet.only ?? 'all';
  const show = (which) => () => desk.open(FILE, { only: which });
  return {
    edit: chosen ? [{ text: `Change Stock in ${inText(chosen)}`, run: () => desk.open(FILE, { edit: chosen.id }) }] : [],
    view: [
      { text: 'All Markets', icon: only === 'all' ? 'check' : undefined, run: show('all') },
      { text: 'Markets Not Ready', icon: only === 'late' ? 'check' : undefined, run: show('late') },
    ],
  };
}

/** Two numbers for one stock. @param {any} desk @param {import('../../desk/clash.js').Met} met */
function met(desk, { type, id, field, mine, theirs, who, isLast, isUndo, again }) {
  if (type !== 'market' || field !== 'stock') return;
  const where = inText(desk.content.one('market', id));
  const says = isUndo ? `after you. Undo would bring back ${number(mine)}.` : `while you wrote ${number(mine)}.`;
  return {
    says: isLast ? `${who} changed ${where} to ${number(theirs)} ${says}` : `${who} changed ${where} ${says} It is ${number(theirs)} now.`,
    choices: [{ text: `Keep ${number(theirs)}` }, { text: `Use ${number(mine)}`, run: again }],
  };
}

export const sheets = {
  id: 'sheets',
  name: 'Sheets',
  icon: 'sheets',
  mark: 'table',
  opens: ['sheet'],
  shares: true,
  size: (low) => [1112, tall(low ? 28 : 36)],
  menu,
  lines,
  met,
  mount(host) {
    const sheet = new Sheet(host);
    return {
      sheet,
      stands: () => ({ sort: sheet.sort, only: sheet.only, chosen: sheet.chosen, isMet: sheet.isMet, cited: sheet.cited, ids: sheet.ids }),
      focus() {
        focus(sheet.field() ?? sheet.rows);
        sheet.goOn();
      },
      show({ row, field, only, edit }) {
        if (edit) sheet.edit(edit);
        else if (only) sheet.show(only);
        else if (row) sheet.goTo(row, field);
      },
      save: ({ stay = false } = {}) => sheet.finish(true, stay),
      unmount: () => {
        sheet.finish(false); // it was saved as the window let go of it
        sheet.stop();
        host.stop();
      },
    };
  },
};
