/** Faults in how a window is given a part of the desk, and has its own size again. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const halves = (plant) => [
  ...plant('halves', 'desk/halves.js', [
    ['a window drawn straight to the side from under the menu bar gets a quarter', "y < TOP ? 'top'", "y < 76 ? 'top'"],
    ['two halves touch each other', 'const air = whole.x;', 'const air = 0;'],
    ['a pixel is left over between two halves on a screen of odd width', 'whole[side] - air - first(whole[side]) : first', 'first(whole[side]) : first'],
    ['a table is offered a place it is cut off in', '2 * least[side] + whole.x <= whole[side]', 'true'],
    ['a phone is shared between two windows', '!windows.desk.size.phone && ', ''],
    ['from side to side, the first half is taken for the size it had', 'if (isDone && part) lay(windows, window, part, before ?? window.frame.place);', 'if (isDone && part) lay(windows, window, part, window.frame.place);'],
    ['from the menu, too, the first half is taken for the size it had', 'before = window.before ?? window.turned', 'before = window.turned'],
    ['Escape takes the number you were writing', "      event.stopPropagation(); // or a number half written would go, too\n", ''],
    ['after Escape it is offered again at the next move', 'this.isRefused = true;', ''],
    ['after Escape it is never offered again', 'if (!part) this.isRefused = false;', ''],
    ['the offer stays on the desk when its window is closed', 'this.isOver = true;', ''],
    ['the offer lies over the window you hold', 'window.frame.element.before(this.element);', 'window.frame.element.after(this.element);'],
    ['a finger has to go to the very last pixel', 'touch: 24', 'touch: 8'],
  ]),
  ...plant('halves', 'desk/drag.js', [
    ['a double click that slips forgets the size', 'const SLACK = 5;', 'const SLACK = 2;'],
    ['drawn loose, a window jumps', 'slack = { x: (went.x / far) * SLACK, y: (went.y / far) * SLACK };', 'slack = { x: 0, y: 0 };'],
    ['a drag that is broken off lays the window all the same', "end(last.type === 'pointerup');", 'end(true);'],
  ]),
  ...plant('halves', 'desk/frame.js', [
    ['drawn loose, a window shrinks away from the hand', 'this.lean = share * place.w;', 'this.lean = 0;'],
  ]),
  ...plant('halves', 'desk/windows.js', [
    ['the offer stays when the window is taken out of the hand', '    landing?.end();\n', ''],
    ['halves fill the desk on another screen', 'partOf(this, window.app, window.before && window.part)', 'partOf(this, window.app)'],
    ['opened again, half a window fills the desk', 'before: window.before, part: window.part,', 'before: window.before,'],
  ]),
  ...plant('halves', 'desk/commands.js', [['the menu offers the half a window has already', 'front && !isThere && hasRoom', 'front && hasRoom']]),
];
