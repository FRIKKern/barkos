/**
 * Do the tests bite? One fault at a time is planted, in memory only, and the tests named beside it must notice.
 *
 *   npm run bite                  every fault
 *   npm run bite -- gate          those whose name or tests have this word in them
 *   AT_ONCE=4 npm run bite        four at once and not two, on a machine that has nothing else to do
 *
 * A test that had to be stopped has noticed nothing, unless it had said so before. It is counted by itself, and the run is red.
 */
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { faults, misplaced } from './faults.js';
import { runWithin } from './limit.js';
import { isUnreadable } from './unreadable.js';

const root = join(import.meta.dirname, '../..');
const AT_ONCE = Number(process.env.AT_ONCE) || Math.max(1, Math.min(2, availableParallelism() - 2));

const MB = 2048; // for a test and everything under it
const LONGEST = 60_000; // ms
/** ms a test may take with a fault in it, from what it took without: long enough for all of it to wait in vain a few times. @param {number} took */
const enough = (took) => Math.min(LONGEST, Math.max(15_000, took * 6));

/** Whether the tests are green. @param {string} tests @param {object} [plant] @param {number} [ms] */
async function run(tests, plant, ms = LONGEST) {
  const hooks = plant ? ['--import', './test/bite/plant.js'] : [];
  const env = { ...process.env, ...(plant && { PLANT: JSON.stringify(plant) }) };
  delete env.NODE_TEST_CONTEXT;
  const words = [`--max-old-space-size=${MB}`, ...hooks, '--test-reporter=tap', `test/${tests}.test.js`];
  const { code, said, took, ...ended } = await runWithin(process.execPath, words, { mb: MB, ms, cwd: root, env });
  const stopped = ended.stopped || (/heap out of memory/.test(said) ? 'memory' : '');
  const noticed = /^\s*not ok \d+ - (.*)$/m.exec(said)?.[1] ?? (stopped ? '' : said.trim().split('\n')[0]);
  return { green: code === 0, broken: isUnreadable(said), noticed, stopped: stopped && `stopped, out of ${stopped}`, took };
}

const word = process.argv[2] ?? '';
const chosen = faults.filter(({ name, tests }) => `${name} ${tests}`.includes(word));
const lost = misplaced().filter((fault) => chosen.includes(fault));
const wrong = lost.map(({ name, file }) => `has no place to stand in ${file} any more: ${name}`);

/** @type {Map<string, number>} ms each test may take */
const limits = new Map();
for (const tests of new Set(chosen.map((fault) => fault.tests))) {
  const { green, stopped, took } = await run(tests);
  if (!green) wrong.push(`test/${tests}.test.js is ${stopped || 'red'} before anything is planted, so it can't say anything`);
  limits.set(tests, enough(took));
}

if (!chosen.length) wrong.push(`no fault has “${word}” in it`);
let count = 0;
let halted = 0;
if (!wrong.length) {
  const waiting = [...chosen];
  const work = async () => {
    for (let fault = waiting.shift(); fault; fault = waiting.shift()) {
      const { green, noticed, broken, stopped } = await run(fault.tests, fault, limits.get(fault.tests));
      if (broken) wrong.push(`can’t be read as a program, so it proves nothing: ${fault.name}`);
      const isStopped = Boolean(stopped && !noticed);
      const by = noticed && !green ? `\n         by “${noticed}”${stopped && `, and then ${stopped}`}` : '';
      console.log(`${green ? 'NOT NOTICED' : isStopped ? stopped.toUpperCase() : 'noticed'}  ${fault.name}${by}`);
      if (green) wrong.push(`nobody noticed: ${fault.name}`);
      else if (isStopped) wrong.push(`${stopped}, so nobody noticed: ${fault.name}`);
      else count++;
      if (isStopped) halted++;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
}

if (halted) console.log(`\n${count} of ${chosen.length} faults were noticed, and ${halted} were only stopped.`);
console.log(wrong.length ? `\n${wrong.join('\n')}` : `\nAll ${chosen.length} faults were noticed.`);
process.exitCode = wrong.length ? 1 : 0;
