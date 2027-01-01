/** Faults in what you are asked when somebody else was first. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const questions = (plant) => [
  ...plant('together', 'desk/notes.js', [['the question goes away before it is answered', "    this.fadeOut(this.note);\n    this.note = null;", "    this.element.replaceChildren();\n    this.note = null;\n    this.questions = [];\n    this.question = null;"]]),
  ...plant('meanwhile', 'desk/clash.js', [['what settled itself is asked about after a reload', 'this.together(change, how)) return seen();', 'this.together(change, how)) return;']]),
  ...plant('meanwhile', 'desk/notes.js', [
    ['what has settled itself behind another question is asked again after a reload', '    question.answered();\n    this.show(); //', '    this.show(); //'],
    ['a question that is gone is still counted behind the first', '    this.show(); // one less waits behind the first\n', ''],
  ]),
];
