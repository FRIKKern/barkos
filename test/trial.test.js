import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trialUntil } from '../src/gate/trial.js';
import { comeIn, lend } from './help/lent.js';
import { readStyles } from './stand-in/boxes.js';

/** When a trial ends: that the words agree, and that they can be reached in a narrow window too. More is in gate.test.js. */

const WHOLE = /Sign-in ends on 29 February 2032 at 00:15 \(UTC\+05:30\)/;

test('the short time in the menu bar is the very same as the long one, zone and all', () => {
  for (const end of ['2032-02-29T00:15:00+05:30', '2035-07-03T18:10:30-04:00', '2030-01-01T12:00Z']) {
    const { says, over, until: short } = trialUntil(end);
    for (const words of [says, over]) {
      const [, day, month, year, time, zone] = / on (\d+) (\w+) (\d{4}) at (\S+) \((\S+)\)\./.exec(words);
      assert.equal(short, `${day} ${month.slice(0, 3)} ${year} ${time} ${zone}`);
    }
  }
});

test('the whole time is one key away from the menu bar, and the bar says it to whoever can’t see it', async () => {
  const b = await comeIn(await lend(), 'nora');
  const title = b.one('.lent');
  assert.equal(title.getAttribute('aria-label'), 'Sign-in ends 29 Feb 2032 00:15 UTC+05:30');
  title.focus();
  b.key('Enter');
  assert.match(b.text('.menu'), WHOLE);
  b.key('Escape');
  assert.equal(b.has('.menu'), false);
});

test('what the menu says is never cut off by the edge of the window', async () => {
  const b = await comeIn(await lend(), 'nora');
  const title = b.one('.lent');
  // the stand-in is 1600 px wide, and the menu 296. It stands under its title wherever there is room for it there
  for (const [from, stands] of [[7, 7], [700, 700], [1500, 1296]]) {
    Object.defineProperty(title, 'offsetLeft', { configurable: true, value: from });
    b.click(title);
    assert.match(b.text('.menu'), WHOLE);
    assert.equal(b.one('.menu').style.left, `${stands}px`);
    b.key('Escape');
  }
});

/** The stand-in lays nothing out, so this reads what the style sheet asks for. How it looks is for pictures in Chrome. */
test('in a narrow window only the time gives way: the words stay, before anything that comes and goes', () => {
  const blocks = new Map([...readStyles().matchAll(/@media \(max-width: (\d+)px\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)].filter(([, , inside]) => inside.includes('.lent')).map(([, most, inside]) => [Number(most), inside]));
  assert.deepEqual([...blocks.keys()], [1279, 479], 'at 1280 the whole time stands in the bar');
  const says = (/** @type {number} */ most, /** @type {string} */ selector) =>
    [...blocks.get(most).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selectors]) => selectors.split(',').some((one) => one.trim() === selector)).map(([, , body]) => body).join(' ');
  assert.match(says(1279, '.lent .dim'), /display: none/);
  for (const most of blocks.keys()) for (const selector of ['.lent', '.menubar > .lent']) assert.doesNotMatch(says(most, selector), /display|visibility|opacity/);
  assert.match(says(1279, '.menubar > .mi'), /order: -1/);
  const order = (/** @type {string} */ selector) => Number(/order: (-?\d+)/.exec(says(479, selector))[1]);
  assert.ok(order('.menubar > .mi:first-child') < order('.menubar > .lent') && order('.menubar > .lent') < -1, 'on a phone only the dog stands before them');
});
