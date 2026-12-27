// A change that can't be read. Any member can write one, with other tools than the desk, and it lies there for everybody.

import { afterEach, beforeEach, describe, it, test } from 'node:test';
import assert from 'node:assert/strict';
import { BarkparkLine } from '../../src/store/barkpark/line.js';
import { makeWorld } from './barkpark-world.js';
import { look, move, stock, until } from './looking.js';

const edits = (did) => JSON.stringify(did);
const BROKEN = {
  'half a text': '{"edits":[{"type":"mark',
  'no text at all': undefined,
  'a number': 7,
  nothing: 'null',
  'no list of what it did': edits({ back: [] }),
  'no way back': edits({ edits: [] }),
  'something that is not an edit': edits({ edits: [null], back: [] }),
  'an edit of nothing': edits({ edits: [{ type: '', id: 'GB' }], back: [] }),
  'an edit without a place': edits({ edits: [], back: [{ type: 'market', set: { note: '' } }] }),
  'an undo that puts nothing back': edits({ edits: [], back: [{ type: 'market', id: 'GB', set: null }] }),
  'an undo that counts nothing': edits({ edits: [], back: [{ type: 'market', id: 'GB', add: null }] }),
  'a count that is a word': edits({ edits: [], back: [{ type: 'market', id: 'GB', add: { stock: 'many' } }] }),
  'values that are a word': edits({ edits: [{ type: 'market', id: 'GB', set: 'note' }], back: [] }),
};
const broken = (text, i) => ({ create: { _type: 'osChange', _id: `broken-${i}`, title: 'Move 1 unit', by: 'somebody', undoes: '', ...(text !== undefined && { edits: text }) } });

describe("a change that can't be read", () => {
  let world;
  beforeEach(async () => { world = await makeWorld(); });
  afterEach(() => world.end());
  const write = (mutations) => world.barkpark.announce(world.barkpark.store.apply(mutations).events);

  for (const [what, text] of Object.entries(BROKEN)) {
    it(`does not keep the desk from opening, and is left out: ${what}`, async () => {
      const mateo = await world.open('mateo');
      await mateo.commit(move('DE', 'GB', 1700)).done;
      await write([broken(text, 1)]);
      const nora = await world.open('nora');
      const [screen, done] = [look(nora), look(nora, { type: 'change' })];
      await until(() => stock(screen, 'GB') === 7900, 'the content');
      assert.equal(nora.state, 'live');
      assert.deepEqual(done.value.map(({ label }) => label), ['Move 1700 units'], 'the others are there');
    });
  }

  it('does not disturb a desk that is open already', async () => {
    const [nora, mateo] = [await world.open('nora'), await world.open('mateo')];
    const [hers, his] = [look(nora), look(mateo)];
    await until(() => hers.value && his.value, 'the content');
    const from = hers.seen.length;
    const asked = world.barkpark.asked.length;
    await write(Object.values(BROKEN).map(broken));
    await nora.commit(move('DE', 'GB', 1700)).done;
    await until(() => stock(his, 'GB') === 7900, 'the move that came after');
    assert.ok(hers.seen.slice(from).every(({ state }) => state === 'live' || state === 'saving'), 'the net was never called gone');
    const again = world.barkpark.asked.slice(asked).filter(([, path]) => /\/(query|listen)\//.test(path));
    assert.deepEqual(again, [], 'and nothing had to be fetched again');
    nora.undo();
    await until(() => stock(his, 'GB') === 6200, 'the undo');
  });
});

test('nothing is made up in the place of what was left out', () => {
  const line = new BarkparkLine({ doors: null, types: ['market'] });
  assert.deepEqual(line.take([{ ...broken('null', 1).create, _createdAt: 'now', _updatedAt: 'now' }]), { docs: [], changes: [] });
});
