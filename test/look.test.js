import assert from 'node:assert/strict';
import { test } from 'node:test';
import { T } from '../src/motion/tokens.js';
import { readStyles, rulesOf } from './stand-in/boxes.js';
import { open } from './stand-in/browser.js';

/** What the style sheets promise: words that can be read in both themes, and nothing that moves by itself. */

const css = readStyles();
const rules = rulesOf(css);

/** The colours of a theme, as red, green, blue and how much of it. */
function coloursOf(theme) {
  const own = rules.find((rule) => rule.selector === `.${theme}` && /--face/.test(rule.body)).body;
  const named = new Map([...own.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6}|rgba\([^)]*\)|var\(--[\w-]+\))/g)].map(([, name, value]) => [name, value]));
  const read = (value) => {
    const [, other] = /^var\(--([\w-]+)\)$/.exec(value) ?? [];
    if (other) return read(named.get(other));
    if (value.startsWith('rgba')) return value.match(/[\d.]+/g).map(Number);
    const hex = value.length === 4 ? value.replace(/[^#]/g, '$&$&') : value;
    return [...[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)), 1];
  };
  return (name) => {
    if (!named.has(name)) throw new Error(`There is no --${name} in ${theme}`);
    return read(named.get(name));
  };
}
const over = ([r, g, b, part], ground) => [r, g, b].map((x, i) => x * part + ground[i] * (1 - part));
function brightness(colour) {
  const [r, g, b] = colour.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(words, ground) {
  const [a, b] = [brightness(over(words, ground)), brightness(ground)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

for (const theme of ['dark', 'light']) {
  const colour = coloursOf(theme);
  const ground = (...names) => names.reduce((below, name) => over(colour(name), below), [0, 0, 0]);
  const canBeRead = (words, ...grounds) => {
    const found = contrast(colour(words), ground(...grounds));
    assert.ok(found >= 4.5, `--${words} on ${grounds.join(' with ')} is ${found.toFixed(2)} to 1 in ${theme}`);
  };

  test(`every word can be read in the ${theme} theme, on every surface it stands on`, () => {
    for (const surface of ['desk', 'face', 'back', 'menu', 'ask', 'pane']) for (const words of ['fg', 'fg2', 'fg3']) canBeRead(words, surface);
    for (const surface of ['face', 'menu', 'ask']) for (const words of ['fg', 'fg2']) for (const touched of ['hover', 'on']) canBeRead(words, surface, touched);
    canBeRead('solidfg', 'solid');
    canBeRead('solidfg', 'solid', 'solid-hover');
    for (const person of ['nora', 'aiko', 'mateo', 'priya', 'scout']) {
      canBeRead('ink', person);
      canBeRead(person, 'face');
    }
  });

  test(`what falls short can be told from what is ready in the ${theme} theme`, () => {
    assert.ok(contrast(colour('lit'), ground('face')) >= 3);
    assert.ok(contrast(colour('lit'), ground('face')) > contrast(colour('bar'), ground('face')) * 1.5);
  });
}

test('the page’s own words wrap: nothing that forbids it reaches a paragraph, or anything it lies in', async () => {
  const b = await open('#write');
  const forbidding = rules.filter(({ body }) => /white-space:\s*(pre|nowrap)(?!-)/.test(body)).map(({ selector }) => selector).filter((selector) => !selector.includes(':'));
  assert.ok(forbidding.length > 5);
  for (const words of b.all('.col p'))
    for (let one = words; one !== b.document.body; one = one.parentNode) assert.deepEqual(forbidding.filter((selector) => one.matches(selector)), []);
});

test('only the wall that waits and the caret go on by themselves, and not with reduced motion', () => {
  assert.deepEqual([...css.matchAll(/@keyframes (\w+)/g)].map(([, name]) => name), ['now', 'blink']);
  const running = [...css.matchAll(/([^{}]+)\{[^{}]*animation:(?!\s*none)/g)].map(([, selector]) => selector.trim());
  assert.ok(running.length >= 2);
  for (const selector of running) assert.match(selector, /:not\(\.calm\)/);
});

test('the style sheets hold no time of their own: what they name is what the program says', () => {
  const named = [...css.matchAll(/var\(--t-(\w+), (\d+)ms\)/g)];
  assert.ok(named.length >= 4);
  for (const [whole, name, ms] of named) assert.equal(Number(ms), T.light[name], whole);
  const loose = [...css.matchAll(/transition[^;}]*/g)].flatMap(([rule]) => rule.replace(/var\([^)]*\)/g, '').match(/[\d.]+m?s\b/g) ?? []);
  assert.deepEqual(loose, []);
});

test('light under the pointer comes and goes at once, as on a Mac', () => {
  const slow = rules.filter(({ body }) => /transition:/.test(body)).map(({ selector }) => selector.trim());
  // the keyboard's ring, the bar that turns when it is enough, and what is laid into its gap: no Mac has those last two
  assert.deepEqual(slow.sort(), ['.tk .b.turns', '.tk .b.waits', 'button:focus-visible::after']);
});
