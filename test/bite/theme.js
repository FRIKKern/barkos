/** Faults in the way from light to dark and back. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const theme = (plant) => [
  ...plant('theme', 'desk/look.js', [
    ['the theme changes in a flash', 'light: this.desk.motion.T.light.theme,', 'light: 1,'],
    ['the theme takes longer than it says', 'light: this.desk.motion.T.light.theme,', 'light: this.desk.motion.T.light.theme * 1.3,'],
    ['the theme lingers in the grey', 'start: old.light.now === 1 ? 0.8 : undefined,', ''],
    ['turned round, the desk is left in the wrong theme', 'if (old.theme === this.theme) this.dress();', ''],
    ['the old desk is never let go', '    old.remove();\n', ''],
    ['a picture opened while the theme turns back is left in the other theme', '} else if (this.old.theme !== theme) this.dressPictures();', '}'],
    ['the other photograph is not there when it is wanted', "this.hang(other(this.theme), 'async');", ''],
  ]),
  ...plant('theme', 'desk/old.js', [
    ['the first change of theme reads the large photograph', "wall.querySelector('.photo').setAttribute('src', photograph);", ';'],
    ['the old desk takes the keys', '  copy.inert = true;\n', ''],
    ['what is scrolled jumps to the top while the theme changes', '(box.scrollTop = scrolled[i].scrollTop)', '{}'],
  ]),
  ...plant('theme', 'apps/tasks/index.js', [['the list jumps to the top while the theme changes', 'class="list" data-scrolls', 'class="list"']]),
  ...plant('theme', 'styles/base.css', [['a press is lost while the theme changes', 'z-index: 99999; pointer-events: none;', 'z-index: 99999;']]),
];
