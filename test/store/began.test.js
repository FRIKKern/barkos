// How the day began, asked of a line that is told what to say.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beganAt } from '../../src/store/barkpark/began.js';

const MIDNIGHT = Date.parse('2027-01-14T00:00:00Z');
const [YESTERDAY, TODAY] = ['2027-01-13T10:00:00.000000Z', '2027-01-14T10:00:00.000000Z'];

/** Tasks by id, each with when it was last saved. */
function lineOf(tasks, asOf) {
  const all = Object.entries(tasks);
  return { docs: new Map(all.map(([id]) => [`task ${id}`, { type: 'task', id, state: 'now' }])), times: new Map(all.map(([id, time]) => [`osTask ${id}`, time])), doors: { asOf } };
}
const there = (id) => ({ _type: 'osTask', _id: id, _rev: 'old', state: 'then' });

test('only what has been saved since is asked for, a hundred at a time, and what isn’t in the answer wasn’t made yet', async () => {
  const asked = [];
  const many = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`t${i}`, TODAY]));
  const line = lineOf({ old: YESTERDAY, ...many }, async (ids) => (asked.push(ids), ids.filter((id) => id !== 't7').map(there)));
  const { began, since } = await beganAt(line, MIDNIGHT);
  assert.deepEqual(asked.map(({ length }) => length), [100, 50]);
  assert.equal(since, '2027-01-14T00:00:00.000Z');
  assert.deepEqual(began.map(({ id }) => id), ['old', ...Object.keys(many).filter((id) => id !== 't7')], 'in the order they stand in now');
  assert.deepEqual([began[0].state, began[1].state], ['now', 'then']);
});

test('what somebody saves while Barkpark answers still stands as it did', async () => {
  const line = lineOf({ quiet: YESTERDAY, busy: TODAY }, async () => {
    line.docs.set('task quiet', { type: 'task', id: 'quiet', state: 'changed' });
    line.times.set('osTask quiet', TODAY);
    return [there('busy')];
  });
  const { began } = await beganAt(line, MIDNIGHT);
  assert.deepEqual(began.map(({ id, state }) => [id, state]), [['quiet', 'now'], ['busy', 'then']]);
});
