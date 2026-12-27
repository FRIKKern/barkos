import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { dice } from './help/dice.js';
import { again, comeIn, lend } from './help/lent.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

/**
 * Two whole desks, and a hand at each that writes by chance: letters, new lines, words taken away, joined lines, things
 * pasted and things taken back, sometimes in the middle of the other's words. Every letter somebody writes is written once
 * and by nobody else, so each can be followed. Afterwards it stands on both screens, in Barkpark, and for whoever comes later.
 */

const ALPHABET = { nora: 0x4e00, mateo: 0xac00 };
const isOwn = (b, letter) => (letter >= '\uac00' ? 'mateo' : 'nora') === b.name;
const copies = (text, letter) => text.split(letter).length - 1;
const followed = (texts) => new Set([...texts.join('')].filter((letter) => letter >= '\u4e00'));
const blocks = (b) => b.one('.col').children.filter((one) => one.dataset.para || one.classList.contains('live'));
/** An emptied headline is there only for the one who is still in it. */
const isLeft = (b, one) => /^(lead|headline)$/.test(one.dataset.para) && !b.pen.text(one);
const page = (b) => b.all('.col [data-para]').filter((one) => !isLeft(b, one)).map((one) => b.pen.text(one));
const paper = (b) => b.desk.lasting.get('writing launch').paper;

/** What stands there can also be read. */
function isSeen(b, when) {
  b.run(1500);
  const dim = b.all('.col [data-para]').filter((one) => b.light(one) < 1);
  assert.deepEqual(dim.map((one) => b.pen.text(one)), [], `${when}: ${b.name} can’t see these`);
}

/** Words that are known and not drawn would be written over by the next key. In the middle of a letter nothing new is drawn. */
function isInStep(b, when) {
  if (b.pen.half) return;
  const drawn = b.all('.col [data-para]').map((one) => [one.dataset.para, b.pen.text(one)]);
  assert.deepEqual(drawn, paper(b).shown().map(({ id, text }) => [id, text]), `${when}: ${b.name}’s screen says something else than what is known`);
}

/** The page is closed, and opened again before it has quite gone, or a little later. */
function reopen(b, ms) {
  b.tap('.win.document [data-window-act="close"]');
  b.run(ms);
  b.tap(b.button(/Agility/, '.di'));
  b.pen = new Pen(b);
}

/** One of them does something with the keys. */
function key(b, roll, letters, isApart) {
  const { pen } = b;
  if (pen.half) return void pen.begins(letters(1)).ends(); // a letter that was begun is finished before anything else
  pen.box.focus(); // an empty line that goes when you come back to the page has gone before you choose where to write
  const all = blocks(b);
  const live = all.findIndex((one) => one.classList.contains('live'));
  const hers = all.slice(0, live);
  const his = all.slice(live + 1);
  const mine = isApart ? (b.name === 'nora' ? hers : his) : [...hers, ...his];
  const [asks] = b.all('.choice .bt');
  if (asks && !roll(6)) return b.tap(b.all('.choice .bt')[roll(3) % b.all('.choice .bt').length]);
  if (!roll(25)) {
    // from one place into another, and something else in its place
    const [from, to] = [roll(mine.length), roll(mine.length)].map((at) => [mine[at], roll(pen.text(mine[at]).length + 1)]);
    pen.choose(from, to);
    return void (roll(2) ? pen.type(letters(2)) : pen.selection.anchorNode === pen.selection.focusNode && pen.selection.anchorOffset === pen.selection.focusOffset ? pen : pen.erase());
  }
  if (!roll(12)) return over(pen, roll, letters, mine[roll(mine.length)]);
  // people go on where they are for a while
  if (!b.spot?.isConnected || !mine.includes(b.spot) || !roll(5)) {
    b.spot = mine[roll(mine.length)];
    pen.into(b.spot, roll(3) ? undefined : roll(pen.text(b.spot).length + 1));
  }
  const what = roll(20);
  const { offset } = pen;
  if (what < 11) pen.type(letters(1 + roll(3)) + (roll(4) ? '' : ' '));
  else if (what < 13) roll(2) ? pen.compose(['´', letters(1)]) : pen.begins('´');
  else if (what < 15) for (let i = roll(4); i > 0 && pen.offset > 0; i--) pen.erase();
  else if (what < 16 && offset === 0 && mine.indexOf(b.spot) > 0) pen.erase();
  else if (what < 17) pen.enter();
  else if (what < 18) pen.paste(`${letters(2)}\n${letters(1)}`);
  else if (what < 19) pen.undo();
  else pen.redo();
  b.spot = pen.selection.focusNode && pen.block(pen.selection.focusNode);
}

/** Words are chosen within one line, from either end and sometimes all of it, and something is done over them. */
function over(pen, roll, letters, line) {
  const { length } = pen.text(line);
  const ends = [roll(4) ? roll(length + 1) : 0, roll(4) ? roll(length + 1) : length];
  pen.choose(...(roll(2) ? ends : ends.reverse()).map((at) => [line, at]));
  const isNone = ends[0] === ends[1];
  const ways = [
    () => pen.paste(letters(2)),
    () => pen.paste(`${letters(1)}\n${letters(2)}`),
    () => pen.enter(),
    () => pen.type(letters(2)),
    () => pen.compose(['´', letters(1)]),
    () => pen.begins('´'),
    () => isNone || pen.erase(),
    () => isNone || pen.cut(),
  ];
  ways[roll(ways.length)]();
}

/**
 * @param {number} seed @param {{ isApart: boolean, people: any[], pass(ms: number): Promise<void>, trouble?: (what: number, i: number) => Promise<void>, decide(): void, later(): Promise<any>, saved(): string[] }} world
 */
async function season(seed, { isApart, people, pass, trouble, decide, later, saved }) {
  const roll = dice(seed);
  const mustStand = new Set();
  /** Who has taken a letter away. It must stand again when nobody has: they can each bring back only what they took. @type {Map<string, Set<string>>} */
  const taken = new Map();
  const takers = (letter) => taken.get(letter) ?? taken.set(letter, new Set()).get(letter);
  const used = { nora: 0, mateo: 0 };
  people[1].getsOneIn([1, 4, 15, 40][seed % 4]); // his window may lie behind another
  const KEYS = 140;
  for (let i = 0; i < KEYS; i++) {
    const b = people[roll(2)];
    const before = followed(page(b));
    const was = page(b).join('');
    const wasHalf = Boolean(b.pen.half);
    key(b, roll, (n) => Array.from({ length: n }, () => String.fromCodePoint(ALPHABET[b.name] + (used[b.name] += 1))).join(''), isApart);
    const after = followed(page(b));
    // when a half letter is finished, what the other has done meanwhile is drawn in the same moment, and isn't this one's doing
    const isTheirDoing = (letter) => isOwn(b, letter) || !wasHalf;
    for (const letter of after) if (!before.has(letter) && isTheirDoing(letter) && (isOwn(b, letter) || takers(letter).delete(b.name))) {
      takers(letter).delete(b.name);
      if (!takers(letter).size) mustStand.add(letter);
    }
    // after a clash a letter may stand in two versions. If they each take one of them away, both are gone, and that is what they did
    const now = page(b).join('');
    for (const letter of before) if (copies(now, letter) < copies(was, letter) && isTheirDoing(letter)) (mustStand.delete(letter), takers(letter).add(b.name));
    for (const one of people) isInStep(one, `${seed}, key ${i}`);
    if (roll(2)) await pass(20 * (1 + roll(12)));
    for (const one of people) isInStep(one, `${seed}, after key ${i}`);
    if (!roll(30) && !b.pen.half) reopen(b, roll(400));
    if (i === 70) decide();
    await trouble?.(roll(40), i);
  }
  for (const { pen } of people) if (pen.half) pen.begins('é').ends();
  await pass(0);
  for (let i = 0; i < 400 && !(people.every((b) => paper(b).isSaved && b.store.state === 'live') && page(people[0]).join('\n') === page(people[1]).join('\n')); i++) await pass(60);
  const [hers, his] = people.map(page);
  assert.deepEqual(hers, his, `${seed}: the two screens differ`);
  for (const b of people) isSeen(b, seed);
  const late = await later();
  late.pen = new Pen(late);
  for (const [where, texts] of [['the screens', hers], ['what is saved', saved()], ['the desk of whoever comes later', page(late)]]) {
    const there = followed(texts);
    assert.deepEqual([...mustStand].filter((letter) => !there.has(letter)), [], `${seed}: letters are missing from ${where}`);
  }
  assert.deepEqual(page(late), hers, `${seed}: whoever comes later sees something else`);
  if (isApart) {
    for (const letter of mustStand) assert.equal(hers.join('').split(letter).length, 2, `${seed}: ${letter} is there more than once`);
    for (const b of people) assert.equal(b.has('.choice'), false, `${seed}: they never met, and yet somebody was asked`);
  }
  return mustStand.size;
}

const inOrder = (docs, named) => {
  const own = docs.find(({ type, id }) => type === 'page' && id === 'launch');
  const passages = docs.filter(({ type, gone }) => type === 'passage' && !gone).sort((a, b) => a.place - b.place || (a.id < b.id ? -1 : 1));
  return [...['title', 'lead', 'stand'].map((name) => own[name]), ...passages.map(({ text }) => text), ...named];
};

async function inMemory(seed, isApart) {
  const place = new Place({ docs: kelvin() });
  const sit = async (id, name) => {
    const b = await open('#write', { place, person: { id, name } });
    return Object.assign(b, { name: id, pen: new Pen(b) });
  };
  const people = [await sit('nora', 'Nora Lind'), await sit('mateo', 'Mateo Cruz')];
  const pass = async (ms) => {
    for (let t = 0; t <= ms; t += 40) {
      for (const b of people) b.run(40);
      await new Promise((go) => setTimeout(go, 0));
    }
  };
  const decide = () => people[1].tap(people[1].button(/^Tell customers/, '.decide button'));
  return season(seed, { isApart, people, pass, decide, later: () => sit('aiko', 'Aiko Mori'), saved: () => inOrder([...place.docs.values()], []) });
}

/** The net goes for one of them, a page is loaded again, a save is refused, and an answer is lost. */
async function onBarkpark(seed, isApart) {
  const barkpark = await lend();
  const people = [];
  const sit = async (id, how) => {
    const b = await comeIn(barkpark, id, { address: '#write', ...how });
    return Object.assign(b, { name: id, pen: new Pen(b) });
  };
  for (const id of ['nora', 'mateo']) people.push(await sit(id));
  const pass = async (ms) => {
    for (let t = 0; t <= ms; t += 40) {
      for (const b of people) b.run(40);
      await new Promise((go) => setTimeout(go, 4));
    }
  };
  const did = { cut: 0, loaded: 0, refused: 0, lost: 0 };
  const trouble = async (what, i) => {
    const at = i % 2;
    const b = people[at];
    const { net } = b;
    if (what === 0 && !net.cut) (net.pull(), (did.cut += 1));
    if (what === 1 || what === 2 || i > 130) people.forEach((one) => (one.net.cut = false));
    if (what === 3 || i === 50 + at) {
      net.cut = false; // without a net there is no page to load
      people[at] = Object.assign(await again(barkpark, b), { name: b.name });
      people[at].pen = new Pen(people[at]);
      did.loaded += 1;
    }
    if (what === 4) (barkpark.instead.push(() => new No(403, 'forbidden', 'not now')), (did.refused += 1));
    if (what === 5) ((net.lose = true), (did.lost += 1));
  };
  const decide = () => people[1].tap(people[1].button(/^Tell customers/, '.decide button'));
  const here = (type) => barkpark.store.list(type).map((doc) => ({ ...doc, type: type === 'osPage' ? 'page' : 'passage', id: doc._id }));
  const letters = await season(seed, { isApart, people, pass, trouble, decide, later: () => sit('nora', {}), saved: () => inOrder([...here('osPage'), ...here('osPassage')], []) });
  // a decision that was refused waits for an answer, and isn't words
  const isWords = ([name, text]) => /draft/.test(name) || (/waiting/.test(name) && /"Write in/.test(text));
  for (const b of people) assert.deepEqual(Object.entries(b.window.localStorage).filter(isWords), [], `${seed}: words are left lying in the browser`);
  assert.ok(did.loaded >= 2);
  return letters;
}

for (const [name, run, times] of [['in one browser', inMemory, 6], ['on Barkpark, with the net cut, pages loaded again, saves refused and answers lost', onBarkpark, 3]])
  for (const isApart of [true, false])
    test(`two desks ${name}, ${isApart ? 'each in their half of the page: every letter once' : 'both everywhere: every letter is there'}`, async () => {
      let letters = 0;
      for (let seed = 1; seed <= times; seed++) letters += await run(seed, isApart);
      assert.ok(letters > times * 40, `only ${letters} letters were followed`);
    });
