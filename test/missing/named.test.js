import assert from 'node:assert/strict';
import { test } from 'node:test';
import { everything, whatIsWrong } from '../help/everywhere.js';

test('whatever a thing is called, also by a word that means something to the program, the desk opens, and so does everything on it', async () => {
  const wrong = [];
  const docs = everything();
  for (const id of ['constructor', '__proto__', 'title', 'lead', 'headline'])
    for (const doc of new Map(docs.map((one) => [one.type, one])).values())
      for (const scene of ['#desk', '#write', '#command']) wrong.push(...(await whatIsWrong([...docs, { ...doc, id }], scene)).map((one) => `a ${doc.type} called ${id}, ${scene}: ${one}`));
  assert.deepEqual(wrong, []);
});
