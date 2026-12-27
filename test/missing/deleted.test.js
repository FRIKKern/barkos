import assert from 'node:assert/strict';
import { test } from 'node:test';
import { everything, isTried, whatIsWrong, without } from '../help/everywhere.js';

test('whatever is deleted, one thing or all of a kind, the desk opens, and so does everything on it', async () => {
  const wrong = [];
  const docs = everything();
  for (const gone of [...new Set(docs.map(({ type }) => type)), ...docs.filter(isTried).map(({ type, id }) => `${type} ${id}`)])
    for (const scene of ['#desk', '#write', '#command']) wrong.push(...(await whatIsWrong(without(gone), scene)).map((one) => `without ${gone}, ${scene}: ${one}`));
  assert.deepEqual(wrong, []);
});
