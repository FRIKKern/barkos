// What waited through a reload and is then refused. Whoever did it has no promise left to hear from, so the store itself
// must tell, and go on telling until somebody has seen it. A part of the contract, in a file of its own.

import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { look, market, move, quiet, refusal, stock, until, write } from './looking.js';

/** Remembers everything a store said about what was refused. */
function told(store) {
  const seen = [];
  const stop = store.refused((list) => seen.push(structuredClone(list)));
  return { seen, stop, get now() { return seen.at(-1); } };
}

/** @param {string} name @param {() => Promise<import('./contract.js').World>} makeWorld */
export function refusedLater(name, makeWorld) {
  describe(`${name}: what is refused after a reload`, () => {
    let world;
    afterEach(async () => { await world?.end(); world = null; });

    /** Nora does something without a net, Mateo does something too, and Nora reloads before her net is back. */
    async function late(hers, his) {
      world = await makeWorld();
      const [before, mateo] = [await world.open('nora'), await world.open('mateo')];
      const screens = [look(before), look(mateo)];
      await until(() => screens.every((screen) => screen.value?.length === 3), 'the three markets in both browsers');
      world.cut(before);
      hers(before);
      await his(mateo).done;
      const nora = await world.reopen(before);
      const screen = look(nora);
      const news = told(nora);
      assert.deepEqual(news.now, [], 'nothing has been refused yet');
      world.mend(nora);
      return { nora, mateo, screen, news };
    }
    const says = (id, note) => (store) => write(store, id, note);
    const moves = (...what) => (store) => store.commit(move(...what));
    const words = () => late(says('GB', 'Tell the customers'), says('GB', 'Move the units'));

    it('tells what was mine, and what is there now', async () => {
      const { nora, screen, news } = await words();
      await until(() => news.now.length, 'that it was refused');
      const [no] = news.now;
      assert.equal(news.now.length, 1);
      assert.equal(no.label, 'Write a note');
      assert.equal(no.undoes, null);
      assert.equal(no.code, 'clash');
      assert.match(no.say, /^[A-Z].{8,}[.]$/);
      assert.deepEqual(no.lost, [{ type: 'market', id: 'GB', field: 'note', mine: 'Tell the customers', theirs: 'Move the units' }]);
      assert.equal(market(screen, 'GB').note, 'Move the units');
      assert.deepEqual(told(nora).seen, [news.now], 'whoever asks later is told in the same moment');
    });

    it('tells it also of what was counted', async () => {
      const { screen, news } = await late(moves('ES', 'GB', 2000), moves('ES', 'DE', 1000));
      await until(() => news.now.length, 'that it was refused');
      assert.equal(news.now[0].code, 'invalid');
      assert.deepEqual(news.now[0].lost, [
        { type: 'market', id: 'ES', field: 'stock', add: -2000, theirs: 1300 },
        { type: 'market', id: 'GB', field: 'stock', add: 2000, theirs: 6200 },
      ]);
      assert.equal(stock(screen, 'ES'), 1300);
    });

    it('follows along when what is there changes again', async () => {
      const { mateo, news } = await words();
      await until(() => news.now.length, 'that it was refused');
      await write(mateo, 'GB', 'Move them today').done;
      await until(() => news.now[0].lost[0].theirs === 'Move them today', "Mateo's newest words");
      assert.equal(news.now[0].lost[0].mine, 'Tell the customers');
    });

    it('stays through one more reload, until somebody has seen it, and is then gone for good', async () => {
      const { nora, news } = await words();
      await until(() => news.now.length, 'that it was refused');
      const again = await world.reopen(nora);
      const still = told(again);
      await until(() => still.now.length, 'the same after another reload');
      assert.deepEqual(still.now, news.now);
      again.seen(still.now[0].id);
      assert.deepEqual(still.now, []);
      const last = await world.reopen(again);
      const [screen, after] = [look(last), told(last)];
      await until(() => screen.value && last.state === 'live', 'the content');
      await quiet();
      assert.deepEqual(after.seen, [[]]);
    });

    it('is never sent again, although it would be let through now', async () => {
      const { nora, mateo, news } = await late(moves('ES', 'GB', 2000), moves('ES', 'DE', 1000));
      await until(() => news.now.length, 'that it was refused');
      const his = look(mateo);
      await mateo.commit(move('DE', 'ES', 5000)).done;
      const again = await world.reopen(nora);
      const screen = look(again);
      await until(() => stock(screen, 'ES') === 6300 && again.state === 'live', "Mateo's units");
      await quiet();
      assert.equal(stock(his, 'ES'), 6300);
      const shown = screen.seen.filter(({ value }) => value).map(({ value }) => value.find(({ id }) => id === 'ES').stock);
      assert.ok(shown.every((units) => units === 6300 || units === 1300), `her own move was on the screen again: ${shown}`);
      assert.equal(told(again).now.length, 1, 'and it still says that it was refused');
    });

    it('says nothing of what was let through, nor twice what the person was told already', async () => {
      const { nora, news } = await late(says('GB', 'Tell the customers'), says('ES', 'Wait'));
      await until(() => nora.state === 'live', 'what waited, saved');
      world.refuse(nora);
      await refusal(write(nora, 'DE', 'Ask the factory'));
      await quiet();
      assert.deepEqual(news.seen, [[]]);
    });

    it('tells after a reload what was refused while the person was there, if nobody had seen it by then', async () => {
      world = await makeWorld();
      const [before, mateo] = [await world.open('nora'), await world.open('mateo')];
      const screens = [look(before), look(mateo)];
      await until(() => screens.every((screen) => screen.value?.length === 3), 'the three markets in both browsers');
      world.refuse(before);
      const unseen = write(before, 'GB', 'Tell the customers');
      await refusal(unseen);
      world.refuse(before);
      const seen = write(before, 'DE', 'Ask the factory');
      await refusal(seen);
      before.seen(seen.id);
      const news = told(before);
      assert.deepEqual(news.now, [], 'whoever did it has heard it already');
      const again = told(await world.reopen(before));
      await until(() => again.now.length, 'that it was refused');
      assert.deepEqual(again.now.map(({ id }) => id), [unseen.id]);
      assert.equal(again.now[0].lost[0].mine, 'Tell the customers');
    });

    it('is silent to those who have stopped listening', async () => {
      const { nora, news } = await words();
      news.stop();
      const other = told(nora);
      await until(() => other.now.length, 'that it was refused');
      assert.deepEqual(news.seen, [[]]);
    });
  });
}
