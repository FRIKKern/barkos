import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readStyles, rulesOf } from './stand-in/boxes.js';
import { open, SCREEN } from './stand-in/browser.js';

/** The gap between the windows and the Dock: a question has it, and what is said meanwhile stands above. With the windows of `#write`, at 1600 × 1000, it covers nothing. */

const HIGH = 40; // px, a note
const rules = rulesOf(readStyles()).flatMap(({ selector, body }) => {
  const [, px] = /(?:^|;)\s*bottom:\s*(\d+)px/.exec(body) ?? [];
  return px && !/:(?!not)/.test(selector) ? [{ selector, px: Number(px) }] : [];
});
/** px from the bottom of the screen, by what the style sheets say. */
const up = (note) => rules.findLast(({ selector }) => note.matches(selector)).px;
/** Also those on their way out. */
const all = (b) => b.element.querySelectorAll('.note');
const heights = (b) => all(b).map(up).toSorted((one, other) => one - other);
const asks = (b, key, run) => b.desk.notes.ask(key, () => ({ says: `About ${key}?`, choices: [{ text: 'Fine', run }] }));
const question = (b) => b.one('.note.asks');
const said = (b) => b.one('.note:not(.asks)');
/** Until all is at rest, and in every picture on the way nothing lies on anything else. */
function watch(b) {
  for (let i = 0; i < 20; i++) {
    assert.equal(new Set(heights(b)).size, all(b).length, `in picture ${i} two of them have the same place`);
    b.frame();
  }
  b.settle();
}

test('a question lies over no window, though a note was there before it', async () => {
  const b = await open('#write');
  const free = Math.min(...b.all('.win').map((one) => SCREEN.h - one.getBoundingClientRect().bottom));
  for (const before of [() => {}, () => b.desk.notes.say('Something was done')]) {
    before();
    watch(b);
    asks(b, 'one');
    watch(b);
    assert.equal(all(b).length, 1, 'what was there gives way');
    assert.ok(up(question(b)) + HIGH <= free, `it reaches ${up(question(b)) + HIGH} px up, and the windows end at ${free}`);
    b.click(b.button(/^Fine$/, '.note.asks button'));
    assert.equal(all(b).length, 0);
  }
});

test('what is said while a question waits stands above it, and neither moves afterwards', async () => {
  const b = await open('#write');
  asks(b, 'one');
  watch(b);
  const one = question(b);
  b.desk.notes.say('Something was done');
  watch(b);
  const note = said(b);
  assert.ok(up(note) >= up(one) + HIGH, 'clear of each other');
  assert.ok(question(b) === one);
  const place = up(note);
  b.tap(b.button(/^Fine$/, '.note.asks button'));
  watch(b);
  assert.ok(said(b) === note && up(note) === place, 'answered, and the note stays where it is');
  asks(b, 'two');
  watch(b);
  assert.ok(said(b) === note && up(note) === place, 'and it isn’t in the way of the next one');
  b.tap(b.button(/^Fine$/, '.note.asks button'));
  b.settle();
  b.desk.notes.say('Something else was done');
  watch(b);
  assert.equal(up(said(b)), up(one), 'with no question the gap is free');
});

test('a question that comes as a note goes, or after another one, is alone in its place from the first picture', async () => {
  const b = await open('#write');
  b.desk.notes.say('Something was done');
  watch(b);
  b.desk.notes.clear();
  asks(b, 'one', () => b.desk.notes.say('That was the answer'));
  asks(b, 'two');
  watch(b);
  b.tap(b.button(/^Fine$/, '.note.asks button'));
  watch(b);
  assert.match(question(b).textContent, /About two/);
  assert.equal(said(b).textContent, 'That was the answer');
  assert.ok(up(said(b)) > up(question(b)), 'the next one is waiting already, so it has the gap');
});
