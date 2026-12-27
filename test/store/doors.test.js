// The last save before a page goes. A browser lets 64 KB in all outlive the page, and refuses what goes beyond at once.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Doors, NoAnswer } from '../../src/store/barkpark/doors.js';

/** Doors to somewhere that answers when it is told to. */
function slow() {
  const asked = [];
  const fetch = (address, options) => new Promise((yes, no) => {
    asked.push({ ...options, answers: () => yes(new Response('{}')), body: options.body });
    options.signal.addEventListener('abort', () => no(new TypeError('Failed to fetch')));
  });
  return { doors: new Doors({ site: 'http://barkpark', token: 'one', fetch }), asked };
}
const words = (letters) => [{ create: { _id: 'one', text: letters } }];
const breath = () => new Promise((go) => setTimeout(go));

test('saves outlive the page as long as there is room for them together, counted in bytes; the rest are sent all the same', async () => {
  const { doors, asked } = slow();
  const outlives = () => asked.map(({ keepalive }) => keepalive);
  const first = doors.save(words('a'.repeat(40_000)), '1');
  doors.save(words('a'.repeat(30_000)), '2').catch(() => {});
  assert.deepEqual(outlives(), [true, false], 'together they are too much');
  doors.save(words('a'.repeat(10_000)), '3').catch(() => {});
  assert.deepEqual(outlives(), [true, false, true], 'and this one fits beside the first');
  asked[0].answers();
  await first;
  doors.save(words('å'.repeat(24_000)), '4').catch(() => {});
  assert.equal(outlives()[3], true, 'there is room again');
  const { doors: others, asked: alone } = slow();
  others.save(words('å'.repeat(31_000)), '5').catch(() => {});
  assert.equal(alone[0].keepalive, false, '31,000 letters, and 62,000 bytes');
});

test('closed, it lets the save that is on its way go on, stops everything else, and begins nothing new', async () => {
  const { doors, asked } = slow();
  const save = doors.save(words('The last word'), '1');
  const list = doors.list('osPage');
  doors.close();
  await assert.rejects(list, NoAnswer);
  await assert.rejects(doors.save(words('too late'), '2'), NoAnswer);
  await breath();
  assert.equal(asked.length, 2);
  asked[0].answers();
  assert.deepEqual(await save, {});
});
