/**
 * Two people have changed the same words, each without having seen the other. What the words were before says what each of
 * them did, and then both can be done.
 *
 * It is counted in sentences, and then in words. Two changes that don't touch are put together. Two in the same word, or side
 * by side, touch, and then nobody can know what was meant: the two versions are both kept, and a person chooses.
 *
 * @typedef {{ at: number, end: number, text: string }} Hunk the letters from `at` to `end` give way to `text`
 */

/** A sentence, with the space before it. */
export const SENTENCE = /[^.!?…。！？]*[.!?…。！？]+["”’»)」]*|[^.!?…。！？]+$/g;
/** A word, or one mark or space. */
const TOKEN = /[\p{L}\p{M}\p{N}_]+|[^\p{L}\p{M}\p{N}_]/gu;
/** Whether a sentence ends here. @param {string} text */
export const isEnd = (text) => !text || /[.!?…:。！？]["”’»)」]?$/.test(text);
/** Beyond this many comparisons, all between the first and the last difference counts as one change. It is never wrong, only coarser. */
const MOST = 4_000_000;
/** And with more sentences than this to pair, it goes by words alone. */
const MANY = 900;

/**
 * Sentences that are the same in both are the same. In what is left between them each is compared with the one it is most like,
 * word by word: people use the same few words over again, and then one sentence can look like another.
 * @param {string} from @param {string} to @returns {Hunk[]} in order, and apart
 */
export const changes = (from, to) =>
  bySentence(from, to).flatMap(({ at, end, text }) => inPairs(from.slice(at, end), text).map((hunk) => ({ at: at + hunk.at, end: at + hunk.end, text: hunk.text })));

/** In whole sentences. @param {string} from @param {string} to */
export const bySentence = (from, to) => compared(from, to, SENTENCE);

/** How much of the shorter one stands in the other. With less than half it is another sentence, and of two that are as like the longer counts. @param {string} one @param {string} other */
function likeness(one, other) {
  const kept = compared(one, other, TOKEN).reduce((left, hunk) => left - (hunk.end - hunk.at), one.length);
  const part = kept / Math.min(one.length, other.length);
  return part < 0.5 ? 0 : part + kept / 1e5;
}

/** How many of these against how many of those. One can have become two, and two one; and one can have been put in, or taken out. */
const WAYS = [[1, 1], [1, 2], [2, 1], [0, 1], [1, 0]];

/** @param {string} from @param {string} to @returns {Hunk[]} */
function inPairs(from, to) {
  const [a, b] = [from, to].map((text) => text.match(SENTENCE) ?? []);
  const byWords = compared(from, to, TOKEN);
  const isOne = byWords.length === 1 && (!byWords[0].text || byWords[0].at === byWords[0].end); // only put in, or only taken out
  if (isOne || a.length * b.length < 2 || a.length * b.length > MANY) return byWords;
  const part = (all, i, n) => all.slice(i, i + n).join('');
  /** The most likeness there can be from here on, and the first step of the way to it. @type {{ like: number, takes: number[] }[][]} */
  const best = Array.from({ length: a.length + 1 }, () => Array.from({ length: b.length + 1 }, () => ({ like: 0, takes: [0, 0] })));
  for (let i = a.length; i >= 0; i--)
    for (let j = b.length; j >= 0; j--)
      for (const [n, m] of WAYS) {
        if (i + n > a.length || j + m > b.length) continue;
        const like = n && m ? likeness(part(a, i, n), part(b, j, m)) : 0;
        if (n && m && !like) continue;
        const all = like + best[i + n][j + m].like;
        if (all > best[i][j].like || !best[i][j].takes.some(Boolean)) best[i][j] = { like: all, takes: [n, m] };
      }
  /** @type {Hunk[]} */
  const hunks = [];
  let at = 0;
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    const [n, m] = best[i][j].takes;
    const was = part(a, i, n);
    for (const hunk of compared(was, part(b, j, m), TOKEN)) {
      const last = hunks.at(-1);
      if (last?.end === at + hunk.at) Object.assign(last, { end: at + hunk.end, text: last.text + hunk.text });
      else hunks.push({ at: at + hunk.at, end: at + hunk.end, text: hunk.text });
    }
    [i, j, at] = [i + n, j + m, at + was.length];
  }
  return hunks;
}

/** @param {string} from @param {string} to @param {RegExp} token @returns {Hunk[]} */
function compared(from, to, token) {
  if (from === to) return [];
  const [a, b] = [from, to].map((text) => text.match(token) ?? []);
  let first = 0;
  while (first < a.length && first < b.length && a[first] === b[first]) first += 1;
  let last = 0;
  while (last < a.length - first && last < b.length - first && a.at(-1 - last) === b.at(-1 - last)) last += 1;
  const [mid, now] = [a.slice(first, a.length - last), b.slice(first, b.length - last)];
  const at = a.slice(0, first).join('').length;
  if (!mid.length || !now.length || mid.length * now.length > MOST) return [{ at, end: at + mid.join('').length, text: now.join('') }];
  return between(mid, now, at);
}

/** What is between the first and the last difference, kept as far as it can be. @param {string[]} a @param {string[]} b @param {number} at @returns {Hunk[]} */
function between(a, b, at) {
  const wide = b.length + 1;
  const weight = (token) => (/^[\p{L}\p{N}]/u.test(token) ? 1 + token.length : 1); // a word says more about what is the same than the space beside it
  const common = new Uint32Array((a.length + 1) * wide); // how much can be kept from here on
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const kept = a[i] === b[j] ? common[(i + 1) * wide + j + 1] + weight(a[i]) : 0;
      common[i * wide + j] = Math.max(kept, common[(i + 1) * wide + j], common[i * wide + j + 1]);
    }
  }
  const isKept = (i, j) => a[i] === b[j] && common[i * wide + j] === common[(i + 1) * wide + j + 1] + weight(a[i]);
  /** @type {Hunk[]} */
  const hunks = [];
  let open = null;
  let place = at;
  for (let i = 0, j = 0; i < a.length || j < b.length; ) {
    if (i < a.length && j < b.length && isKept(i, j)) {
      open = null;
      place += a[i].length;
      i += 1;
      j += 1;
      continue;
    }
    if (!open) hunks.push((open = { at: place, end: place, text: '' }));
    if (j >= b.length || (i < a.length && common[(i + 1) * wide + j] >= common[i * wide + j + 1])) {
      place += a[i].length;
      open.end = place;
      i += 1;
    } else {
      open.text += b[j];
      j += 1;
    }
  }
  return hunks;
}

/** The same change with the letters it doesn't change taken off its ends. @param {Hunk} hunk @param {string} from @returns {Hunk} */
export function narrowed({ at, end, text }, from) {
  const old = from.slice(at, end);
  let head = 0;
  while (head < old.length && head < text.length && old[head] === text[head]) head += 1;
  if (isHalf(old, head) || isHalf(text, head)) head -= 1;
  let tail = 0;
  while (tail < old.length - head && tail < text.length - head && old.at(-1 - tail) === text.at(-1 - tail)) tail += 1;
  if (isHalf(old, old.length - tail) || isHalf(text, text.length - tail)) tail -= 1;
  return { at: at + head, end: end - tail, text: text.slice(head, text.length - tail) };
}

/** Whether a cut here would split one sign, an emoji for instance, in two. @param {string} text @param {number} at */
export const isHalf = (text, at) => at > 0 && at < text.length && /[\ud800-\udbff]/.test(text[at - 1]) && /[\udc00-\udfff]/.test(text[at]);

/** @param {string} text @param {Hunk[]} hunks in order, and apart */
export const apply = (text, hunks) => hunks.reduceRight((now, { at, end, text: put }) => now.slice(0, at) + put + now.slice(end), text);

/** Where a place in the text is after a change. What comes in right at the caret comes after it, unless its owner wrote it. @param {number} offset @param {Hunk[]} hunks @param {boolean} [isTheirs] */
export function carry(offset, hunks, isTheirs = false) {
  let moved = 0;
  for (const { at, end, text } of hunks) {
    if (isTheirs ? offset < at : offset <= at) break;
    if (offset < end) return at + moved + Math.min(offset - at, text.length);
    moved += text.length - (end - at);
  }
  return offset + moved;
}

const same = (a, b) => a.at === b.at && a.end === b.end && a.text === b.text;
const touch = (a, b) => a.at <= b.end && b.at <= a.end;

/**
 * Sentences you have both put in the same place, among other things, are what you both go on from. They stand there once. "Yes."
 * can well be written in two places of a line. A longer one can't, so wherever the two put it, it is the same.
 * @param {string} base @param {string} theirs @param {string} mine @returns {{ base: string, both: Hunk[] }} what you both began from, with these in it, and where they stand in mine
 */
function withBoth(base, theirs, mine) {
  const [all, own] = [theirs, mine].map((text) => bySentence(base, text));
  /** @type {Hunk[]} */
  const [put, both] = [[], []];
  let moved = 0;
  for (const one of own) {
    const left = one.text.match(SENTENCE) ?? [];
    for (const hunk of all.filter((other) => !same(one, other))) {
      const isOne = (text) => (touch(one, hunk) ? /[\p{L}\p{N}]/u : /[\p{L}\p{N}].*\s.*[\p{L}\p{N}].*\s.*[\p{L}\p{N}]/u).test(text);
      const says = (hunk.text.match(SENTENCE) ?? []).filter((text) => isOne(text) && left.includes(text) && left.splice(left.indexOf(text), 1));
      const at = hunk.text.startsWith(says[0]) ? hunk.at : hunk.end;
      if (!says.length || !isEnd(base.slice(0, at).trimEnd())) continue; // behind half a sentence it would be read as the rest of it
      put.push({ at, end: at, text: says.join('') });
      both.push(...says.map((text) => ({ at: one.at + moved + one.text.indexOf(text), end: one.at + moved, text })));
    }
    moved += one.text.length - (one.end - one.at);
  }
  return { base: apply(base, put.sort((first, second) => first.at - second.at)), both };
}

/**
 * What somebody else did, as changes to the text you have in front of you. What you both did in the same way is done once.
 * @param {string} base what both began from @param {string} theirs @param {string} mine
 * @returns {{ clash: boolean, hunks: (Hunk & { wide: Hunk })[], both: Hunk[] }} `wide`: with the whole of the words it changes. `both`:
 *   what you both did, where it stands in your text
 */
export function bring(base, theirs, mine) {
  const ground = withBoth(base, theirs, mine);
  const own = changes(ground.base, mine);
  const all = theirs === mine ? own : changes(ground.base, theirs);
  const new_ = all.filter((hunk) => !own.some((one) => same(one, hunk)));
  if (new_.some((hunk) => own.some((one) => touch(one, hunk)))) return { clash: true, hunks: [], both: [] };
  const inMine = ({ at, end, text }, before) => {
    const moved = own.filter((one) => one.end < before).reduce((sum, one) => sum + one.text.length - (one.end - one.at), 0);
    return { at: at + moved, end: end + moved, text };
  };
  const hunks = new_.map((hunk) => ({ ...inMine(narrowed(hunk, ground.base), hunk.at), wide: inMine(hunk, hunk.at) }));
  return { clash: false, hunks, both: [...ground.both, ...own.filter((one) => all.some((hunk) => same(one, hunk))).map((one) => inMine(one, one.at))] };
}
