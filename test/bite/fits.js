/** Faults in what there is room for. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const fits = (plant) => [
  ...plant('fits', 'scenes.js', [['on a laptop the table on the page loses a column', 'Math.max(Math.round(room * 0.46), Math.min(664, room - 480))', 'Math.round(room * 0.46)']]),
  ...plant('fits', 'scenes.js', [['on a low screen the button under the still is cut off', 'Math.min(tasks.size(low)[1], high - gap - STILL)', 'tasks.size(low)[1]']]),
  ...plant('fits', 'styles/desk.css', [['“Not saved” pushes its own end out of a narrow window', 'line-height: 16px; white-space: normal; }', 'line-height: 16px; white-space: nowrap; }']]),
  ...plant('fits', 'styles/apps.css', [
    ['on a laptop the last column of the table is cut off', '@container (max-width: 721px)', '@container (max-width: 680px)'],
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
