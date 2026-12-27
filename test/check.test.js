import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

/** The check itself, in a small folder of its own: it is green only when what it stands for is so. */

const folders = [];
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true })));

const GREEN = "import { test } from 'node:test';\ntest('fine', () => {});\n";
const RED = "import { test } from 'node:test';\ntest('broken', () => { throw new Error('it is broken'); });\n";

/** @param {Record<string, string>} files what is committed */
function folder(files) {
  const root = mkdtempSync(join(tmpdir(), 'barkos-check-'));
  folders.push(root);
  const write = (file, text) => (mkdirSync(join(root, dirname(file)), { recursive: true }), writeFileSync(join(root, file), text));
  const git = (...args) => assert.equal(spawnSync('git', ['-C', root, '-c', 'user.name=check', '-c', 'user.email=check@example.invalid', ...args]).status, 0, args.join(' '));
  mkdirSync(join(root, 'tools'));
  for (const name of ['check.js', 'as-committed.js']) writeFileSync(join(root, 'tools', name), readFileSync(join(import.meta.dirname, '../tools', name), 'utf8'));
  for (const [file, text] of Object.entries({ 'package.json': '{ "type": "module" }\n', ...files })) write(file, text);
  git('init', '-q');
  git('add', '.');
  git('commit', '-q', '-m', 'as it was');
  const { NODE_TEST_CONTEXT, ...env } = process.env;
  const check = (...lane) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, ['tools/check.js', ...lane], { cwd: root, env, encoding: 'utf8' });
    return { isGreen: status === 0, says: stdout + stderr };
  };
  return { root, write, check };
}

test('what is committed and broken is never called whole, whatever letters its name has', () => {
  assert.ok(folder({ 'test/blue.test.js': GREEN }).check().isGreen);
  const { isGreen, says } = folder({ 'test/blue.test.js': GREEN, 'test/blå.test.js': RED }).check();
  assert.equal(isGreen, false);
  assert.match(says, /it is broken/);
});

test('what another lane is in the middle of doesn’t stop you, and is named; it does stop them', () => {
  const { write, check } = folder({ 'test/desk.test.js': GREEN, 'test/store/net.test.js': GREEN });
  write('test/store/net.test.js', RED);
  const { isGreen, says } = check();
  assert.ok(isGreen);
  assert.match(says, /another lane is working on them: test\/store\/net\.test\.js/);
  assert.equal(check('store').isGreen, false);
  assert.equal(check('all').isGreen, false);
  assert.equal(check('nobody').isGreen, false, 'and a lane that doesn’t exist is no way round it');
});

test('a mend that isn’t committed is named, since what is committed is still broken', () => {
  const { write, check } = folder({ 'test/desk.test.js': RED });
  assert.equal(check().isGreen, false);
  write('test/desk.test.js', GREEN);
  const { isGreen, says } = check();
  assert.ok(isGreen);
  assert.match(says, /Changed and not committed, so whoever fetches this has it as it was: test\/desk\.test\.js/);
});

test('a test that is deleted here, by whoever it was, and not in git is named', () => {
  for (const file of ['test/other.test.js', 'test/store/net.test.js']) {
    const { root, check } = folder({ 'test/desk.test.js': GREEN, [file]: RED });
    rmSync(join(root, file));
    assert.match(check().says, new RegExp(`Deleted here and not in git, so nobody has checked it: ${file}`));
  }
});

test('a file nobody has given to git is named, since a clean copy goes without it', () => {
  const { write, check } = folder({ 'test/desk.test.js': GREEN });
  assert.doesNotMatch(check().says, /Not in git/);
  write('test/new.test.js', GREEN);
  assert.match(check().says, /Not in git yet, so whoever fetches this goes without: test\/new\.test\.js/);
});
