import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join, posix, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

/** What the page names ahead, so the browser asks for all of it at once and not one import after the other. */

const root = join(import.meta.dirname, '..');
const page = readFileSync(join(root, 'index.html'), 'utf8');
/** @param {string} rel @param {string} [as] */
const named = (rel, as = '') => [...page.matchAll(/<link rel="(\w+)"[^>]*? href="([^"]+)"/g)].filter(([all, how]) => how === rel && all.includes(as && `as="${as}"`)).map(([, , href]) => href);

test('the page names every file the program is made of, once, and no other', async () => {
  const asked = new Set();
  const hooks = registerHooks({
    resolve(name, context, next) {
      const found = next(name, context);
      if (found.url.startsWith('file:')) asked.add(relative(root, fileURLToPath(found.url)).split(sep).join('/'));
      return found;
    },
  });
  try {
    await import('../src/main.js');
  } finally {
    hooks.deregister();
  }
  const ahead = named('modulepreload');
  assert.ok(asked.size > 50, 'the program was read');
  assert.deepEqual(ahead.filter((file) => !asked.has(file)), [], 'take these out of index.html: nobody imports them');
  assert.deepEqual([...asked].filter((file) => !ahead.includes(file)).sort(), [], 'put these in index.html: the browser finds them late');
  assert.equal(new Set(ahead).size, ahead.length, 'one is named twice');
});

test('the typefaces the first words are written in are asked for with the page, and no other', () => {
  const fonts = named('preload', 'font');
  const styles = readdirSync(join(root, 'styles')).map((name) => readFileSync(join(root, 'styles', name), 'utf8'));
  const asked = styles.flatMap((css) => [...css.matchAll(/url\("?([^")]+\.woff2)"?\)/g)].map(([, address]) => posix.join('styles', address)));
  assert.deepEqual([...fonts].sort(), [...new Set(asked)].sort(), 'the style sheets ask for these');
  assert.deepEqual([...fonts].sort(), readdirSync(join(root, 'fonts')).filter((name) => name.endsWith('.woff2')).map((name) => `fonts/${name}`).sort());
  for (const font of fonts) assert.match(page, new RegExp(`<link rel="preload" as="font" type="font/woff2" crossorigin href="${font}">`), 'or the browser fetches it twice');
});

test('the pictures in the Dock are asked for with the page in both themes, or they come one by one into a tray that is there already', async () => {
  const { open } = await import('./stand-in/browser.js'); // not at the top: it reads the program, and the first test counts what is read
  const icons = (await open()).all('.dock img').flatMap(({ dataset }) => [dataset.dark, dataset.light]);
  const pictures = named('preload', 'image');
  assert.ok(icons.length >= 10);
  assert.deepEqual([...pictures].sort(), icons.map((address) => relative(root, fileURLToPath(address)).split(sep).join('/')).sort());
  for (const picture of pictures) assert.ok(page.includes(`<link rel="preload" as="image" type="image/svg+xml" href="${picture}">`), 'or the browser fetches it twice');
  assert.equal(named('preload').length, pictures.length + named('preload', 'font').length, 'nothing else goes before the program');
});
