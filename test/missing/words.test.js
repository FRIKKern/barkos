import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withWrongFields } from '../help/everywhere.js';

test('whatever stands in one field of a market, a page or a paragraph, the desk opens, and so does everything on it', async () => {
  const { tried, wrong } = await withWrongFields('words');
  assert.ok(tried >= 90, `only ${tried} desks were tried`);
  assert.deepEqual(wrong, []);
});
