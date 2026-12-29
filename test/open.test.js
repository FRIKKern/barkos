import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDesk } from '../src/main.js';
import { begin } from './stand-in/browser.js';

const page = readFileSync(join(import.meta.dirname, '../index.html'), 'utf8');

/** Stop at the door to the store, so the browser can be given or denied one thing at a time. */
function visit(site = false) {
  const { browser: { window, document, element } } = begin({ address: '#beside' }, () => new Promise(() => {}));
  const warning = document.createElement('p');
  warning.hidden = true;
  const messages = [];
  const meta = document.createElement('meta');
  meta.setAttribute('content', 'kelvin');
  document.querySelector = (name) => {
    if (name === '.desk') return element;
    if (name === '#unsupported') return warning;
    return site && name === 'meta[name="barkpark"]' ? meta : null;
  };
  Object.assign(window, {
    Element: element.constructor, Object, Map, Array, String, Promise, Intl, crypto, AbortController, AbortSignal, ReadableStream, TextEncoder, TextDecoderStream, BigInt, queueMicrotask,
    fetch: () => assert.fail('nothing should be sent'),
    console: { error: (...words) => messages.push(words.join(' ')) },
    BroadcastChannel: class { postMessage() {} addEventListener() {} },
  });
  return { window, element, warning, messages };
}

test('without JavaScript the page itself explains what to turn on', () => {
  assert.match(page, /<noscript>.*Turn on JavaScript.*BarkOS.*<\/noscript>/);
  assert.doesNotMatch(page, /Opening BarkOS/);
});

test('the advice is in plain words and hidden until it is needed', () => {
  assert.match(page, /<p [^>]*id="unsupported"[^>]*hidden[^>]*>This browser is too old for BarkOS\. Try the latest version of Chrome\.<\/p>/);
  assert.match(page, /<script nomodule>.*hidden = false/);
  assert.match(page, /import\('\.\/src\/main\.js'\).*openDesk\(window\)[^]*?hidden = false;[^]*?throw error/);
  assert.match(page, /\.advice \{[^}]*width: 90%;[^}]*background: #242425; color: #fff;/);
});

test('a missing file calls for a reload, and only unreadable syntax calls the browser too old', async () => {
  const [, script] = /<script type="module">([^]*?)<\/script>/.exec(page);
  const [, original] = /id="unsupported"[^>]*>([^<]+)</.exec(page);
  const run = new Function('loaded', 'document', script.replace("import('./src/main.js')", 'return loaded'));
  const reload = 'BarkOS couldn’t open. Reload the page or try the latest version of Chrome.';
  for (const [error, advice] of [[new TypeError('File missing'), reload], [new Error('Could not start'), reload], [new SyntaxError('Unexpected token'), original]]) {
    const warning = { hidden: true, textContent: original };
    const document = { getElementById: (id) => id === 'unsupported' && warning };
    await assert.rejects(run(Promise.reject(error), document), (reason) => reason === error);
    assert.equal(warning.hidden, false);
    assert.equal(warning.textContent, advice, error.name);
  }
});

const common = [
  'Array.prototype.at', 'String.prototype.at', 'String.prototype.replaceAll', 'Promise.allSettled', 'queueMicrotask',
  'document.fonts.load', 'Image.prototype.decode', 'MutationObserver', 'Element.prototype.replaceChildren', 'requestAnimationFrame',
  'Array.prototype.flat', 'Array.prototype.flatMap', 'String.prototype.normalize', 'Object.fromEntries', 'matchMedia',
  'Map.groupBy', 'Intl.Segmenter', 'crypto.randomUUID', 'navigator.locks.request', 'Array.prototype.findLast', 'Object.hasOwn',
];
const signedIn = ['AbortSignal.any', 'AbortSignal.timeout', 'TextDecoderStream', 'TextEncoder', 'ReadableStream.prototype.pipeThrough', 'ReadableStream.prototype.getReader', 'BigInt.asUintN', 'AbortController', 'fetch', 'localStorage', 'sessionStorage'];

function without(window, name) {
  const parts = name.split('.');
  const last = parts.pop();
  let here = window;
  for (const part of parts) {
    const copy = Object.create(here[part]);
    Object.defineProperty(here, part, { configurable: true, value: copy });
    here = copy;
  }
  Object.defineProperty(here, last, { configurable: true, value: undefined });
}

for (const site of [false, true])
  for (const name of [...common, ...(site ? signedIn : ['BroadcastChannel'])])
    test(`${site ? 'sign-in' : 'the demo'} explains why it cannot open without ${name}`, async () => {
      const { window, warning, element, messages } = visit(site);
      without(window, name);
      await Promise.race([openDesk(window), new Promise((resolve) => setImmediate(resolve))]);
      assert.equal(warning.hidden, false);
      assert.ok(messages.join(' ').includes(name), messages.join(' '));
      assert.ok(!element.children.length && !window.document.body.querySelector('.gate'));
    });

test('the demo opens without sign-in tools or Promise.withResolvers and shows no advice', async () => {
  const { window, element, warning, messages } = visit();
  for (const name of signedIn) without(window, name);
  window.Promise = { allSettled: Promise.allSettled };
  await openDesk(window);
  assert.ok(element.querySelector('.tr') && element.querySelector('.page'));
  assert.ok(element.querySelector('.clock[role="slider"]'), 'and its clock can be drawn');
  assert.ok(warning.hidden && !messages.length);
});

test('sign-in can open without BroadcastChannel', async () => {
  const { window, warning, messages } = visit(true);
  delete window.BroadcastChannel;
  await Promise.race([openDesk(window), new Promise((resolve) => setImmediate(resolve))]);
  assert.ok(window.document.body.querySelector('.gate .card'));
  assert.ok(warning.hidden && !messages.length);
});

test('if the browser refuses the lock the person hears why and the error reaches the console', async () => {
  const { window, warning } = visit();
  const refused = new Error('No lock');
  const request = Promise.reject(refused);
  request.catch(() => {}); // even a broken desk that never listens must not stop the test
  window.navigator.locks.request = () => request;
  const result = await Promise.race([openDesk(window).catch((error) => error), new Promise((resolve) => setImmediate(resolve))]);
  assert.equal(result, refused);
  assert.equal(warning.hidden, false);
  assert.match(warning.textContent, /BarkOS.*try/i);
});

test('an unrelated failure still reaches the caller', async () => {
  const { window, warning } = visit();
  const fault = new Error('A different fault');
  window.BroadcastChannel = class { constructor() { throw fault; } };
  await assert.rejects(openDesk(window), (error) => error === fault);
  assert.equal(warning.hidden, false);
  assert.doesNotMatch(warning.textContent, /too old/);
});

for (const [thing, key] of [[Map, 'groupBy'], [Intl, 'Segmenter']])
  test(`the desk stops before using the missing ${key}`, async (t) => {
    const { window, warning } = visit();
    const was = thing[key];
    t.after(() => (thing[key] = was));
    thing[key] = undefined;
    await openDesk(window);
    assert.equal(warning.hidden, false);
  });
