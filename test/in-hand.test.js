import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspect } from 'node:util';
import { open } from './stand-in/browser.js';

/** How `node:assert` writes out what it was given, when it fails. */
const WRITTEN = { compact: false, customInspect: false, maxArrayLength: Infinity, sorted: true, getters: true };
const DEEPEST = 1000;
const MOST = 50;

/** How many lines that is. One step deeper at a time, and no further when it is too many: a whole desk at once fills the machine. */
function linesAbout(node) {
  let said = '';
  let count = 0;
  for (let depth = 0; depth <= DEEPEST && count < MOST; depth++) {
    const more = inspect(node, { ...WRITTEN, depth });
    if (more === said) break;
    said = more;
    count = said.split('\n').length;
  }
  return count;
}

const under = (node) => [node, ...node.childNodes.flatMap(under)];

for (const scene of ['#desk', '#write', '#command'])
  test(`a test that fails with a piece of the desk in its hand says a few lines about it (${scene})`, async (t) => {
    const b = await open(scene);
    const nodes = under(b.document.body);
    assert.ok(nodes.length > 200, `only ${nodes.length} pieces: that isn't a whole desk`);
    let most = 0;
    for (const node of nodes) {
      most = Math.max(most, linesAbout(node));
      assert.ok(most < MOST, `${most} lines about one ${node.tag ?? 'text'}`);
    }
    t.diagnostic(`${nodes.length} pieces, at most ${most} lines about one`);
  });
