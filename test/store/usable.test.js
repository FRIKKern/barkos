// Things that can't be used as they are. Any member can write one, with other tools than the desk, and then the desk must
// still open for everybody else.

import { after, afterEach, before, beforeEach, describe, it, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Doors } from '../../src/store/barkpark/doors.js';
import { openBarkpark } from '../../src/store/barkpark/open.js';
import { signIn } from '../../src/store/barkpark/session.js';
import { docHere, typeHere } from '../../src/store/barkpark/shape.js';
import { NEEDS, usable } from '../../src/store/barkpark/usable.js';
import { kelvin } from '../../src/store/kelvin.js';
import { TYPES } from '../../src/start.js';
import { begin } from '../stand-in/browser.js';
import { box, makeWorld, PACE } from './barkpark-world.js';
import { browserNet } from './browser-net.js';
import { FakeBarkpark } from './fake-barkpark.js';
import { look, move, put, stock, until } from './looking.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../../tools/barkpark/${name}.json`, import.meta.url), 'utf8'));
const CONTENT = read('content');
const THERE = read('types').filter(({ name }) => name !== 'osChange');
const WRONG = [undefined, null, 7, -1, 'something', '', {}, [null], { file: 7 }, true];

/** One of each type as it should be. */
const good = {
  ...Object.fromEntries(kelvin().map((doc) => [doc.type, doc])),
  passage: { type: 'passage', id: 'one', page: 'launch', place: 1, kind: 'p', from: '', text: 'Wait', gone: false },
  drawing: { type: 'drawing', id: 'one', order: 0, title: 'The box' },
  stroke: { type: 'stroke', id: 'one', drawing: 'one', place: 1, by: 'nora', ink: 'black', width: 2, points: '[]', gone: false },
};
const shape = (value) => (Array.isArray(value) ? 'list' : value === null || value === undefined ? 'nothing' : typeof value);

test('everything in Kelvin is shown as it is', () => {
  for (const doc of [...CONTENT.map((there) => docHere(there)), ...Object.values(good)]) {
    const shown = usable(doc);
    for (const field of Object.keys(doc)) assert.deepEqual(shown[field], doc[field], `${doc.type} ${doc.id}: ${field}`);
  }
});

/** No longer written, but a Barkpark that was filled before still has them. */
const BEFORE = { person: ['doing', 'checked'], file: ['about', 'empty', 'saved'] };

for (const { name, fields } of THERE) {
  const type = typeHere(name);
  test(`${type}: whatever stands in one of its fields, it is left out or can be shown`, () => {
    const names = fields.map((field) => (field.name === 'status_' ? 'status' : field.name));
    assert.deepEqual(Object.keys(NEEDS[type]).sort(), [...names.filter((one) => one !== 'user' || type === 'person'), ...(BEFORE[type] ?? [])].sort(), 'every field Barkpark knows of has a rule');
    for (const field of names)
      for (const value of WRONG) {
        const shown = usable({ ...good[type], [field]: value });
        if (shown === null || shape(shown[field]) === 'nothing') continue;
        const kinds = new Set([...kelvin().filter((doc) => doc.type === type), good[type]].filter((doc) => field in doc).map((doc) => shape(doc[field])));
        if (field === 'user' || (kinds.size === 1 && kinds.has('nothing'))) kinds.add('string');
        assert.ok(kinds.has(shape(shown[field])), `${field}: ${JSON.stringify(value)} came through as ${JSON.stringify(shown[field])}`);
        assert.deepEqual(usable(shown), shown);
      }
  });
}

test('a market is never given numbers it does not have', () => {
  for (const field of ['orders', 'stock', 'days', 'owner']) assert.equal(usable({ ...good.market, [field]: undefined }), null);
});

test('the title of a page is something people write, so an empty one stays empty', () => {
  assert.equal(usable({ ...good.page, title: '' }).title, '');
  for (const title of [undefined, null, 7]) assert.equal(usable({ ...good.page, title }).title, '');
});

test('a thing without a name can still be pointed at', () => {
  for (const type of ['workspace', 'market', 'file', 'person', 'task', 'drawing'])
    for (const title of ['', ' ', undefined, null]) assert.equal(usable({ ...good[type], title }).title, 'Without a name');
});

test('what has no title has none on the desk either, though Barkpark says null now and nothing of the past', async () => {
  const barkpark = await new FakeBarkpark({ start: CONTENT }).open();
  try {
    const { token } = await signIn({ site: barkpark.site }, 'nora@kelvin.example', 'nora-in-the-test');
    const doors = new Doors({ site: barkpark.site, token });
    for (const [type, id] of [['osPicture', 'still'], ['osDecision', 'february']]) {
      const now = (await doors.list(type)).find(({ _id }) => _id === id);
      const [then] = await doors.asOf([id], new Date(Date.now() + 1000).toISOString());
      assert.equal(now.title, null, `${type} now`);
      assert.equal(then._type, type);
      assert.ok(!('title' in then), `${type} then`);
      assert.deepEqual(usable(docHere(then)), usable(docHere(now)));
      assert.ok(!('title' in usable(docHere(now))));
    }
  } finally {
    await barkpark.close();
  }
});

describe('the whole desk opens', () => {
  let barkpark, session;
  const stores = [];
  before(async () => {
    barkpark = await new FakeBarkpark({ start: CONTENT }).open();
    session = await signIn({ site: barkpark.site }, 'nora@kelvin.example', 'nora-in-the-test');
  });
  afterEach(() => { for (const store of stores.splice(0)) store.close(); });
  after(() => barkpark.close());

  async function desk(address) {
    const { browser, opened } = begin({ address }, async () => {
      const store = await openBarkpark({ place: { site: barkpark.site, fetch: browserNet().fetch }, session, types: TYPES, storage: box(), tab: 'one', pace: PACE });
      stores.push(store);
      return { store };
    });
    await opened;
    for (let i = 0; i < 4; i++) browser.frame();
    assert.ok(browser.element.classList.contains('awake'));
    return browser;
  }
  const write = (mutations) => barkpark.announce(barkpark.store.apply(mutations).events);

  for (const { name, fields } of THERE)
    it(`with a ${typeHere(name)} that has nothing in it, and one where everything is wrong`, async () => {
      const made = [{}, ...[null, 7, {}, [null]].map((value) => Object.fromEntries(fields.map((field) => [field.name, value])))].map((doc, i) => ({ ...doc, _type: name, _id: `broken-${i}` }));
      await write(made.map((create) => ({ create })));
      for (const scene of ['#desk', '#write', '#command']) await desk(scene);
      await write(made.map(({ _id }) => ({ delete: { type: name, id: _id } })));
    });
});

describe('a thing that is broken while the desk is open', () => {
  let world;
  beforeEach(async () => { world = await makeWorld(); });
  afterEach(() => world.end());

  it('stands as it last was, and can be mended and worked with', async () => {
    const { barkpark } = world;
    const nora = await world.open('nora');
    const hers = look(nora);
    const write = (patch) => barkpark.announce(barkpark.store.apply([{ patch: { type: 'osMarket', id: 'GB', ...patch } }]).events);
    await write({ set: { orders: 'many', stock: 1 } });
    await barkpark.announce(barkpark.store.apply([{ create: { _type: 'osMarket', _id: 'NO' } }]).events);
    await nora.commit(move('DE', 'ES', 100)).done;
    assert.deepEqual(hers.value.map(({ id }) => id), ['DE', 'GB', 'ES']);
    assert.equal(stock(hers, 'GB'), 6200);
    const late = look(await world.open('mateo'));
    await until(() => late.value, 'the content');
    assert.deepEqual(late.value.map(({ id }) => id), ['DE', 'ES'], 'whoever comes now is spared it');
    await write({ set: { orders: 7815 } });
    await until(() => late.value.length === 3, 'it, when it is mended');
    await put(nora, 'GB', { note: 'Mended' }).done;
    await until(() => late.value.find(({ id }) => id === 'GB').note === 'Mended', 'what Nora wrote in it');
  });
});
