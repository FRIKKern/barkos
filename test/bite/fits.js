/** Faults in what there is room for. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const fits = (plant) => [
  ...plant('fits', 'scenes.js', [['on a laptop the table on the page loses a column', 'Math.max(Math.round(room * 0.46), Math.min(664, room - 480))', 'Math.round(room * 0.46)']]),
  ...plant('fits', 'styles/apps.css', [
    ['on a laptop the last column of the table is cut off', '@container (max-width: 721px)', '@container (max-width: 680px)'],
    ['a column is hidden, and the others stand in each other’s places', '  .row > :nth-child(6) { display: none; }\n', ''],
    ['the table on the page reaches out over its edge', '@container (max-width: 663px)', '@container (max-width: 620px)'],
  ]),
];
