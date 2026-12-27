import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trialUntil } from '../src/gate/trial.js';

/** The words about when a trial ends. Where they stand is in gate.test.js. */

test('the short time in the menu bar is the very same as the long one, zone and all', () => {
  for (const end of ['2032-02-29T00:15:00+05:30', '2035-07-03T18:10:30-04:00', '2030-01-01T12:00Z']) {
    const { says, over, until: short } = trialUntil(end);
    for (const words of [says, over]) {
      const [, day, month, year, time, zone] = / on (\d+) (\w+) (\d{4}) at (\S+) \((\S+)\)\./.exec(words);
      assert.equal(short, `${day} ${month.slice(0, 3)} ${year} ${time} ${zone}`);
    }
  }
});
