import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barkbot } from '../src/apps/barkbot/index.js';
import { onTopOf } from '../src/store/edits.js';
import { kelvin } from '../src/store/kelvin.js';
import { offers } from '../src/talk/known.js';
import { WIN, ask, go, put, rolls, sit } from './help/barkbot.js';
import { numbers, says } from './help/widths.js';
import { readStyles } from './stand-in/boxes.js';

/**
 * The room the conversation has beside the field under it. The stand-in lays nothing out, so this adds up what the style sheets
 * ask for. How low the window is, is counted in the narrowest one, where each question has a line of its own.
 */

const LINES = 4; // of an answer, under the question it answers

const css = readStyles();
const wide = barkbot.least.w;
const px = (selector, name) => numbers(says(selector, name, wide));

test('however low the window is, there is room for a question and four lines of the answer', () => {
  assert.equal(says('.bot', 'container', wide), 'bot / size', 'BarkBot knows how high it is');
  const [, low] = /@container bot \(max-height: (\d+)px\) \{ \.offers \{ display: none; \} \}/.exec(css) ?? [0, 0];
  const docs = kelvin();
  const one = (type, id) => docs.find((doc) => doc.type === type && doc.id === id);
  const count = offers({ one, all: (type) => docs.filter((doc) => doc.type === type) }).length;
  assert.ok(count > 1, 'there are questions to offer');
  const [bar, head, button] = [['.tb', 'height'], ['.head', 'height'], ['.bt', 'height']].map(([part, name]) => px(part, name)[0]);
  const [, , foot] = px('.field', 'padding');
  const [above, , below] = px('.field .box', 'padding');
  const box = above + px('.field textarea', 'min-height')[0] + below;
  const asked = count * button + (count - 1) * px('.offers', 'gap')[0] + px('.offers', 'padding-bottom')[0];
  const line = px('.said-here', 'line-height')[0];
  const [round] = px('.said-here .you', 'padding');
  const needs = 2 * round + line + px('.said-here .you', 'margin-bottom')[0] + LINES * line + px('.said-here .barkbot', 'margin-bottom')[0];
  const shown = new Set();
  for (let high = barkbot.least.h; high <= 1200; high++) {
    const isOffered = high - bar > Number(low);
    const room = high - bar - head - foot - box - (isOffered ? asked : 0);
    assert.ok(room >= needs, `in a window ${high} px high the conversation has ${room} px, and needs ${needs}`);
    shown.add(isOffered);
  }
  assert.deepEqual([...shown], [false, true], 'the questions are there when there is room for both');
  assert.ok(barkbot.size(true)[1] - bar > Number(low), 'and in the window as it opens');
});

test('the conversation and the field under it stand right over each other, also where a scroll bar always takes its room', () => {
  assert.deepEqual([says('.field', 'overflow', 840), says('.field', 'scrollbar-gutter', 840), says('.log', 'scrollbar-gutter', 840)], ['hidden', 'stable', 'stable']);
  for (let width = barkbot.least.w; width <= 1920; width++)
    for (const bar of [0, 15, 17]) {
      const talk = (width > 619 ? width - numbers(says('.talks', 'width', width))[0] : width) - bar;
      const [said, field, most, inside] = [['.said-here', 'padding'], ['.field', 'padding'], ['.said-here', 'max-width'], ['.field > *', 'max-width']].map(([part, name]) => numbers(says(part, name, width) ?? '0'));
      const words = Math.min(most[0], talk) - 2 * said[1];
      assert.equal(Math.min(inside[0], talk - 2 * field[1]), words, `at ${width} px with a bar of ${bar}`);
    }
});

test('whoever rolls back just as more of the answer comes is not pulled down again', async () => {
  const b = await sit();
  const { log, picture } = rolls(b);
  go(b, 'left');
  ask(b, 'Who has work left?');
  b.run(60);
  picture();
  log.scrollTop -= 30;
  const { scrollTop } = log;
  b.run(200); // more of it, and the browser has not told of the roll yet
  assert.equal(log.scrollTop, scrollTop);
  picture();
  await b.rest();
  assert.equal(log.scrollTop, scrollTop);
});

test('whoever reads a little over the end follows the answer when the end comes into sight', async () => {
  const b = await sit();
  const { log, fromEnd, picture } = rolls(b);
  go(b, 'left');
  ask(b, 'Who has work left?');
  put(b, 'And\nthen');
  b.run(60);
  picture();
  log.scrollTop -= 20;
  picture();
  put(b, 'And'); // the field is a line lower, and nothing was rolled
  await b.rest();
  assert.equal(fromEnd(), 0);
});

test('what can be asked follows the desk, and the button you are on is still there', async () => {
  const b = await sit();
  const buttons = () => b.all(`${WIN} .offers button`);
  const asks = () => buttons().map((one) => one.textContent);
  const button = buttons()[1];
  assert.equal(button.textContent, 'What if we move the 1,700 units?');
  button.focus();
  b.desk.commit({ label: 'Change units', edits: [onTopOf(b.desk.content.one('decision', 'february'), { units: 1900 })] });
  await b.rest();
  assert.deepEqual(asks(), ['What blocks the launch?', 'What if we move the 1,900 units?', 'Who has work left?']);
  assert.ok(b.document.activeElement === button && buttons()[1] === button);
  const said = b.all(`${WIN} .barkbot`).length;
  b.click(button);
  await b.rest();
  assert.equal(b.all(`${WIN} .barkbot`).length, said + 1);
  assert.match(b.all(`${WIN} .barkbot`).at(-1).textContent, /^The United Kingdom gets .*1,900/, 'and it is answered');
});
