import assert from 'node:assert/strict';
import { test } from 'node:test';
import { misplaced } from './faults.js';

test('every fault we plant still has its one place in the code, or it proves nothing', () => {
  assert.deepEqual(misplaced().map(({ name, file }) => `${file}: ${name}`), []);
});
