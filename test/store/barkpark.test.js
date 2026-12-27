// What can go wrong between a browser and Barkpark, beyond what every store must stand (contract.js).

import { afterEach, beforeEach, describe, it, test } from 'node:test';
import assert from 'node:assert/strict';
import { BarkparkLine } from '../../src/store/barkpark/line.js';
import { signIn } from '../../src/store/barkpark/session.js';
import { put, until } from './looking.js';
import { makeWorld, PACE } from './barkpark-world.js';
import { No } from './fake-documents.js';

const add = (id, units) => ({ type: 'market', id, add: { stock: units } });
const move = (from, to, units) => ({ label: `Move ${units} units`, edits: [add(from, -units), add(to, units)] });
const wait = (ms) => new Promise((go) => setTimeout(go, ms));

function look(store) {
  const seen = [];
  store.watch({ type: 'market' }, ({ value }) => value && seen.push(value));
  return { seen, get: (id) => seen.at(-1)?.find((doc) => doc.id === id) };
}
const totals = (screen) => [...new Set(screen.seen.map((docs) => docs.reduce((sum, { stock }) => sum + stock, 0)))];

describe('the store on Barkpark, when things go wrong', () => {
  let world, barkpark, nora, mateo, hers, his;
  beforeEach(async () => {
    world = await makeWorld();
    ({ barkpark } = world);
    [nora, mateo] = [await world.open('nora'), await world.open('mateo')];
    [hers, his] = [look(nora), look(mateo)];
  });
  afterEach(() => world.end());

  describe('the stream', () => {
    it('never shows half a change, however slowly its parts arrive', async () => {
      barkpark.between = () => wait(15);
      nora.commit(move('DE', 'GB', 1700));
      await until(() => his.get('GB').stock === 7900, 'the move');
      assert.deepEqual(totals(his), [18300]);
      assert.deepEqual(totals(hers), [18300]);
    });

    it('nor half of a second change that comes in the middle of the first', async () => {
      barkpark.between = () => wait(8);
      await Promise.all([nora.commit(move('DE', 'GB', 1700)).done, mateo.commit(move('ES', 'GB', 300)).done]);
      for (const screen of [hers, his]) {
        await until(() => screen.get('GB').stock === 8200 && screen.get('ES').stock === 2000, 'both moves');
        assert.deepEqual(totals(screen), [18300]);
      }
    });

    it('nor a document that already has the next change in it', async () => {
      let first = true;
      barkpark.between = async ({ documentId }) => {
        if (!first) return wait(40);
        if (documentId !== 'GB') return;
        first = false;
        await until(() => barkpark.store.read('osMarket', 'GB').stock === 8200, 'the second change saved, and not told of');
      };
      nora.commit(move('DE', 'GB', 1700));
      await until(() => barkpark.store.read('osMarket', 'GB').stock === 7900, 'the first change saved');
      mateo.commit(move('ES', 'GB', 300));
      await until(() => his.get('GB').stock === 8200 && his.get('ES').stock === 2000, 'both moves');
      assert.deepEqual(totals(his), [18300]);
    });

    it('fetches everything again when a part never comes', async () => {
      barkpark.swallow = ({ documentId }) => documentId === 'GB';
      nora.commit(move('DE', 'GB', 1700));
      await until(() => his.get('GB').stock === 7900, 'the move, although Barkpark never told of it');
      assert.deepEqual(totals(his), [18300]);
    });

    it('goes on where it was after a break, also one in the middle of a change', async () => {
      let broken = false;
      barkpark.between = ({ documentId }) => {
        if (documentId !== 'GB' || broken) return;
        broken = true;
        barkpark.breakStreams('id: 99\nevent: mutation\ndata: {"half a li');
      };
      await nora.commit(move('DE', 'GB', 1700)).done;
      await until(() => his.get('GB').stock === 7900 && mateo.state === 'live', 'the move after the break');
      const fetched = () => barkpark.asked.filter(([, path]) => path.endsWith('/query/production/osMarket')).length;
      assert.equal(fetched(), 2, 'it went on from the last thing it heard, and did not begin again');
      assert.deepEqual(totals(his), [18300]);
    });

    it('misses nothing when a change comes after one with a higher number, and it breaks between the two', async () => {
      const write = (id, stock) => barkpark.store.apply([{ patch: { type: 'osMarket', id, set: { stock } } }]).events;
      const number = (barkpark.number += 1); // taken, and not yet written for good
      const [late] = write('GB', 1234);
      await barkpark.announce(write('ES', 7));
      await until(() => his.get('ES').stock === 7, 'the one with the higher number');
      assert.equal(his.get('GB').stock, 6200);
      barkpark.breakStreams();
      barkpark.events.splice(-1, 0, { ...late, eventId: number });
      await until(() => his.get('GB').stock === 1234 && mateo.state === 'live', 'the late one');
    });

    it('and when it breaks again before it has told us what we missed', async () => {
      let stumbles = 2;
      barkpark.stumble = () => stumbles-- > 0;
      barkpark.breakStreams();
      await nora.commit(move('DE', 'GB', 1700)).done;
      await until(() => his.get('GB').stock === 7900 && mateo.state === 'live', 'the move from between the breaks');
    });

    it('begins again when Barkpark itself has begun again', async () => {
      const gb = barkpark.store.read('osMarket', 'GB');
      barkpark.store.docs.set('osMarket GB', { ...gb, stock: 1, _updatedAt: '2099-01-01T00:00:00.000000Z' });
      barkpark.log = 'another log';
      barkpark.breakStreams();
      await until(() => his.get('GB').stock === 1, 'what the new Barkpark has');
    });

    it('lets go of what somebody has deleted, although Barkpark still sends it along', async () => {
      await barkpark.announce(barkpark.store.apply([{ delete: { type: 'osMarket', id: 'ES' } }]).events);
      await until(() => !his.get('ES'), 'Spain gone from the screen');
      assert.equal(his.seen.at(-1).length, 2);
    });

    it('that has died without a word is noticed, although nobody does anything', async () => {
      const { net } = world.browser(nora);
      net.dead = true;
      await until(() => nora.state === 'offline', "the state 'offline'");
      await mateo.commit(move('DE', 'GB', 1700)).done;
      await wait(PACE.quiet * 3);
      assert.equal(nora.state, 'offline', 'and it is not called live again before something has answered');
      net.dead = false;
      await until(() => hers.get('GB').stock === 7900 && nora.state === 'live', 'the move from while the line was dead');
    });

    it('is left alone when Barkpark only has nothing to tell', async () => {
      const [before, asked] = [[...barkpark.streams], barkpark.asked.length];
      await wait(PACE.quiet * 6);
      assert.ok(barkpark.asked.length > asked, 'it did ask whether anybody was there');
      assert.deepEqual([...barkpark.streams], before, 'and the streams are the same ones');
      assert.deepEqual([nora.state, mateo.state], ['live', 'live']);
    });

    it('is not asked again and again when Barkpark is in trouble', async () => {
      const before = barkpark.asked.length;
      const { route } = barkpark;
      barkpark.route = async () => { throw new No(503, 'storage_unavailable', 'later'); };
      barkpark.breakStreams();
      await wait(PACE.again * 20);
      const tries = barkpark.asked.length - before;
      assert.ok(tries >= 4 && tries <= 14, `${tries} questions from two browsers`);
      barkpark.route = route;
      await until(() => nora.state === 'live' && mateo.state === 'live', 'both back');
    });
  });

  describe('the answer', () => {
    it('that never comes says that the net is gone, also while the stream seems to be open', async () => {
      world.browser(nora).net.cut = true; // what is open stays open, and nothing new gets through
      nora.commit(move('DE', 'GB', 1700));
      await until(() => nora.state === 'offline', "the state 'offline'");
      world.mend(nora);
      await until(() => his.get('GB').stock === 7900 && nora.state === 'live', 'the move');
    });

    it('is waited for when Barkpark is still busy with the same question', async () => {
      barkpark.slow = () => wait(600);   // longer than it takes to ask again
      const commit = nora.commit(move('DE', 'GB', 1700));
      await until(() => barkpark.saves === 1, 'the change on its way');
      world.cut(nora);
      world.mend(nora);
      await commit.done;
      await until(() => his.get('GB').stock === 7900, 'the move');
      const asked = barkpark.asked.filter(([method, path]) => method === 'POST' && path.includes('/mutate/'));
      assert.ok(asked.some(([, , status]) => status === 409), 'it did ask again');
      assert.equal(barkpark.saves, 1, 'and it was saved once');
      assert.equal(his.get('GB').stock, 7900);
    });

    it('"slow down" is obeyed, and the change is not lost', async () => {
      barkpark.instead.push(() => Object.assign(new No(429, 'rate_limited', 'rate limit exceeded'), { wait: 0.1 }));
      const from = Date.now();
      await nora.commit(move('DE', 'GB', 1700)).done;
      assert.ok(Date.now() - from >= 95, 'it waited as long as it was told');
      assert.equal(hers.get('GB').stock, 7900);
    });

    it('a fault at Barkpark is tried again', async () => {
      barkpark.instead.push(() => new No(500, 'internal_error', 'oh'), () => new No(503, 'storage_unavailable', 'later'));
      await nora.commit(move('DE', 'GB', 1700)).done;
      assert.equal(hers.get('GB').stock, 7900);
    });

    it('a fault that never ends takes the change back and lets the next one through', async () => {
      for (let i = 0; i < 7; i++) barkpark.instead.push(() => new No(500, 'internal_error', 'oh'));
      const bad = nora.commit(move('DE', 'GB', 1700));
      const good = put(nora, 'ES', { note: 'Four days later' });
      await assert.rejects(bad.done, { code: 'broken' });
      await good.done;
      assert.equal(hers.get('GB').stock, 6200);
      assert.equal(hers.get('ES').note, 'Four days later');
    });

    it('a fault after the change was saved does not undo it, even if the stream is silent', async () => {
      barkpark.swallow = () => true;
      const { judge } = barkpark;
      barkpark.judge = (...all) => {
        if (all[0].mutations[0].create.title !== 'Move 1700 units') return judge.apply(barkpark, all);
        judge.apply(barkpark, all);
        return { status: 500, body: { error: { code: 'internal_error', message: 'saved, but' } } };
      };
      await nora.commit(move('DE', 'GB', 1700)).done;
      assert.equal(hers.get('GB').stock, 7900);
      await wait(100);
      assert.equal(hers.get('GB').stock, 7900);
    });
  });

  it('a saved change stays on the screen, also when nothing more can be heard of it for a while', async () => {
    const { route } = barkpark;
    let shut = 3;
    barkpark.swallow = () => true;
    barkpark.route = (ask, url, ...all) => {
      if (url.pathname.includes('/query/') && shut-- > 0) throw new No(503, 'storage_unavailable', 'later');
      return route.call(barkpark, ask, url, ...all);
    };
    await nora.commit(move('DE', 'GB', 1700)).done;
    await wait(100);
    const stocks = hers.seen.map((docs) => docs.find(({ id }) => id === 'GB').stock);
    assert.deepEqual(stocks.filter((stock, i) => stock !== stocks[i - 1]), [6200, 7900], 'it went there once, and never back');
  });

  describe('words', () => {
    it('of my own do not collide with each other', async () => {
      world.cut(nora);
      const all = ['Ask', 'Ask the', 'Ask the factory'].map((note) => put(nora, 'GB', { note }));
      world.mend(nora);
      await Promise.all(all.map(({ done }) => done));
      await until(() => his.get('GB').note === 'Ask the factory', 'the last of them');
    });

    it('taken back by another before we heard of it are no clash, and what is written since is shown', async () => {
      const words = put(nora, 'ES', { note: 'Wait' });
      await until(() => his.get('ES').note === 'Wait', "Nora's words");
      barkpark.swallow = () => true;
      await words.undo().done;
      await put(nora, 'ES', { note: 'Four days later' }).done;
      assert.equal(his.get('ES').note, 'Wait', 'Mateo has heard nothing');
      await mateo.undo(words.id).done;
      assert.equal(his.get('ES').note, 'Four days later');
    });

    it('of somebody else are not hidden behind my own', async () => {
      world.cut(nora);
      const first = put(nora, 'GB', { note: 'Ask the factory' });
      const second = put(nora, 'GB', { note: 'Ask them today', week: 7 });
      await put(mateo, 'GB', { week: 5 }).done;
      world.mend(nora);
      await first.done;
      await assert.rejects(second.done, (no) => {
        assert.deepEqual(no.clash, [{ type: 'market', id: 'GB', field: 'week', mine: 7, theirs: 5 }]);
        return true;
      });
      assert.equal(hers.get('GB').week, 5);
      assert.equal(hers.get('GB').note, 'Ask the factory');
    });

    it('can be put beside a count in one change', async () => {
      const both = { label: 'Cover it', edits: [{ type: 'market', id: 'GB', rev: hers.get('GB').rev, set: { note: 'Covered' }, add: { stock: 1700 } }] };
      world.cut(nora);
      const mine = nora.commit(both);
      await mateo.commit(move('ES', 'GB', 300)).done;
      world.mend(nora);
      await mine.done;
      await until(() => his.get('GB').stock === 8200 && his.get('GB').note === 'Covered', 'both counts and the words');
    });
  });

  describe('the sign-in', () => {
    it('ends: nothing is lost, and it goes on when the person is back', async () => {
      const { session } = world.browser(nora);
      await barkpark.signOut(session);
      await until(() => nora.state === 'stuck', "the state 'stuck'");
      nora.commit(move('DE', 'GB', 1700)).done.catch(() => assert.fail('it was given up'));
      assert.equal(hers.get('GB').stock, 7900);
      const { storage, tab } = world.browser(nora);
      nora.close();
      await wait(50);
      assert.equal(his.get('GB').stock, 6200);
      const again = await world.open('nora', storage);
      await until(() => his.get('GB').stock === 7900 && again.state === 'live', 'what waited');
      assert.notEqual(world.browser(again).tab, tab);
      assert.deepEqual(Object.keys(storage), [], 'nothing waits any more, in any list');
    });

    it('ends in the middle of a save: the change waits', async () => {
      barkpark.sessions.delete(world.browser(nora).session.token);
      nora.commit(move('DE', 'GB', 1700)).done.catch(() => assert.fail('it was given up'));
      await until(() => nora.state === 'stuck', "the state 'stuck'");
      assert.equal(JSON.parse(Object.values(world.browser(nora).storage)[0]).length, 1);
    });

    it('of somebody who is no member shows nothing at all', async () => {
      const priya = await world.open('priya');
      const screen = look(priya);
      assert.equal(priya.state, 'stuck');
      await nora.commit(move('DE', 'GB', 1700)).done;
      await wait(50);
      assert.deepEqual(screen.seen, []);
      assert.deepEqual(await priya.find('kingdom'), []);
    });

    it('fails in words a person understands', async () => {
      await assert.rejects(signIn({ site: barkpark.site }, 'nora@kelvin.example', 'wrong'), { say: 'That email and password do not go together.' });
      await assert.rejects(signIn({ site: 'http://127.0.0.1:1' }, 'nora@kelvin.example', 'x'), { say: 'Barkpark does not answer. Is the tunnel open?' });
    });

    it('gives the name, and leaves no key in what is kept', async () => {
      assert.deepEqual(nora.me.name, 'Nora Lind');
      world.cut(nora);
      nora.commit(move('DE', 'GB', 1700)).done.catch(() => {});
      const kept = JSON.stringify(world.browser(nora).storage);
      assert.match(kept, /1700/);
      assert.ok(!kept.includes(world.browser(nora).session.token) && !kept.includes('@'));
    });
  });

  it('two tabs: what waited in one that is gone is sent by the next, and once', async () => {
    const { storage } = world.browser(nora);
    const other = await world.open('nora', storage);
    world.cut(nora);
    world.cut(other);
    nora.commit(move('DE', 'GB', 1700)).done.catch(() => {});
    other.commit(move('DE', 'GB', 100)).done.catch(() => {});
    assert.equal(Object.keys(storage).length, 2, 'neither tab wipes out what the other keeps');
    nora.close();
    world.mend(other);
    const third = await world.open('nora', storage);
    await until(() => his.get('GB').stock === 8000 && third.state === 'live', 'both moves');
    await wait(80);
    assert.equal(his.get('GB').stock, 8000);
    assert.deepEqual(Object.keys(storage), []);
  });

  it('finds words inside things too, and says so only of what is on the desk', async () => {
    await nora.commit({ label: 'Begin a page', edits: [{ type: 'page', id: 'launch', set: { title: 'Kelvin Two launch', lead: 'A small thermostat' } }] }).done;
    assert.deepEqual(await nora.find('thermostat'), [{ type: 'page', id: 'launch', title: 'Kelvin Two launch' }]);
    world.cut(nora);
    assert.deepEqual(await nora.find('thermostat'), []);
    assert.equal((await nora.find('kelvin')).length, 1, 'what is on the desk is found without a net');
  });

  it("keeps out of the way of Barkpark's own types and words", async () => {
    const page = { type: 'page', id: 'launch', set: { title: 'Kelvin Two launch', status: 'Draft' } };
    await nora.commit({ label: 'Begin a page', edits: [page] }).done;
    const there = barkpark.store.read('osPage', 'launch');
    assert.equal(there.status_, 'Draft');
    assert.ok(!('status' in there));
    let here;
    mateo.watch({ type: 'page', id: 'launch' }, ({ value }) => (here = value));
    await until(() => here?.status === 'Draft', 'the page for Mateo, under its own names');
  });
});

test('news that comes while everything is being fetched, for a long time, is asked for again when the line breaks', async () => {
  const world = await makeWorld({ pace: { ...PACE, quiet: 3000, answer: 1000, settled: 60 } });
  const { barkpark } = world;
  const his = look(await world.open('mateo'));
  await until(() => his.get('GB'), 'the content');
  const { route } = barkpark;
  let slow = 400;
  barkpark.route = async (ask, url, ...all) => {
    const said = await route.call(barkpark, ask, url, ...all); // what was there when it was asked
    if (url.pathname.includes('/query/')) await wait(slow);
    return said;
  };
  const add = (id, stock) => barkpark.announce(barkpark.store.apply([{ patch: { type: 'osMarket', id, inc: { stock } } }]).events);
  await barkpark.announce(barkpark.store.apply([{ delete: { type: 'osMarket', id: 'ES' } }]).events); // so all of it is fetched
  await wait(50);
  await add('GB', 1700);
  await wait(120);
  await add('DE', -1700);
  await wait(20);
  barkpark.breakStreams();
  slow = 0;
  await until(() => !his.get('ES') && his.get('GB').stock === 7900 && his.get('DE').stock === 8100, 'both').finally(() => world.end());
});

test('something old that arrives late does not push out what is new', () => {
  const line = new BarkparkLine({ doors: null, types: ['market'] });
  const uk = (stock, second) => ({ _type: 'osMarket', _id: 'GB', _rev: `r${stock}`, stock, _updatedAt: `2026-12-26T03:00:0${second}.000000Z` });
  line.take([uk(7900, 2)]);
  assert.deepEqual(line.take([uk(6200, 1)]).docs, []);
  assert.equal(line.docs.get('market GB').stock, 7900);
});
