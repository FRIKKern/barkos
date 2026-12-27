import assert from 'node:assert/strict';
import { test } from 'node:test';
import { long, page, two } from './help/pages.js';

/** Words chosen inside one line, and everything a hand can do over them: they go, whole and alone, and what is written stands in their place. */

/** What each does to what is chosen: the lines that take its place. @type {Record<string, { run(pen: any): any, lines: string[] }>} */
const WAYS = {
  'a line pasted': { run: (pen) => pen.paste('2'), lines: ['2'] },
  'several lines pasted': { run: (pen) => pen.paste('One\nmore\nand two'), lines: ['One', 'more', 'and two'] },
  'a line pasted with its end': { run: (pen) => pen.paste('One\n'), lines: ['One', ''] },
  Enter: { run: (pen) => pen.enter(), lines: ['', ''] },
  '⇧Enter': { run: (pen) => pen.enter('insertLineBreak'), lines: ['', ''] },
  Backspace: { run: (pen) => pen.erase(), lines: [''] },
  Delete: { run: (pen) => pen.erase(1), lines: [''] },
  '⌘X': { run: (pen) => pen.cut(), lines: [''] },
  'a letter': { run: (pen) => pen.type('x'), lines: ['x'] },
  'a letter of two keys': { run: (pen) => pen.compose(['´', 'é']), lines: ['é'] },
  'Cut in the menu': { run: ({ browser }) => browser.desk.editing.cut(), lines: [''] },
};

/** A line somebody has added, one that only the content has written, with a word marked in it, and a field of the page. */
const HEADLINE = 'Where we stand';
const LINES = ['Note 0 is', 'Eleven of fourteen', HEADLINE];

for (const [name, { run, lines }] of Object.entries(WAYS))
  test(`${name}, over words chosen in one line`, async () => {
    for (const line of LINES) {
      const { nora, mateo, run: pass } = await two(long.slice(0, 2));
      const { pen } = nora;
      // an emptied headline is there only for the one who is in it, and only until it is left
      const stands = (texts) => (line === HEADLINE ? texts.filter(Boolean) : texts);
      const was = page(nora);
      const at = was.findIndex((text) => text.startsWith(line));
      const { length } = was[at];
      const places = { 'at the beginning': [0, 4], 'in the middle': [5, 9], 'at the end': [length - 3, length], 'the whole line': [0, length] };
      for (const [where, [from, to]] of Object.entries(places))
        for (const way of [[from, to], [to, from]]) {
          const when = `${line} …, ${where}, ${way[0] > way[1] ? 'backwards' : 'forwards'}`;
          pen.choose([line, way[0]], [line, way[1]]);
          await run(pen);
          const [head, tail] = [was[at].slice(0, from), was[at].slice(to)];
          const put = lines.map((text, i) => (i ? '' : head) + text + (i === lines.length - 1 ? tail : ''));
          const is = [...was.slice(0, at), ...put, ...was.slice(at + 1)];
          assert.deepEqual(page(nora), is, when);
          assert.equal(pen.where, `${lines.length > 1 ? '' : head}${lines.at(-1)}|${tail}`, `${when}: the caret`);
          pen.undo();
          assert.deepEqual(page(nora), was, `${when}, taken back`);
          pen.redo();
          assert.deepEqual(stands(page(nora)), stands(is), `${when}, done again`);
          if (where !== 'in the middle') {
            pen.undo();
            continue;
          }
          await pass(900);
          assert.deepEqual(stands(page(mateo)), stands(is), `${when}, for the other`);
          pen.undo();
          await pass(900);
          assert.deepEqual(page(mateo), was, `${when}, taken back for the other`);
        }
    }
  });

test('⌘B and the like leave the words, and what is chosen, as they are', async () => {
  const { nora } = await two(long.slice(0, 1));
  const was = nora.one('.col').innerHTML;
  nora.pen.choose(['Note 0 is', 9], ['Note 0 is', 5]).format().format('formatItalic');
  assert.equal(nora.one('.col').innerHTML, was);
  assert.deepEqual([nora.pen.selection.anchorOffset, nora.pen.selection.focusOffset], [9, 5]);
});

test('words let go of over the page come in where they fall, and what is chosen stands', async () => {
  for (const way of ['range', 'position']) {
    const { nora } = await two(long.slice(0, 2));
    const was = page(nora);
    for (const chosen of [[0, 6], [6, 0]]) {
      nora.pen.choose(...chosen.map((at) => ['Note 0 is', at])).drop('never ', ['Note 0 is', 10], way);
      assert.equal(nora.pen.where, `Note 0 is never |${was.at(-2).slice(10)}`);
      nora.pen.undo();
      nora.pen.choose(...chosen.map((at) => ['Note 0 is', at])).drop('A\nB', ['Note 1 is', 7], way);
      assert.deepEqual(page(nora).slice(-3), [was.at(-2), 'Note 1 A', `B${was.at(-1).slice(7)}`]);
      nora.pen.undo();
      assert.deepEqual(page(nora), was);
    }
  }
});
