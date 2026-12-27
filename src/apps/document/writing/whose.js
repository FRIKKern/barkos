import { bySentence, changes, isEnd, isHalf, narrowed, SENTENCE } from './merge.js';

/**
 * Whose each letter is. Two people write the same words, so it can't be read out of the text afterwards who wrote which of
 * them. It is remembered instead, letter by letter, from the moment they come: this one I put there in this step, that one I
 * took away in that step, and the rest is somebody else's or was there from before.
 *
 * A step that is taken back is only marked so. What it put there is then not seen, and what it took away is.
 *
 * Beside each is the moment it happened. A new one begins whenever something is sent to be saved, so what was sent in one of
 * them can be read out again, and whose it was.
 *
 * @typedef {import('./merge.js').Hunk} Hunk
 * @typedef {import('./history.js').Step} Step
 * @typedef {{ text: string, by: Step | null, came: number, gone: Map<Step, number>, isWhole?: boolean }} Run letters that came
 *   together, when, and the steps that took them away, and when. `isWhole`: they came or went as whole sentences
 */

/** @param {string} text @returns {Run[]} nobody's in particular */
export const plain = (text) => (text ? [{ text, by: null, came: 0, gone: new Map() }] : []);

/** Whether it has been taken back. @param {Step | null} step @param {number} [moment] now, if nothing else is said */
export const isBack = (step, moment = Infinity) => Boolean(step && step.turns.filter((turn) => turn <= moment).length % 2);
/** @param {Run} run @param {number} [moment] */
export const isSeen = ({ by, came, gone }, moment = Infinity) => came <= moment && !isBack(by, moment) && ![...gone].some(([step, at]) => at <= moment && !isBack(step, moment));

/** @param {Run[]} runs @param {number} [moment] */
export const wordsOf = (runs, moment) => runs.filter((run) => isSeen(run, moment)).map(({ text }) => text).join('');
/** @param {Run} run @returns {Run} */
const copy = (run) => ({ ...run, gone: new Map(run.gone) });

/** @param {Run[]} runs @param {Step} step */
export const hasPart = (runs, step) => runs.some(({ by, gone }) => by === step || gone.has(step));

/** Where the letter after so many seen ones begins, in a run of its own. @param {Run[]} runs @param {number} at @returns {number} */
function cut(runs, at) {
  let before = 0;
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    if (!isSeen(run)) continue;
    if (before === at) return i;
    if (before + run.text.length > at) {
      const head = at - before;
      runs.splice(i, 1, { ...run, text: run.text.slice(0, head) }, { ...copy(run), text: run.text.slice(head) });
      return i + 1;
    }
    before += run.text.length;
  }
  return runs.length;
}

/** Whole ones. Also right behind somebody's half one, if it can be seen that a new one begins. @param {string} before @param {string} text */
const areSentences = (before, text) => /\S/.test(text) && isEnd(text.trimEnd()) && (isEnd(before.trimEnd()) || /^\s+\p{Lu}/u.test(text));

/** @param {Run[]} runs is changed @param {Hunk} hunk @param {Step | null} step mine, or somebody else has done it @param {number} [moment] */
export function edit(runs, { at, end, text }, step, moment = 0) {
  const from = cut(runs, at);
  let to = cut(runs, end);
  const isWhole = Boolean(step) && areSentences(wordsOf(runs.slice(0, from)), wordsOf(runs.slice(from, to)));
  for (let i = to - 1; i >= from; i--) {
    const run = runs[i];
    if (!isSeen(run)) continue;
    if (step && (run.by !== step || run.came < moment)) {
      run.gone.set(step, moment);
      run.isWhole = isWhole;
    } else {
      runs.splice(i, 1); // somebody else takes it away for good, or it is a letter I have just written
      to -= 1;
    }
  }
  if (!text) return;
  runs.splice(to, 0, { text, by: step, came: moment, gone: new Map() });
  if (!step) return;
  // letter by letter it becomes a sentence, and some of it may have been sent before the rest
  let first = to;
  while (first > 0 && runs[first - 1].by === step && isSeen(runs[first - 1])) first -= 1;
  const own = runs.slice(first, to + 1);
  const areWhole = areSentences(wordsOf(runs.slice(0, first)), wordsOf(own));
  for (const run of own) run.isWhole = areWhole;
  const [last] = own.slice(-2);
  if (own.length > 1 && last.came === moment) runs.splice(to - 1, 2, { ...last, text: last.text + text });
}

/**
 * A step has been turned, and what it brings back stands where it stood. If somebody has written there since, that may be in the
 * middle of their sentence. Whole sentences are then put after it. @param {Run[]} runs is changed @param {Step} step
 */
export function makeRoom(runs, step) {
  const isReturned = (run) => isSeen(run) && run.isWhole && hasPart([run], step);
  for (let i = 0; i < runs.length; i++) {
    if (!isReturned(runs[i])) continue;
    let to = i + 1;
    while (to < runs.length && (isReturned(runs[to]) || !isSeen(runs[to]) || !runs[to].text)) to += 1;
    const before = wordsOf(runs.slice(0, i));
    const end = before.trimEnd();
    const isAfterSpace = end !== before && /^\s/.test(wordsOf(runs.slice(i, to)));
    if (!isEnd(end) || isAfterSpace) {
      const group = runs.splice(i, to - i);
      const left = /[.!?…]["”’»)]?(?=\s|$)/.exec(wordsOf(runs).slice(before.length));
      const at = isEnd(end) ? end.length : left ? before.length + left.index + left[0].length : Infinity;
      to = at === Infinity ? runs.length : cut(runs, at);
      runs.splice(to, 0, ...group);
      to += group.length;
    }
    i = to - 1;
  }
}

// ---------- what somebody else has done ----------

/** For each letter that is seen, the steps of mine it hangs on. @param {Run[]} runs @returns {(Step[] | null)[]} */
const owners = (runs) =>
  runs.filter((run) => isSeen(run)).flatMap(({ text, by, gone }) => {
    const steps = [...(by ? [by] : []), ...gone.keys()];
    return Array(text.length).fill(steps.length ? steps : null);
  });

/**
 * The same change can often be read in several ways: " We can go." put in before " We should wait." is also "can go. We " put
 * in after " We ". Each of them gives the same text. @param {Hunk} hunk @param {string} from @param {number} low @param {number} high @returns {Hunk[]} the one given first
 */
function readings({ at, end, text }, from, low, high) {
  const all = [{ at, end, text }];
  if (text && at !== end) return all;
  const step = (one, way) => {
    const next = way < 0 ? one.at - 1 : one.end;
    if (way < 0 ? one.at <= low : one.end >= high) return null;
    const [first, last] = text ? [one.text[0], one.text.at(-1)] : [from[one.at], from[one.end - 1]];
    if (from[next] !== (way < 0 ? last : first)) return null;
    const words = text && (way < 0 ? from[next] + one.text.slice(0, -1) : one.text.slice(1) + from[next]);
    return { at: one.at + way, end: one.end + way, text: words };
  };
  for (const way of [-1, 1]) for (let one = step(all[0], way); one; one = step(one, way)) if (!isHalf(from, one.at) && !isHalf(from, one.end)) all.push(one);
  return all;
}

/**
 * What I did to a text. What one person does in one go is one piece, and it ends where the caret was left. Several sentences that
 * give way to others do so whole, or what is alike in the two would seem to be left from before.
 * @param {string} from @param {string} to @param {number} [caret] @returns {Hunk}
 */
export function asDone(from, to, caret) {
  const one = narrowed({ at: 0, end: from.length, text: to }, from);
  const isMany = [one.text, from.slice(one.at, one.end)].some((text) => text.match(SENTENCE)?.length > 1);
  if (one.text && one.at !== one.end && isMany) {
    const parts = bySentence(from, to);
    const [{ at }, { end }] = [parts[0], parts.at(-1)];
    return { at, end, text: to.slice(at, to.length - (from.length - end)) };
  }
  const all = readings(one, from, 0, from.length);
  return all.find(({ at, text }) => at + text.length === caret) ?? one;
}

/**
 * What isn't seen, by the step it went in and by where it stood. Pieces that went in other steps may lie between.
 * @param {Run[]} runs @returns {{ step: Step, at: number[], says: string }[]} `at`: which of the runs
 */
function unseen(runs, from = 0, to = runs.length) {
  const hider = ({ by, gone }) => (isBack(by) ? by : [...gone.keys()].find((step) => !isBack(step)));
  const all = [];
  let here = new Map();
  for (let i = from; i < to; i++) {
    if (isSeen(runs[i])) {
      here = new Map();
      continue;
    }
    const step = hider(runs[i]);
    if (!here.has(step)) all.push(here.set(step, { step, at: [], says: '' }).get(step));
    here.get(step).at.push(i);
    here.get(step).says += runs[i].text;
  }
  return all;
}

/** @param {string} says @param {string} text */
const isNearly = (says, text) => says.trim() !== '' && changes(says, text).map((hunk) => narrowed(hunk, says)).reduce((left, { at, end }) => left - (end - at), says.length) > says.length * 0.8;
const isSplit = (text, at) => /[\p{L}\p{N}]$/u.test(text.slice(0, at)) && /^[\p{L}\p{N}]/u.test(text.slice(at));

/**
 * Somebody else's words come in where some of these aren't seen: what I have taken away, or taken back. If theirs say the same,
 * that is what has come back. It stands there once, and there is nothing left for me to bring back.
 * If it is nearly the same, they have changed what I took away, and it is no longer mine to bring back.
 * @param {Run[]} runs is changed @param {number} from @param {number} to none of the ones between are seen @param {string} text
 * @param {Set<Step>} changed the steps they have changed the words of @returns {boolean} whether any of it was here
 */
function weave(runs, from, to, text, changed) {
  for (const { at: which, says } of unseen(runs, from, to)) {
    const at = text.indexOf(says);
    if (at < 0 || !says.trim() || isSplit(text, at) || isSplit(text, at + says.length)) continue;
    for (const i of which) Object.assign(runs[i], { by: null, came: 0, gone: new Map() });
    weave(runs, which.at(-1) + 1, to, text.slice(at + says.length), changed);
    weave(runs, from, which[0], text.slice(0, at), changed);
    return true;
  }
  runs.splice(to, 0, ...plain(text));
  for (const { step, at, says } of unseen(runs, from, to)) {
    if (!isNearly(says, text)) continue;
    changed.add(step);
    for (const i of at) Object.assign(runs[i], { text: '', by: step, came: 0, gone: new Map() }); // no letters, but it had a part in what stands here
  }
  return false;
}

/** @param {Run[]} runs is changed @param {Hunk} hunk somebody else's @param {Set<Step>} changed @returns {boolean} whether it brings back what was here */
function putIn(runs, { at, end, text }, changed) {
  edit(runs, { at, end, text: '' }, null);
  const to = cut(runs, at);
  let from = to;
  while (from > 0 && !isSeen(runs[from - 1])) from -= 1;
  return weave(runs, from, to, text, changed);
}

/**
 * What is saved, and whose each letter in it is, and what I have done since. What isn't seen now stands in one of the two only,
 * or it would come back twice.
 * @param {Run[]} runs @param {number} moment when it was sent @returns {{ saved: Run[], mine: Run[] }}
 */
export function parts(runs, moment) {
  const isLeft = (run) => !isSeen(run) && !isSeen(run, moment) && run.came <= moment && !isBack(run.by);
  const saved = runs.filter((run) => isSeen(run, moment) || isLeft(run)).map((run) => {
    if (isLeft(run) || isSeen(run)) return copy(run);
    return { ...run, by: isBack(run.by) ? null : run.by, gone: new Map() }; // I have taken it away since
  });
  return { saved, mine: runs.filter((run) => !isLeft(run)) };
}

/**
 * Somebody else's change comes in among my letters. It is read in the way that leaves mine together, if there is one: whoever
 * writes beside my sentence hasn't written in it.
 * @param {Run[]} runs is changed @param {(Hunk & { wide?: Hunk })[]} hunks in the text as it is now @param {string} from that text
 * @returns {Set<Step>} the steps of mine that somebody has changed the words of
 */
export function comeIn(runs, hunks, from) {
  /** @type {Set<Step>} */
  const changed = new Set();
  const mine = owners(runs);
  const isInside = (at) => mine[at - 1] && mine[at - 1][0] === mine[at]?.[0];
  // people go on where a sentence ends, and begin with the space; and what is taken away begins there too
  const isLikely = (at, text) => (isEnd(from.slice(0, at)) ? 2 : 0) + (/^\s/.test(text) ? 1 : 0);
  const cost = ({ at, end, text }) => {
    const isPut = at === end;
    const much = isPut ? Number(Boolean(isInside(at))) : mine.slice(at, end).filter(Boolean).length;
    return much * 4 + 3 - isLikely(at, isPut ? text : from.slice(at, end));
  };
  /** How far their sentence goes on, in words that stood there. They have begun one and not ended it, or they write on both sides. @param {Hunk} hunk @param {Hunk} [next] */
  const goesOnTo = ({ end, text }, next) => {
    if (!text) return end;
    const stop = end + /^[^.!?…。！？]*[.!?…。！？]?/.exec(from.slice(end))[0].length;
    const isOpen = !isEnd(text.trimEnd()) && /^\s+\p{Lu}/u.test(text.match(SENTENCE).at(-1));
    if (isOpen) return Math.min(stop, next?.at ?? stop);
    return next?.text && !/[.!?…。！？]/.test(from.slice(end, next.at)) ? next.at : end;
  };
  const least = (all) => all.reduce((one, other) => (cost(other) < cost(one) ? other : one));
  for (let i = hunks.length - 1; i >= 0; i--) {
    const { wide = hunks[i] } = hunks[i];
    const [low, high] = [hunks[i - 1]?.end ?? 0, hunks[i + 1]?.at ?? from.length];
    const isWhole = !wide.text || wide.at === wide.end; // whole words put in or taken out, and none of them changed
    const all = isWhole ? readings(narrowed(hunks[i], from), from, low, high) : [narrowed(hunks[i], from)];
    const best = all.find((one) => putIn(runs.map(copy), one, new Set())) ?? least(all);
    // it may just as well stand right after what they put in before it, and then the two are one
    const [last, beside] = [hunks[i - 1], all.find(({ at, end }) => at === low && end === low)];
    if (beside && last && last.at === last.end) {
      const one = { at: low, end: low, text: last.text + beside.text };
      if (cost(least(readings(one, from, hunks[i - 2]?.end ?? 0, high))) < cost(best)) {
        hunks = [...hunks.slice(0, i - 1), one, ...hunks.slice(i + 1)];
        continue;
      }
    }
    const theirs = [...mine.slice(...(isWhole ? [best.at, best.end] : [wide.at, wide.end])), ...mine.slice(best.end, goesOnTo(best, hunks[i + 1]))];
    for (const steps of theirs) for (const step of steps ?? []) changed.add(step);
    putIn(runs, best, changed);
  }
  letGo(runs, from);
  return changed;
}

/**
 * We have clashed, and here stands their version. A sentence they have changed or ended is theirs, whole. They may have written the
 * same words in it as I had saved, and that can't be seen from here. Mine stand in the paragraph I was given, so there I can still
 * take them back.
 * @param {Run[]} runs is changed. They say `theirs` @param {string} from what we both went on from @param {string} theirs
 * @param {(step: Step) => boolean} isOnlyPut the words of a step that took something away have to go when that comes back, or they would stand twice
 */
export function leaveWhole(runs, from, theirs, isOnlyPut) {
  let moved = 0;
  for (const { at, end, text } of bySentence(from, theirs)) {
    const first = cut(runs, at + moved);
    for (let i = cut(runs, at + moved + text.length) - 1; i >= first; i--) {
      const run = runs[i];
      if (!run.by || !run.text || !isSeen(run) || !isOnlyPut(run.by)) continue;
      runs.splice(i, 1, { text: '', by: run.by, came: 0, gone: new Map() }, { ...run, by: null, came: 0 }); // no letters, but it had a part in what stands here
    }
    moved += text.length - (end - at);
  }
}

/** Whether it had a part in what stands here, and has no letters left in that. @param {Run[]} runs @param {Step} step */
export const isLeftWhole = (runs, step) => runs.some((run) => run.by === step && !run.text && isSeen(run));

/**
 * A sentence I had taken away stands there again. Then there is nothing left for me to bring back, however it came: read word by
 * word it can look like many small changes. @param {Run[]} runs is changed @param {string} from what it said before it came
 */
export function letGo(runs, from) {
  const count = (text, says) => text.split(says.trim()).length;
  const now = wordsOf(runs);
  const isBackAgain = (says) => /[\p{L}\p{N}]/u.test(says) && count(now, says) > count(from, says);
  for (const { at, says } of unseen(runs)) {
    const own = at.map((i) => runs[i]);
    if (!says || !own.every(({ isWhole }) => isWhole)) continue;
    let letter = 0;
    const isLeft = says.match(SENTENCE).flatMap((one) => Array(one.length).fill(!isBackAgain(one)));
    for (const run of own) run.text = run.text.split('').filter(() => isLeft[letter++]).join('');
  }
}
