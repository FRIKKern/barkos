import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { pictures } from '../../tools/icons/draw.js';

/**
 * The files are what the drawings make. It stands alone, for it turns red at every change in a drawing: beside the tests that
 * measure the icons it would notice their faults for them, and nobody would know whether they can.
 */

test('the Dock icons are the ones the drawings make, in light and dark, and none is left over', () => {
  const drawn = pictures();
  const files = readdirSync(new URL('./dock/', import.meta.url)).sort();
  assert.ok(files.length > 0, 'there are icons to look at');
  const names = Object.keys(drawn).filter((file) => file.startsWith('src/icons/dock/'));
  assert.deepEqual(files, names.map((file) => file.replace('src/icons/dock/', '')).sort());
  for (const [file, text] of Object.entries(drawn)) {
    assert.ok(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8') === text, `${file} is not as it is drawn: node tools/icons/draw.js`);
  }
});
