import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyOf } from '../src/store/contract.js';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { pastOf } from '../src/then/past.js';
import { dice } from './help/dice.js';

/** What the desk held then, without a screen: true at every point, or not there at all. */

const copyOf = ({ docs, changes }) => new Map([...docs.values(), ...changes.values()].map((doc) => [keyOf(doc), structuredClone(doc)]));

/** The next thing somebody does, by chance: what is counted, written, made or taken away, or what is taken back. */
function next(place, roll, n) {
  const one = (list) => list[roll(list.length)];
  const change = () => {
    const type = one(['market', 'task', 'page', 'file', 'passage']);
    const id = roll(3) ? one([...place.docs.values()].filter((doc) => doc.type === type))?.id : undefined;
    return type === 'market' && roll(2) ? { type, id: 'GB', add: { stock: roll(50) } } : { type, id: id ?? `${type}-${n}`, set: { title: `${n}`, gone: !roll(3) } };
  };
  const standing = [...place.changes.values()].filter(({ undone, undoes }) => !undone && (roll(2) || undoes)); // to take back what is taken back is to do it again
  return roll(3) ? { edits: Array.from({ length: 1 + roll(3) }, change) } : { undoes: one(standing)?.id };
}

/** Two hundred things done, and how it all stood after each. */
function season(seed) {
  const roll = dice(seed);
  const place = new Place({ docs: kelvin() });
  const copies = [copyOf(place)];
  place.listen(() => copies.push(copyOf(place)));
  for (let n = 1; copies.length <= 200; n++) {
    const { edits = [], undoes = null } = next(place, roll, n);
    try {
      place.save({ id: undoes ? `undo-${undoes}` : `${n}`, label: '', by: ['nora', 'mateo'][roll(2)], edits, undoes, knows: [] });
    } catch {} // somebody else came first
  }
  return { roll, copies };
}

for (const seed of [1, 2, 3])
  test(`every point is what the desk held then, whichever way it is asked for (season ${seed})`, () => {
    const { roll, copies } = season(seed);
    const { changes, at } = pastOf(kelvin(), copies.at(-1));
    assert.ok(changes.filter(({ undoes }) => undoes?.startsWith('undo-')).length > 5, 'much is taken back, and done again');
    for (const n of [...copies.keys(), ...copies.map(() => roll(copies.length))]) {
      assert.deepEqual(at(n), copies[n], `point ${n}`);
      assert.ok([...at(n).values()].every((doc) => at(n).get(keyOf(doc)) === doc), 'and the very same objects again');
    }
  });

const moment = (count) => new Date(1e12 + count * 1000).toISOString();
/** The same as a Barkpark tells it: no change has a number, and a version is only a name. */
const asThere = (copy) => new Map([...copy].map(([key, { count, ...doc }]) => [key, { ...doc, rev: `v${doc.rev ?? count}`, ...(count && { at: moment(count) }) }]));
const withoutVersions = (docs) => new Map([...docs].map(([key, { rev, ...doc }]) => [key, doc]));

for (const seed of [1, 2, 3])
  test(`from the middle on it is the same, with what was done before it as it stood then (season ${seed})`, () => {
    const copies = season(seed).copies.map(asThere);
    const [middle, now] = [copies[100], copies.at(-1)];
    const since = moment(Math.min(...[...now.values()].filter(({ type, id }) => type === 'change' && !middle.has(`change ${id}`)).map(({ order }) => -order)));
    const start = [...middle.values()].filter(({ type }) => type !== 'change');
    const { before, changes, at } = pastOf(start, now, { since });
    assert.deepEqual([before.length, changes.length], [100, 100]);
    const wasTakenBackLater = before.filter(({ id }) => !middle.get(`change ${id}`).undone && now.get(`change ${id}`).undone);
    assert.ok(wasTakenBackLater.length, 'something from before is taken back after');
    for (const n of changes.keys()) assert.deepEqual(withoutVersions(at(n)), withoutVersions(copies[100 + n]), `point ${n}`);
    const untouched = start.find((doc) => now.get(keyOf(doc)).rev === doc.rev);
    assert.equal(pastOf(start, new Map(now).set(keyOf(untouched), { ...untouched, rev: 'other' }), { since }), null, 'somebody has been there, though it holds the same');
  });

/** A stock that is changed, or words on a page, so many seconds in. */
function done(list) {
  const place = new Place({ docs: kelvin() });
  for (const [i, [by, seconds, page]] of list.entries()) {
    place.save({ id: `${i}`, label: '', by, undoes: null, knows: [], edits: [page ? { type: 'passage', id: page, set: { page } } : { type: 'market', id: 'GB', set: { stock: i } }] });
    place.changes.get(`${i}`).at = new Date(1e12 + seconds * 1000).toISOString();
  }
  return copyOf(place);
}

test('what is written past the list leaves no past at all', () => {
  const said = done([['nora', 0], ['nora', 1]]);
  const [italy, first] = [said.get('market IT'), said.get('change 0')];
  for (const outside of [{ ...italy, stock: 1 }, { ...italy, rev: '3' }, { ...first, undone: true }, { ...first, back: [] }, { type: 'task', id: 'other' }]) assert.equal(pastOf(kelvin(), new Map(said).set(keyOf(outside), outside)), null);
  assert.ok(said.delete('change 0') && !pastOf(kelvin(), said), 'nor when one is missing, though the last point is right');
});

test('two that are missing can take each other back, and it is noticed all the same', () => {
  const place = new Place({ docs: kelvin() });
  const { stock } = place.docs.get('market GB');
  for (const [i, now] of [stock + 1, stock, stock + 2].entries()) place.save({ id: `${i}`, label: '', by: 'nora', undoes: null, knows: [], edits: [{ type: 'market', id: 'GB', set: { stock: now } }] });
  const said = copyOf(place);
  assert.ok(pastOf(kelvin(), said));
  for (const id of [0, 1]) said.delete(`change ${id}`);
  assert.equal(pastOf(kelvin(), said), null);
});

test('a minute of writing on one page is one stop, and everything else is one each', () => {
  const said = done([['nora', 0, 'launch'], ['nora', 59, 'launch'], ['nora', 61, 'launch'], ['mateo', 62, 'launch'], ['mateo', 63, 'other'], ['mateo', 64], ['mateo', 65]]);
  assert.deepEqual(pastOf(kelvin(), said).stops, [0, 2, 3, 4, 5, 6, 7]);
});
