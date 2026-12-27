import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { misplaced } from './faults.js';
import { isUnreadable } from './unreadable.js';

test('every fault we plant still has its one place in the code, or it proves nothing', () => {
  assert.deepEqual(misplaced().map(({ name, file }) => `${file}: ${name}`), []);
});

/** What Node says of a program, as run.js hears it. */
function saidOf(program) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--test-reporter=tap', '--input-type=module', '--eval', program], { encoding: 'utf8', env });
  assert.equal(status, 1, stdout + stderr);
  return stdout + stderr;
}
const testing = (what) => `import assert from 'node:assert/strict'; import { test } from 'node:test'; test('one', async () => { ${what} });`;

test('a fault that can’t be read as a program is told from a test that only shows the word', () => {
  assert.ok(isUnreadable(saidOf('export const a = ;')), 'before any test');
  assert.ok(isUnreadable(saidOf(testing("await import('data:text/javascript,const a = ;');"))), 'in a test');
  assert.ok(!isUnreadable(saidOf(testing("assert.match('<p>\\n  if (!(error instanceof SyntaxError)) say();', /Turn on/);"))), 'a page that has the word in it');
  assert.ok(!isUnreadable(saidOf(testing("assert.equal('one', 'other', 'SyntaxError');"))), 'a test that names it');
});
