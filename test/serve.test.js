import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { get } from 'node:http';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import { after, test } from 'node:test';
import zlib, { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { serve, TRIAL } from '../tools/serve.js';

/** What the desk stands on is chosen by how it is served, never by something in the address. */

const servers = [];
after(() => servers.forEach((server) => server.close()));

/** Asks as a browser would that was sent to `host`. */
async function asker(how, env = {}, start = serve) {
  const server = start(how, env);
  servers.push(server);
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  return (path, host = `127.0.0.1:${how.port}`) =>
    new Promise((yes, no) => {
      get({ port: server.address().port, host: '127.0.0.1', path, headers: { host }, agent: false }, async (answer) => {
        let text = '';
        for await (const piece of answer) text += piece;
        yes({ status: answer.statusCode, text, to: answer.headers.location, type: answer.headers['content-type'], size: Number(answer.headers['content-length']) });
      }).on('error', no);
    });
}
const named = (text) => /<meta name="barkpark" content="([^"]+)">/.exec(text)?.[1];

test('served for the trial, the page knows its Barkpark; served as usual it knows of none, whatever the address says', async () => {
  const trial = await asker(TRIAL);
  const page = await trial('/');
  assert.equal(named(page.text), 'http://127.0.0.1:18400');
  assert.equal(page.size, Buffer.byteLength(page.text), 'the whole page comes');
  const usual = await asker({ port: 8970 });
  assert.equal(named((await usual('/?barkpark=1&trial=1')).text), undefined);
});

test('only the person starting BarkOS on Barkpark can give it an end', async () => {
  const env = { UNTIL: '2032-02-29T00:15:00+05:30' };
  const path = '/?until=2000-01-01T00:00:00Z&UNTIL=2099-01-01T00:00:00Z';
  const own = await asker(TRIAL);
  const local = await asker({ port: 8970 }, env);
  for (const ask of [own, local]) assert.doesNotMatch((await ask(path)).text, /name="until"/);
  const lent = await asker(TRIAL, env);
  for (const address of ['/', path, '/index.html?until=']) {
    const { text } = await lent(address);
    assert.deepEqual(text.match(/<meta name="until"[^>]*>/g), [`<meta name="until" content="${env.UNTIL}">`]);
    assert.equal(named(text), TRIAL.barkpark);
  }
});

test('an unreadable end stops the server before it listens and says how to write one', () => {
  for (const UNTIL of ['', 'tomorrow', '2031-02-29T00:00:00Z', '2032-01-01T25:00:00Z', '2032-01-01T12:00+25:00', '2032-01-01T12:00', '2032-01-01T12:00Z">']) {
    assert.throws(() => serve(TRIAL, { UNTIL }), /UNTIL.*2030-01-01T12:00:00\+01:00/);
  }
});

test('the trial is opened on one address, whichever of its names was asked for', async () => {
  const ask = await asker(TRIAL);
  const { status, to } = await ask('/?theme=light', 'localhost:18960');
  assert.equal(status, 302);
  assert.equal(to, 'http://127.0.0.1:18960/?theme=light');
});

/** Asks, and gives back what came over the wire as it came. */
async function wire(options, path, headers = {}) {
  const server = serve(options);
  servers.push(server);
  await new Promise((ready) => server.listen(0, '127.0.0.1', () => ready(undefined)));
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  const ask = (to, more) =>
    new Promise((yes, no) => {
      get({ port, host: '127.0.0.1', path: to, headers: { host: `127.0.0.1:${options.port}`, ...more }, agent: false }, async (answer) => {
        const pieces = [];
        for await (const piece of answer) pieces.push(piece);
        yes({ status: answer.statusCode, body: Buffer.concat(pieces), headers: answer.headers });
      }).on('error', no);
    });
  return Object.assign(await ask(path, headers), { ask });
}
const bytes = (path) => readFileSync(new URL(`..${path}`, import.meta.url));

test('words come as small as the browser can read them, and are the same words', async () => {
  const own = bytes('/styles/apps.css');
  const { ask } = await wire({ port: 8970 }, '/');
  for (const [reads, way, read] of [['gzip, deflate, br, zstd', 'br', brotliDecompressSync], ['gzip, deflate', 'gzip', gunzipSync], ['br;q=0, gzip;q=0.5', 'gzip', gunzipSync], ['deflate', undefined, (body) => body], ['', undefined, (body) => body]]) {
    const { body, headers } = await ask('/styles/apps.css', { 'accept-encoding': reads });
    assert.equal(headers['content-encoding'], way, reads);
    assert.equal(Number(headers['content-length']), body.length, reads);
    assert.ok(read(body).equals(own), reads);
    assert.match(headers.vary, /accept-encoding/i, 'a cache on the way keeps them apart');
    if (way) assert.ok(body.length < own.length / 3, `${reads}: ${body.length} of ${own.length}`);
  }
  const photo = await ask('/media/desk-dark-480.jpg', { 'accept-encoding': 'gzip, br' });
  assert.equal(photo.headers['content-encoding'], undefined, 'a photograph is small already');
  assert.ok(photo.body.equals(bytes('/media/desk-dark-480.jpg')));
});

test('who has the file already is told so, and gets nothing twice', async () => {
  const reads = { 'accept-encoding': 'gzip, br' };
  const { ask } = await wire({ port: 8970 }, '/');
  for (const path of ['/', '/src/main.js', '/styles/base.css', '/media/desk-dark-480.jpg', '/fonts/Geist-var-latin.woff2']) {
    const { headers } = await ask(path, reads);
    assert.equal(headers['cache-control'], 'no-cache', 'it asks each time');
    const again = await ask(path, { ...reads, 'if-none-match': `"another", W/${headers.etag}` });
    assert.deepEqual([again.status, again.body.length, again.headers.etag], [304, 0, headers.etag], path);
    assert.equal((await ask(path, { ...reads, 'if-none-match': '"another"' })).status, 200, path);
  }
  const small = await ask('/src/main.js', reads);
  const { status } = await ask('/src/main.js', { 'if-none-match': small.headers.etag });
  assert.equal(status, 200, 'whoever can’t read what was sent small has not got it');
});

test('a file that was changed a moment ago is sent as it is now, also when it is as long as it was', async () => {
  let says = 'export const a = 1;';
  const { ask } = await wire({ port: 8970, read: async () => Buffer.from(says) }, '/');
  const reads = { 'accept-encoding': 'br' };
  const before = await ask('/src/main.js', reads);
  says = 'export const a = 2;';
  const after = await ask('/src/main.js', { ...reads, 'if-none-match': before.headers.etag });
  assert.equal(after.status, 200);
  assert.equal(brotliDecompressSync(after.body).toString(), says);
});

test('a file is made small once, however many ask, and once more when it has changed', async () => {
  const { brotliCompress } = zlib;
  let times = 0;
  zlib.brotliCompress = (...how) => (times++, brotliCompress(...how));
  syncBuiltinESMExports();
  try {
    let says = 'export const a = 1;';
    const { ask } = await wire({ port: 8970, read: async () => Buffer.from(says) }, '/');
    const reads = { 'accept-encoding': 'br' };
    await Promise.all([1, 2, 3].map(() => ask('/src/main.js', reads)));
    await ask('/src/main.js', reads);
    assert.equal(times, 1);
    says = 'export const a = 2;';
    await ask('/src/main.js', reads);
    assert.equal(times, 2);
  } finally {
    zlib.brotliCompress = brotliCompress;
    syncBuiltinESMExports();
  }
});

test('the page that knows its Barkpark is never taken for the one that knows of none', async () => {
  const usual = await wire({ port: 8970 }, '/');
  const trial = await wire(TRIAL, '/', { 'if-none-match': usual.headers.etag });
  assert.equal(trial.status, 200);
  assert.equal(named(trial.body.toString()), TRIAL.barkpark);
});

test('no question stops the server, however strange', async () => {
  for (const how of [TRIAL, { port: 8970 }]) {
    const ask = await asker(how);
    for (const path of ['/%', '//', '///', '/%E0%A4%A', '/src/%00.js', `/src/${'a'.repeat(5000)}.js`, '/src/main.js/x.js', '/src', '/src/..%2f..%2f..%2fhosts.js'])
      assert.ok([400, 404].includes((await ask(path)).status), path.slice(0, 40));
    assert.equal((await ask('/')).status, 200, 'and it lives on');
  }
});

test('a file that goes away while it is read isn’t here, and the server lives on', async () => {
  const read = async (file) => {
    if (file.endsWith('main.js')) throw Object.assign(new Error('gone'), { code: 'ENOENT' });
    return Buffer.from('<head></head>');
  };
  const ask = await asker({ port: 8970, read });
  assert.equal((await ask('/src/main.js')).status, 404);
  assert.equal((await ask('/')).status, 200);
});

test('Chrome is told what BarkOS is as an app of its own, and every picture of it is there', async () => {
  const ask = await asker({ port: 8970 });
  const [, where] = /<link rel="manifest" href="([^"]+)">/.exec((await ask('/')).text);
  const { type, text } = await ask(`/${where}`);
  assert.match(type, /^application\/manifest\+json/);
  const app = JSON.parse(text);
  assert.deepEqual([app.name, app.display, app.start_url], ['BarkOS', 'standalone', '/']);
  assert.ok(['192x192', '512x512'].every((size) => app.icons.some(({ sizes }) => sizes === size)), 'without these two Chrome doesn’t offer it');
  for (const { src, sizes } of app.icons) {
    const picture = readFileSync(new URL(`../media/${src}`, import.meta.url));
    assert.equal(`${picture.readUInt32BE(16)}x${picture.readUInt32BE(20)}`, sizes, src);
    assert.equal((await ask(`/media/${src}`)).type, 'image/png');
  }
});

test('the desk’s own files are served, and nothing else in the folder', async () => {
  const ask = await asker({ port: 8970 });
  assert.match((await ask('/src/main.js')).type, /^text\/javascript/);
  assert.equal((await ask('/media/desk-dark-480.jpg')).type, 'image/jpeg');
  for (const path of ['/.git/config', '/src/../package.json', '/package.json', '/tools/serve.js', '/docs/SHAPE.md', '/test/gate.test.js', '/src/%2e%2e/tools/serve.js', '/..%2f..%2fetc/passwd'])
    assert.equal((await ask(path)).status, 404, path);
});

test('addresses keep their slashes when the local file system uses Windows paths', async () => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      return next(name === 'node:path' ? 'node:path/win32' : name, context);
    },
  });
  try {
    const { serve } = await import('../tools/serve.js?windows');
    const ask = await asker({ port: 8970, read: async (file) => Buffer.from(file) }, {}, serve);
    assert.match((await ask('/')).text, /\\index\.html$/);
    assert.match((await ask('/src/main.js')).text, /\\src\\main\.js$/);
  } finally {
    hooks.deregister();
  }
});

test('a backslash in the address is refused before any file is read', async () => {
  let reads = 0;
  const ask = await asker({ port: 8970, read: async () => (reads++, Buffer.from('read')) });
  for (const path of ['/src/a%5c..%5c..%5cpackage.js', '/src/%5Cfile.js']) assert.equal((await ask(path)).status, 404);
  assert.equal(reads, 0);
});
