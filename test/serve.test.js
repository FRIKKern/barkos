import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { get } from 'node:http';
import { registerHooks } from 'node:module';
import { after, test } from 'node:test';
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
