import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withWrongFields } from '../help/everywhere.js';

test('whatever stands in one field of a task, a decision or a picture, the desk opens, and so does everything on it', async () => {
  const { tried, wrong } = await withWrongFields('work');
  assert.ok(tried >= 80, `only ${tried} desks were tried`);
  assert.deepEqual(wrong, []);
});
