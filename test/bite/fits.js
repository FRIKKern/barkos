/** Faults in what there is room for. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const fits = (plant) => [
  ...plant('fits', 'scenes.js', [['on a low screen the button under the still is cut off', 'Math.min(tasks.size(low)[1], high - gap - STILL)', 'tasks.size(low)[1]']]),
  ...plant('fits', 'styles/desk.css', [['“Not saved” pushes its own end out of a narrow window', 'line-height: 16px; white-space: normal; }', 'line-height: 16px; white-space: nowrap; }']]),
  ...plant('fits', 'scenes.js', [['on a laptop the table on the page loses a column', 'Math.max(Math.round(room * 0.46), Math.min(PAGE, room - 480))', 'Math.round(room * 0.46)']]),
  ...plant('fits', 'scenes.js', [['on a high and narrow screen the two stand beside each other all the same', 'if (w < 900 && h > w)', 'if (w < 100)'],
    ['on a phone what is said lies over the last markets in the table', 'const both = h - NOTE - 8 - gap - top;', 'const both = h - DOCK - 14 - gap - top;'],
    ['on a phone Italy is cut off by the edge of its window', 'const HEAD = 156;', 'const HEAD = 134;'],
  ]),
  ...plant('fits', 'scenes.js', [
    ['on a phone the table is as narrow as if there were room beside it', "if (wide < LEAST) return pile(['launch', 'markets'], w, h);", ''],
    ['on a phone the page you write on has no width at all', "if (w - side - gap - 80 < LEAST) return pile(['still', 'tasks', 'launch'], w, h);", ''],
    ['on the narrowest phones the status is cut off', '(w < 375 ? 8 : 16)', '16'],
    ['on a phone the last market is cut in half', 'HEAD + rows * row) : room)', 'room) : room)'],
    ['on a phone what is said lies over the last markets', 'const under = h - NOTE - 8;', 'const under = h - DOCK - 16;'],
    ['on a phone the page behind sticks out under the table', 'high + down - bar * i - 40', 'high + down - bar * i'],
  ]),
  ...plant('fits', 'desk/windows.js', [
    ['on a phone a window that is opened goes out over the edge', 'Math.min(x + n * 24, size.w - wide - 8)', 'x + n * 24'],
    ['on a phone a window jumps out over the edge when its side is taken', 'Math.min(420, this.desk.size.w - 32)', '420'],
    ['on a phone a window that is opened goes in under the Dock', 'Math.min(y + n * 12, size.h - DOCK - high)', 'y + n * 12'],
  ]),
  ...plant('fits', 'styles/desk.css', [
    ['on a phone search is pushed off the edge where sign-in ends', '  .menubar:has(.lent) > .mi:not(.lent) { padding: 0 4px; }', '  .menubar:has(.lent) > .mi:not(.lent) { padding: 0 6px; }'],
    ['on a phone the message names keys the phone hasn’t got', '{ .note .k { display: none; } }', '{ .note .k { opacity: .5; } }'],
    ['on a phone the clock pushes the rest off the edge', '  .clock, .menubar:has(.lent) >', '  .menubar:has(.lent) >'],
  ]),
  ...plant('fits', 'start.js', [['on a low phone neither Italy nor the sentence that changes is seen', 'if (shows) bring(', 'if (false) bring(']]),
  ...plant('fits', 'scenes.js', [['on a laptop what is said lies over the windows', '(page >= PAGE && clear >= WHOLE ? clear : free - 28)', 'free - 28'],
    ['on a narrow page, where the words need more lines, the two buttons are pushed out of sight', 'page >= PAGE && ', ''],
    ['on a low laptop the two buttons on the page are pushed out of sight', 'const WHOLE = 650;', 'const WHOLE = 559;'],
  ]),
  ...plant('table', 'apps/sheets/sheet.js', [
    ['everybody else goes out of the table while you write a number', 'this.editing === id ? undefined :', 'this.editing ? undefined :'],
    ['somebody’s letter lies over the number you write', 'this.editing === id ? undefined :', 'false ? undefined :'],
  ]),
  ...plant('webp', 'tools/pictures/webp.js', [
    ['a part of a picture wipes out the rest', 'i ? 0 : INSTEAD', 'INSTEAD'],
    ['the pictures in a film stand in the wrong place', 'number(x / 2, 3)', 'number(x, 3)'],
  ]),
  ...plant('fits', 'styles/apps.css', [
    ['on a laptop the last column of the table is cut off', '@container (max-width: 721px)', '@container (max-width: 680px)'],
    ['on a phone the status is cut off by the edge of the table', '  .row { --cg: 12px; margin: 0 4px; }\n', ''],
    ['on a phone the columns on the page stand in each other’s places', '  .cap, .lr { grid-template-columns: 1fr 44px 68px; column-gap: 8px; padding: 0 8px; }\n', ''],
    ['a column is hidden, and the others stand in each other’s places', '  .row > :nth-child(6) { display: none; }\n', ''],
    ['the table on the page reaches out over its edge', '@container (max-width: 663px)', '@container (max-width: 620px)'],
    ['in a narrow window what the page says of being saved has no room', ', .document .tb:has(.sub:not(:empty)) .pp, .document .tb:has(.sub:not(:empty)) .bt', ''],
    ['Share and the faces go even when the title stands alone', '.document .tb:has(.sub:not(:empty)) .pp, .document .tb:has(.sub:not(:empty)) .bt', '.document .tb .pp, .document .tb .bt'],
    ['the table cuts its summary', '.sum .say { white-space: normal;', '.sum .say { white-space: nowrap;'],
    ['the still cuts the reminder', '.under { white-space: normal; }', ''],
    ['a long word on the page is lost', '.col p { overflow-wrap: anywhere; }', '.col p { overflow-wrap: normal; }'],
    ['a long task ends in three dots', 'min-width: 0; white-space: normal; overflow-wrap: anywhere;', 'white-space: nowrap; overflow: hidden; text-overflow: ellipsis;'],
  ]),
];
