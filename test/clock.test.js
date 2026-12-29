import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { DAY, open } from './stand-in/browser.js';

/** The time in the menu bar, and the time that is written down when somebody does something. The day is Kelvin's, and it starts at 14:20:00. */

test('the clock goes: it turns on the minute, and the day with it', async () => {
  const b = await open('#write');
  assert.equal(b.text('.clock'), 'Thu 14 Jan14:20');
  b.run(60_000 - b.time.now + 1000 - 50);
  assert.equal(b.text('.clock .time'), '14:20');
  b.run(60);
  assert.equal(b.text('.clock .time'), '14:21', 'on the minute, and not some seconds after');
  b.window.slept = 10 * 3_600_000;
  b.run(5100);
  assert.equal(b.text('.clock'), 'Fri 15 Jan00:21', 'the lid was closed over midnight, and nobody has touched anything');
});

test('whoever comes back to the page sees the right time at once', async () => {
  const b = await open('#write');
  b.window.slept = 3_600_000;
  for (const tell of b.document.listeners.get('visibilitychange')) tell();
  assert.equal(b.text('.clock .time'), '15:20');
});

test('what is done now is said to have been done now', async () => {
  const b = await open('#write');
  b.window.slept = 47 * 60_000;
  b.click(b.button(/^Remind Aiko/));
  assert.match(b.text('.under'), /noted 15:07/);
  b.click(b.button(/^Move 1,700/, '.decide button'));
  assert.match(b.text('.decide'), /Decided by you, 15:07/);
});

test('what was done yesterday says so, also on a desk that has stood open, and before that it says the day', async () => {
  const b = await open('#write');
  const days = (n) => ((b.window.slept = n * 86_400_000), b.document.listeners.get('visibilitychange').forEach((tell) => tell()), b.settle());
  b.click(b.button(/^Remind Aiko/));
  b.click(b.button(/^Move 1,700/, '.decide button'));
  b.settle();
  const says = (when) => {
    assert.match(b.text('.under'), new RegExp(`noted ${when}$`));
    assert.match(b.text('.decide'), new RegExp(`Decided by you, ${when}(Undo)?$`));
  };
  says('14:20');
  days(1);
  says('yesterday 14:20');
  days(2);
  says('14 Jan');
});

test('what was kept before the day came along is said as it is', async () => {
  const docs = kelvin().map((doc) => (doc.type === 'picture' ? { ...doc, reminded: '09:41' } : doc.type === 'decision' ? { ...doc, state: 'moved', at: '09:42:07.123456' } : doc));
  const b = await open('#write', { place: new Place({ docs }) });
  assert.match(b.text('.under'), /noted 09:41$/);
  assert.match(b.text('.decide'), /, 09:42(Undo)?$/);
});

test('Barkpark writes a moment more finely than a browser does, and it is the same moment', async (t) => {
  const { TZ } = process.env;
  t.after(() => (TZ === undefined ? delete process.env.TZ : (process.env.TZ = TZ)));
  process.env.TZ = 'Asia/Kolkata'; // where it is UTC, nobody would notice that the zone is lost
  const there = new Date(DAY + 5.5 * 3_600_000).toISOString().slice(11, 16);
  const reminded = new Date(DAY).toISOString().replace('Z', '456Z');
  const docs = kelvin().map((doc) => (doc.type === 'picture' ? { ...doc, reminded } : doc));
  const b = await open('#write', { place: new Place({ docs }) });
  assert.match(b.text('.under'), new RegExp(`noted ${there}$`));
});

test('for the camera the time stands still, so two pictures can be compared', async () => {
  const b = await open('?camera=1#write');
  b.window.slept = 3_600_000;
  b.run(6000);
  b.click(b.button(/^Remind Aiko/));
  assert.equal(b.text('.clock'), 'Thu 14 Jan14:20');
  assert.match(b.text('.under'), /noted 14:20/);
});

test('nothing is said to have been saved before anybody has written', async () => {
  const b = await open('#write');
  assert.doesNotMatch(b.element.textContent, /Saved|14:19/);
  b.ask('document');
  assert.doesNotMatch(b.text('.ans'), /Last change/);
});
