// The command that meets a real Barkpark, tried on the stand-in, so that the first real run is about Barkpark and not about it.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FakeBarkpark } from './fake-barkpark.js';

const TOOLS = new URL('../../tools/barkpark/content.json', import.meta.url);
let barkpark, folder;
before(async () => {
  barkpark = await new FakeBarkpark({ start: JSON.parse(readFileSync(TOOLS, 'utf8')), floors: { osMarket: { stock: 0 } } }).open();
  folder = mkdtempSync(join(tmpdir(), 'barkos-'));
  for (const person of ['nora', 'mateo']) writeFileSync(join(folder, person), `${person}-in-the-test\n`, { mode: 0o600 });
});
after(async () => {
  await barkpark.close();
  rmSync(folder, { recursive: true });
});

/** @returns {Promise<{ code: number, said: string }>} */
const run = (...all) => runWith([], ...all);
const runWith = (options, ...all) =>
  new Promise((done) => {
    const { NODE_TEST_CONTEXT, ...env } = process.env;
    const child = spawn(process.execPath, ['--test-reporter=tap', ...options, new URL('real.js', import.meta.url).pathname, ...all], { env });
    let said = '';
    for (const pipe of [child.stdout, child.stderr]) pipe.on('data', (text) => (said += text));
    child.on('close', (code) => done({ code, said }));
  });
const files = () => ['nora', 'mateo'].map((person) => join(folder, person));

test('it runs the whole contract, leaves everything as it was, and says no password', async () => {
  const before = JSON.stringify([...barkpark.store.docs]);
  const { code, said } = await run(barkpark.site, ...files());
  assert.equal(code, 0, said);
  assert.ok(said.match(/^ +ok /gm).length >= 26, said);
  assert.equal(JSON.stringify([...barkpark.store.docs]), before);
  assert.doesNotMatch(said, /in-the-test/);
  assert.equal(barkpark.sessions.size, 0, 'it signs out');
});

test('it sees when something is left behind', async () => {
  const { announce } = barkpark;
  let touched = false;
  barkpark.announce = function (events, person) {
    if (person && !touched) this.store.apply([{ patch: { type: 'osMarket', id: 'NO', inc: { stock: 1 } } }]);
    touched ||= Boolean(person);
    return announce.call(this, events, person);
  };
  // One change is enough to leave something behind; the whole contract was run a moment ago.
  const { code, said } = await runWith(['--test-name-pattern=/stands after a reload|as it found it/'], barkpark.site, ...files());
  barkpark.announce = announce;
  assert.equal(code, 1);
  assert.match(said, / ok \d+ - stands after a reload/);
  assert.match(said, /not ok \d+ - leaves Kelvin's content as it found it/);
});

test('it goes nowhere but to our own tunnel, and takes no file that others can read', async () => {
  assert.equal((await run('https://barkpark.example', ...files())).code, 2);
  assert.equal((await run('http://localhost:18400', ...files())).code, 2);
  const open = join(folder, 'open');
  writeFileSync(open, 'x', { mode: 0o644 });
  const { code, said } = await run(barkpark.site, open, open);
  assert.equal(code, 2);
  assert.match(said, /chmod 600/);
});
