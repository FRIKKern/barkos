import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barkbot } from '../src/apps/barkbot/index.js';
import { kelvin } from '../src/store/kelvin.js';
import { offers } from '../src/talk/known.js';
import { numbers, says } from './help/widths.js';
import { readStyles } from './stand-in/boxes.js';

/**
 * In a low window the conversation keeps its room, and what can be asked gives way. The stand-in lays nothing out, so this adds
 * up what the style sheets ask for in the narrowest window, where each question has a line of its own.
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
