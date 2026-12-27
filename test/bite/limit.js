/**
 * Runs a program, and stops it and everything under it when they hold too much memory together or take too long.
 *
 * A limit on Node's own heap isn't enough: a test that fails with a whole element in its hand can fill the machine outside it.
 * So the program is looked at from the outside, a few times a second. If that can't be done, it is stopped: nobody would know.
 */
import { execFile, spawn } from 'node:child_process';

const LOOK = 200; // ms between two looks
const ANSWER = 1000; // ms `ps` has to answer in
const WORDS = 1_000_000; // letters of what it says that are kept: the first ones, where the first fault stands

/** @typedef {{ pid: number, parent: number, group: number, mb: number, began: string }} Process */
/** @typedef {import('node:child_process').ChildProcess} Child */

/** Every process on the machine. @returns {Promise<Process[]>} */
const processes = () =>
  new Promise((yes, no) => {
    const asked = execFile('ps', ['-axo', 'pid=,ppid=,pgid=,rss=,lstart='], { maxBuffer: 1 << 24 }, (error, stdout) => {
      clearTimeout(late);
      if (error) return no(error);
      const read = ([pid, parent, group, kb, ...began]) => ({ pid: Number(pid), parent: Number(parent), group: Number(group), mb: Number(kb) / 1024, began: began.join(' ') });
      yes(stdout.trim().split('\n').map((line) => read(line.trim().split(/\s+/))));
    });
    const late = setTimeout(() => {
      asked.kill('SIGKILL');
      no(new Error('ps doesn’t answer')); // and we don't wait for it to end
    }, ANSWER);
  });

/** Whether it has ended, so that its number can be given to another. @param {Child} child */
const hasEnded = (child) => child.exitCode !== null || child.signalCode !== null;

/** Whether anybody has this number. @param {number} pid */
function isTaken(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

/**
 * The one we started, its group, and all that descend from them, found by number and never by name. One that has left the group
 * and whose parent has ended is still ours: it is known from the last look by its number and when it began.
 * @param {Child} child @param {Map<number, string>} known those of the last look, and then of this one
 */
async function family(child, known) {
  const hadEnded = hasEnded(child);
  const all = await processes();
  const isGiven = hadEnded && all.some(({ pid }) => pid === child.pid); // no number is given away while there is a group with it
  const found = all.filter(({ pid, group, began }) => (group === child.pid && !isGiven) || known.get(pid) === began);
  if (!hasEnded(child) && !found.some(({ pid }) => pid === child.pid)) throw new Error('ps doesn’t show what we started');
  for (const one of found) found.push(...all.filter((other) => other.parent === one.pid && !found.includes(other))); // it grows as it is read
  known.clear();
  for (const { pid, began } of found) known.set(pid, began);
  return found;
}

/** @param {number} pid or less than 0 for a whole group @param {NodeJS.Signals} signal */
function tell(pid, signal) {
  try {
    process.kill(pid, signal);
  } catch {
    // it has ended by itself
  }
}

const quit = () => process.exit(1);
/** What stops us. The keys ⌃C, ⌃\ and ⌃Z don't reach what we started, as it has a group of its own: and with us paused, nobody would look after it. */
const STOPS = /** @type {NodeJS.Signals[]} */ (['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGQUIT', 'SIGTSTP']);

/** All of them. They are held still first, so none can begin another while we look. @param {() => Promise<Process[]>} look */
async function stopAll(look) {
  let count = -1;
  let all = [];
  while (all.length > count) {
    count = all.length;
    for (const { pid } of all) tell(pid, 'SIGSTOP');
    all = await look();
  }
  for (const { pid } of all) tell(pid, 'SIGKILL');
}

/**
 * @param {string} program @param {string[]} words
 * @param {{ mb: number, ms: number, cwd?: string, env?: Record<string, string | undefined> }} most what it may hold, with everything under it, and how long it may take
 * @returns {Promise<{ code: number | null, said: string, stopped: '' | 'memory' | 'time' | 'sight', held: number, took: number }>}
 *   `stopped`: what it ran out of, if we stopped it. Out of sight: its memory can't be seen, so nobody would know. `held`: the most that was seen, in MB
 */
export function runWithin(program, words, { mb, ms, ...how }) {
  const began = Date.now();
  const child = spawn(program, words, { ...how, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  let stopped = /** @type {'' | 'memory' | 'time' | 'sight'} */ ('');
  let held = 0;
  let isOver = false;
  const hear = (text) => said.length < WORDS && (said += text);
  child.stdout.on('data', hear);
  child.stderr.on('data', hear);

  /** @type {Map<number, string>} */
  const known = new Map();
  const mine = () => family(child, known);
  /** Is there somebody with its number after it has ended, then its group is gone, and that one is a stranger. */
  const stopGroup = () => (!hasEnded(child) || !isTaken(child.pid)) && tell(-child.pid, 'SIGKILL');
  /** Without looking first: the group, and those of the last look that may have left it. */
  const stopBlindly = () => {
    stopGroup();
    for (const pid of known.keys()) if (pid !== child.pid) tell(pid, 'SIGKILL');
  };
  const look = async () => {
    try {
      const all = await mine();
      if (isOver) return;
      held = Math.max(held, all.reduce((sum, one) => sum + one.mb, 0));
      if (held > mb) stopped = 'memory';
      else if (Date.now() - began > ms) stopped = 'time';
      if (!stopped) return void setTimeout(look, LOOK);
      await stopAll(mine);
    } catch {
      if (isOver) return;
      stopped ||= 'sight';
      stopBlindly();
    }
    for (const pipe of [child.stdout, child.stderr]) pipe.destroy(); // or one that got away could keep us waiting
  };

  // if we are stopped ourselves, nobody would look after them
  process.on('exit', stopBlindly);
  for (const signal of STOPS) process.on(signal, quit);

  return new Promise((done, no) => {
    child.on('error', no);
    child.on('spawn', look);
    child.on('close', (code) => {
      isOver = true;
      stopGroup(); // what it left behind, that nobody looks at any more
      process.off('exit', stopBlindly);
      for (const signal of STOPS) process.off(signal, quit);
      done({ code, said, stopped, held: Math.round(held), took: Date.now() - began });
    });
  });
}
