// What waits in a browser, in one tab and the next, and with several people on the same machine.

import { afterEach, beforeEach, describe, it, test } from 'node:test';
import assert from 'node:assert/strict';
import { keepIn } from '../../src/store/barkpark/keep.js';
import { box, makeWorld } from './barkpark-world.js';
import { look, market, move, quiet, stock, until, write } from './looking.js';

const refusals = (store) => {
  let now;
  store.refused((list) => (now = list));
  return () => now;
};

test('what one list calls refused, no other list can call waiting', () => {
  const change = { id: 'one', label: 'Write a note' };
  const refused = { ...change, no: { code: 'clash', say: 'Somebody was first.' } };
  for (const lists of [[change, refused], [refused, change]]) {
    const kept = box();
    lists.forEach((one, i) => kept.setItem(`barkos waiting nora tab ${i}`, JSON.stringify([one])));
    assert.deepEqual(keepIn({ storage: kept, person: 'nora', tab: 'another' }).read(), [refused]);
  }
});

describe('what waits, kept in the browser', () => {
  let world, mateo, his;
  beforeEach(async () => {
    world = await makeWorld();
    mateo = await world.open('mateo');
    his = look(mateo);
    await until(() => his.value, 'the content');
  });
  afterEach(() => world.end());

  /** Nora does something without a net, and her tab is gone. */
  async function leaves(does) {
    const nora = await world.open('nora');
    world.cut(nora);
    does(nora);
    nora.close();
    return world.browser(nora).storage;
  }

  it('is not sent by somebody else who signs in on the same machine', async () => {
    const storage = await leaves((nora) => nora.commit(move('DE', 'GB', 1700)));
    const guest = await world.open('mateo', storage);
    const screen = look(guest);
    await until(() => screen.value && guest.state === 'live', 'the content');
    await quiet();
    assert.equal(stock(screen, 'GB'), 6200, "Nora's move is not on Mateo's screen");
    assert.equal(stock(his, 'GB'), 6200, 'and was not sent in his name');
    const nora = await world.open('nora', storage);
    await until(() => stock(his, 'GB') === 7900 && nora.state === 'live', 'it, sent when Nora is back');
    assert.equal((await new Promise((yes) => mateo.watch({ type: 'change' }, ({ value }) => value?.length && yes(value))))[0].by, nora.me.id);
  });

  it('and was refused is told in the next tab, and is gone from every list once it is seen', async () => {
    const storage = await leaves((nora) => write(nora, 'GB', 'Tell the customers'));
    await write(mateo, 'GB', 'Move the units').done;
    const second = await world.open('nora', storage);
    const no = refusals(second);
    await until(() => no().length, 'that it was refused');
    assert.equal(Object.keys(storage).length, 1, 'it waits in no other list: from there it would be sent again');
    second.close();
    await write(mateo, 'GB', 'Tell the customers').done;
    const third = await world.open('nora', storage);
    const still = refusals(third);
    await until(() => still().length, 'the same in a third tab');
    assert.equal(still().length, 1);
    third.seen(still()[0].id);
    assert.deepEqual(Object.keys(storage), []);
    assert.equal(market(his, 'GB').note, 'Tell the customers');
  });
});
