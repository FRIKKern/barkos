// What every store must do, whatever lies behind it. An adapter is right when it passes.
//
//   import { contract } from './store/contract.js';
//   contract('memory', async () => world);
//
// The tests see only the store and a `World`: a few people, their browsers, and the net between them.

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { look, market, move, put, quiet, refusal, stock, until, write } from './looking.js';
import { refusedLater } from './refused.js';
import { takenBackOnce } from './undo.js';

export { START, until } from './looking.js';

/**
 * One thing in the store. `rev` is its version and means nothing but "the same" or "another".
 * The other fields are the content.
 * @typedef {{ type: string, id: string, rev: string, [field: string]: any }} Doc
 *
 * `set` puts a value there. `add` counts up or down, so two people can do it at once and both count.
 * `rev` is the version the person saw. A `set` on something that is there must have it.
 * @typedef {{ type: string, id: string, rev?: string, set?: Record<string, any>, add?: Record<string, number> }} Edit
 *
 * One thing a person did, in the person's words, however many documents it touches.
 * @typedef {{ label: string, edits: Edit[] }} Change
 *
 * `done` ends when the change is safe, or fails with a Refusal after it has been taken back on the screen.
 * @typedef {{ id: string, done: Promise<void>, undo(): Commit }} Commit
 *
 * `code`: 'clash' (somebody was first), 'invalid', 'no_access', 'signed_out', 'gone' or 'broken'.
 * `say` is a sentence for a person. `clash` has both sides of every value that collided.
 * @typedef {Error & { code: string, say: string, clash?: { type: string, id: string, field: string, mine: any, theirs: any }[] }} Refusal
 *
 * `value` is `undefined` until the store knows. Then: a list in `order`, one Doc, or `null` for a Doc that isn't there.
 * @typedef {{ value: Doc[] | Doc | null | undefined, state: 'live' | 'saving' | 'offline' | 'stuck' }} News
 *
 * @typedef {object} Store
 * @property {(query: { type: string, id?: string }, listen: (news: News) => void) => () => void} watch
 *   `{ type: 'change' }` is what has been done, newest first: `{ id, label, by, at, undoes, undone }`.
 * @property {(change: Change) => Commit} commit
 * @property {(thing: { type: string, id: string }) => string | undefined} version  Of what is on the screen now, also when somebody has taken it back.
 * @property {(id?: string) => Commit | null} undo  Takes back that change, or my last. `null` when there is none.
 * @property {(words: string) => Promise<{ type: string, id: string, title: string }[]>} find
 * @property {News['state']} state
 * @property {{ id: string, name: string }} me
 * @property {() => void} close
 *
 * A fresh world for each test, holding `START`. `open` is a new browser. `reopen` is the same browser after a reload.
 * `cut` and `mend` are the net to one browser. `refuse` makes the server say no to that browser's next save.
 * `loseAnswer` lets the next save through and loses the answer on the way back; the net is good again after that.
 * @typedef {object} World
 * @property {(person: 'nora' | 'mateo') => Promise<Store>} open
 * @property {(store: Store) => Promise<Store>} reopen
 * @property {(store: Store) => void} cut
 * @property {(store: Store) => void} mend
 * @property {(store: Store) => void} refuse
 * @property {(store: Store) => void} loseAnswer
 * @property {() => Promise<void> | void} end
 */

/**
 * @param {string} name
 * @param {() => Promise<World>} makeWorld
 */
export function contract(name, makeWorld) {
  refusedLater(name, makeWorld);
  takenBackOnce(name, makeWorld);
  describe(`${name}: what every store does`, () => {
    let world;
    const begin = async () => (world = await makeWorld());
    afterEach(async () => { await world?.end(); world = null; });

    /** Nora and Mateo, each with the markets on the screen. */
    async function two() {
      await begin();
      const nora = await world.open('nora');
      const mateo = await world.open('mateo');
      const hers = look(nora);
      const his = look(mateo);
      await until(() => hers.value?.length === 3 && his.value?.length === 3, 'the three markets in both browsers');
      return { nora, mateo, hers, his };
    }

    it('shows what is there, in order, and says at once when it knows nothing yet', async () => {
      const { nora, hers } = await two();
      assert.deepEqual(hers.value.map((doc) => doc.id), ['DE', 'GB', 'ES']);
      assert.equal(hers.news.state, 'live');
      const again = look(nora);
      assert.equal(again.seen.length, 1, 'a new listener is told in the same moment');
      const none = look(nora, { type: 'market', id: 'XX' });
      await until(() => none.value === null, 'null for a market that is not there');
    });

    it('says who is signed in', async () => {
      const { nora, mateo } = await two();
      assert.ok(nora.me.id && mateo.me.id);
      assert.notEqual(nora.me.id, mateo.me.id);
      assert.match(nora.me.name, /Nora/);
    });

    it('shows a change in the same moment, and says that it is being saved', async () => {
      const { nora, hers } = await two();
      const commit = nora.commit(move('DE', 'GB', 1700));
      assert.equal(stock(hers, 'GB'), 7900);
      assert.equal(stock(hers, 'DE'), 8100);
      assert.equal(nora.state, 'saving');
      await commit.done;
      await until(() => hers.news.state === 'live', 'the state back to live');
      assert.equal(stock(hers, 'GB'), 7900);
    });

    it('shows it in the other browser by itself, and never half of it', async () => {
      const { nora, his } = await two();
      nora.commit(move('DE', 'GB', 1700));
      await until(() => stock(his, 'GB') === 7900, 'the units in the other browser');
      for (const { value } of his.seen.filter((news) => news.value)) {
        const total = value.reduce((sum, doc) => sum + doc.stock, 0);
        assert.equal(total, 18300, 'units were on the way between two markets, and in neither');
      }
    });

    it('stands after a reload', async () => {
      const { nora } = await two();
      await nora.commit(move('DE', 'GB', 1700)).done;
      const after = look(await world.reopen(nora));
      await until(() => stock(after, 'GB') === 7900, 'the units after the reload');
      assert.equal(stock(after, 'DE'), 8100);
    });

    it('takes a whole change back with one undo, in both browsers', async () => {
      const { nora, hers, his } = await two();
      const commit = nora.commit(move('DE', 'GB', 1700));
      await until(() => stock(his, 'GB') === 7900, 'the move in the other browser');
      const back = commit.undo();
      assert.equal(stock(hers, 'GB'), 6200, 'the undo shows in the same moment');
      await back.done;
      await until(() => stock(his, 'GB') === 6200 && stock(his, 'DE') === 9800, 'both markets as they were');
    });

    it('can undo before the change is saved', async () => {
      const { nora, hers, his } = await two();
      const commit = nora.commit(move('DE', 'GB', 1700));
      const back = commit.undo();
      assert.equal(stock(hers, 'GB'), 6200);
      await Promise.all([commit.done, back.done]);
      await quiet();
      assert.equal(stock(his, 'GB'), 6200);
      assert.equal(stock(hers, 'GB'), 6200);
    });

    it('can undo after a reload, and only my own', async () => {
      const { nora, mateo } = await two();
      await nora.commit(move('DE', 'GB', 1700)).done;
      await write(mateo, 'ES', 'Four days later').done;
      const again = await world.reopen(nora);
      const after = look(again);
      const done = look(again, { type: 'change' });
      await until(() => done.value?.length === 2 && stock(after, 'GB') === 7900, 'what was done, after the reload');
      await again.undo().done;
      assert.equal(stock(after, 'GB'), 6200);
      assert.equal(market(after, 'ES').note, 'Four days later');
      assert.equal(again.undo(), null, 'nothing of mine is left to undo');
    });

    it('tells what was done, and by whom', async () => {
      const { nora, mateo } = await two();
      const list = look(mateo, { type: 'change' });
      const commit = nora.commit(move('DE', 'GB', 1700));
      await until(() => list.value?.length === 1, 'the change in the list');
      assert.equal(list.value[0].label, 'Move 1700 units');
      assert.equal(list.value[0].by, nora.me.id);
      assert.equal(list.value[0].undone, false);
      await commit.done;
      await commit.undo().done;
      await until(() => list.value.find((doc) => doc.id === commit.id)?.undone, 'the change marked as undone');
    });

    it('counts what two people add at the same time', async () => {
      const { nora, mateo, hers, his } = await two();
      await Promise.all([nora.commit(move('DE', 'GB', 1700)).done, mateo.commit(move('ES', 'GB', 300)).done]);
      await until(() => stock(hers, 'GB') === 8200 && stock(his, 'GB') === 8200, '6,200 + 1,700 + 300 in both');
    });

    it('undoes my part, and leaves what others did since', async () => {
      const { nora, mateo, hers } = await two();
      const mine = nora.commit(move('DE', 'GB', 1700));
      await mine.done;
      await mateo.commit(move('ES', 'GB', 300)).done;
      await until(() => stock(hers, 'GB') === 8200, 'both moves');
      await mine.undo().done;
      await until(() => stock(hers, 'GB') === 6500 && stock(hers, 'ES') === 2000, "Mateo's 300 still there");
    });

    it('keeps both when two people change different things in one document', async () => {
      const { nora, mateo, hers, his } = await two();
      await Promise.all([write(nora, 'GB', 'Ask the factory').done, put(mateo, 'GB', { week: 5 }).done]);
      for (const screen of [hers, his]) {
        await until(() => market(screen, 'GB').week === 5 && market(screen, 'GB').note === 'Ask the factory', 'both changes');
      }
    });

    it('never writes over words somebody else has written: it shows both', async () => {
      const { nora, mateo, hers, his } = await two();
      world.cut(mateo);
      const late = write(mateo, 'GB', 'Tell the customers');
      await write(nora, 'GB', 'Move the units').done;
      world.mend(mateo);
      const no = await refusal(late);
      assert.equal(no.code, 'clash');
      assert.deepEqual(no.clash, [{ type: 'market', id: 'GB', field: 'note', mine: 'Tell the customers', theirs: 'Move the units' }]);
      await until(() => market(his, 'GB').note === 'Move the units', "Nora's words on the screen");
      await quiet();
      assert.equal(market(hers, 'GB').note, 'Move the units');
      await until(() => mateo.state === 'live', 'the store working on');
    });

    it('judges a change by the version the person saw, not by the one that has come since', async () => {
      const { nora, mateo, his } = await two();
      const seen = market(his, 'GB').rev;
      await write(nora, 'GB', 'Move the units').done;
      await until(() => market(his, 'GB').note === 'Move the units', "Nora's words");
      const no = await refusal(mateo.commit({ label: 'Write a note', edits: [{ type: 'market', id: 'GB', rev: seen, set: { note: 'Wait' } }] }));
      assert.equal(no.code, 'clash');
      assert.equal(no.clash[0].theirs, 'Move the units');
    });

    it('takes no value that does not say what it is written on top of, unless nothing is there', async () => {
      const { nora, hers } = await two();
      const note = (id, more) => ({ label: 'Write a note', edits: [{ type: 'market', id, set: { note: 'Wait' }, ...more }] });
      assert.throws(() => nora.commit(note('GB')), /doesn’t say what it is written on top of/);
      assert.throws(() => nora.commit(note('GB', { add: { stock: 1 } })), /doesn’t say what it is written on top of/);
      assert.equal(hers.seen.length, 1, 'nothing was shown of it');
      assert.equal(nora.state, 'live', 'and nothing waits');
      const page = look(nora, { type: 'page', id: 'new' });
      const lead = (words) => ({ label: 'Write a page', edits: [{ type: 'page', id: 'new', set: { title: 'New', lead: words } }] });
      const [first, second] = [nora.commit(lead('Wait')), nora.commit(lead('Wait a week'))];
      await Promise.all([first.done, second.done]);
      await until(() => page.value?.lead === 'Wait a week', 'both, although the first was still on its way');
    });

    it('tells the version of what is on the screen, and of nothing else', async () => {
      const { nora, hers } = await two();
      const first = nora.version({ type: 'market', id: 'GB' });
      assert.equal(first, market(hers, 'GB').rev);
      await write(nora, 'GB', 'Move the units').done;
      await until(() => ![undefined, first].includes(nora.version({ type: 'market', id: 'GB' })), 'a new one, when it is saved');
      assert.equal(nora.version({ type: 'market', id: 'nowhere' }), undefined);
    });

    it('will not undo words that somebody has changed since', async () => {
      const { nora, mateo, hers, his } = await two();
      const mine = write(nora, 'GB', 'Move the units');
      await until(() => market(his, 'GB').note === 'Move the units', "Nora's words in front of Mateo");
      await write(mateo, 'GB', 'Move them today').done;
      await until(() => market(hers, 'GB').note === 'Move them today', "Mateo's words");
      const no = await refusal(mine.undo());
      assert.equal(no.code, 'clash');
      assert.equal(market(hers, 'GB').note, 'Move them today');
    });

    it('takes a refused change back, says why, and leaves the next one alone', async () => {
      const { nora, hers, his } = await two();
      world.refuse(nora);
      const bad = nora.commit(move('DE', 'GB', 1700));
      const good = write(nora, 'ES', 'Four days later');
      assert.equal(stock(hers, 'GB'), 7900);
      await refusal(bad);
      assert.equal(stock(hers, 'GB'), 6200, 'taken back before the person is told');
      assert.equal(stock(hers, 'DE'), 9800);
      await good.done;
      await until(() => market(his, 'ES').note === 'Four days later', 'the good change');
      assert.equal(stock(his, 'GB'), 6200);
    });

    it('saves all of a change or none of it', async () => {
      const { nora, hers, his } = await two();
      const no = await refusal(nora.commit(move('ES', 'GB', 5000)));
      assert.equal(no.code, 'invalid');
      await quiet();
      for (const screen of [hers, his]) {
        assert.equal(stock(screen, 'GB'), 6200);
        assert.equal(stock(screen, 'ES'), 2300);
      }
      assert.equal(nora.undo(), null, 'what never happened cannot be undone');
    });

    it('keeps what is done without a net, says so, and sends it once', async () => {
      const { nora, hers, his } = await two();
      world.cut(nora);
      const first = nora.commit(move('DE', 'GB', 1700));
      const second = nora.commit(move('DE', 'GB', 100));
      assert.equal(stock(hers, 'GB'), 8000);
      await until(() => hers.news.state === 'offline', "the state 'offline'");
      await quiet();
      assert.equal(stock(his, 'GB'), 6200);
      world.mend(nora);
      await Promise.all([first.done, second.done]);
      await until(() => stock(his, 'GB') === 8000 && stock(his, 'DE') === 8000, 'both moves in the other browser');
      await quiet();
      assert.equal(stock(his, 'GB'), 8000);
      assert.equal(stock(hers, 'GB'), 8000);
      await until(() => nora.state === 'live', 'the state back to live');
    });

    it('sees what others did while the net was gone', async () => {
      const { nora, mateo, his } = await two();
      world.cut(mateo);
      await until(() => mateo.state === 'offline', "the state 'offline'");
      await nora.commit(move('DE', 'GB', 1700)).done;
      await write(nora, 'GB', 'Covered').done;
      await quiet();
      assert.equal(stock(his, 'GB'), 6200);
      world.mend(mateo);
      await until(() => stock(his, 'GB') === 7900 && market(his, 'GB').note === 'Covered', 'what Nora did meanwhile');
    });

    it('keeps what waits through a reload, and still sends it once', async () => {
      const { nora, his } = await two();
      world.cut(nora);
      nora.commit(move('DE', 'GB', 1700)).done.catch(() => {});
      const again = await world.reopen(nora);
      world.mend(again);
      const after = look(again);
      await until(() => stock(his, 'GB') === 7900, 'the move that waited, in the other browser');
      await until(() => stock(after, 'GB') === 7900 && again.state === 'live', 'the same on the reloaded screen');
      await quiet();
      assert.equal(stock(his, 'GB'), 7900);
    });

    it('counts a move once when it was saved and the answer was lost', async () => {
      const { nora, hers, his } = await two();
      world.loseAnswer(nora);
      const commit = nora.commit(move('DE', 'GB', 1700));
      await commit.done;
      await until(() => nora.state === 'live' && stock(his, 'GB') === 7900, 'the move, and the state back to live');
      await quiet();
      for (const screen of [hers, his]) assert.deepEqual([stock(screen, 'GB'), stock(screen, 'DE')], [7900, 8100]);
    });

    it('counts it once also when the browser is reloaded before it knows', async () => {
      const { nora, his } = await two();
      world.loseAnswer(nora);
      nora.commit(move('DE', 'GB', 1700)).done.catch(() => {});
      await until(() => stock(his, 'GB') === 7900, 'the move in the other browser: the server has it');
      const again = await world.reopen(nora);
      const after = look(again);
      await until(() => stock(after, 'GB') === 7900 && again.state === 'live', 'the same on the reloaded screen');
      await quiet();
      for (const screen of [after, his]) assert.deepEqual([stock(screen, 'GB'), stock(screen, 'DE')], [7900, 8100]);
    });

    it('finds things by the words in them', async () => {
      const { nora } = await two();
      const hits = await nora.find('kingdom');
      assert.deepEqual(hits.map(({ type, id, title }) => ({ type, id, title })), [{ type: 'market', id: 'GB', title: 'United Kingdom' }]);
      assert.deepEqual(await nora.find('nowhere at all'), []);
    });

    it('is silent to those who have stopped listening', async () => {
      const { nora, hers } = await two();
      const other = look(nora);
      other.stop();
      const before = other.seen.length;
      await nora.commit(move('DE', 'GB', 1700)).done;
      assert.equal(other.seen.length, before);
      assert.equal(stock(hers, 'GB'), 7900);
    });
  });
}
