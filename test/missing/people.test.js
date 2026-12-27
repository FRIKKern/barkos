import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withWrongFields } from '../help/everywhere.js';

test('whatever stands in one field of a person, the desk opens, and so does everything on it', async () => {
  const { tried, wrong } = await withWrongFields('people');
  assert.ok(tried >= 150, `only ${tried} desks were tried`);
  assert.deepEqual(wrong, []);
});
