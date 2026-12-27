// A thing is taken back once, whoever takes it back and from however many windows. A part of the contract, in a file of
// its own.

import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { look, move, put, quiet, refusal, stock, until, write } from './looking.js';

/** @param {string} name @param {() => Promise<import('./contract.js').World>} makeWorld */
export function takenBackOnce(name, makeWorld) {
  describe(`${name}: a thing is taken back once`, () => {
    let world;
    afterEach(async () => { await world?.end(); world = null; });

    /** Nora has moved units, and everybody's windows show it. */
    async function moved(...people) {
      world = await makeWorld();
      const nora = await world.open('nora');
      const others = [];
      for (const person of people) others.push(await world.open(person));
      const screens = [nora, ...others].map((store) => look(store));
      await until(() => screens.every((screen) => screen.value?.length === 3), 'the content');
      const commit = nora.commit(move('DE', 'GB', 1700));
      await commit.done;
      await until(() => screens.every((screen) => stock(screen, 'GB') === 7900), 'the move in every window');
      return { nora, others, screens, commit };
    }
    const shown = (screens, units) => screens.every((screen) => stock(screen, 'GB') === units && stock(screen, 'DE') === 16000 - units);
    /** Never further back than to where it began, not even for a moment. */
    const never = (screens) => {
      for (const { seen } of screens) for (const { value } of seen) if (value) assert.ok(value.find(({ id }) => id === 'GB').stock >= 6200, 'it was taken back twice on a screen');
    };

    it('from two windows of one person at the same time', async () => {
      const { nora, others: [other], screens } = await moved('nora');
      await Promise.all([nora.undo().done, other.undo().done]);
      await until(() => shown(screens, 6200), 'the units as they were');
      await quiet();
      assert.ok(shown(screens, 6200));
      never(screens);
      assert.deepEqual([nora.undo(), other.undo()], [null, null], 'and there is nothing more to take back');
    });

    it('also when one of the windows had no net, and tells nobody that something went wrong', async () => {
      const { nora, others: [other], screens } = await moved('nora');
      world.cut(other);
      const late = other.undo();
      await nora.undo().done;
      world.mend(other);
      await late.done;
      await until(() => shown(screens, 6200) && other.state === 'live', 'the units as they were');
      await quiet();
      assert.ok(shown(screens, 6200));
      never(screens);
    });

    it('by two people', async () => {
      const { nora, others: [mateo], screens, commit } = await moved('mateo');
      const list = look(mateo, { type: 'change' });
      await Promise.all([commit.undo().done, mateo.undo(commit.id).done]);
      await until(() => shown(screens, 6200), 'the units as they were');
      await quiet();
      assert.ok(shown(screens, 6200));
      never(screens);
      assert.equal(list.value.filter(({ undoes }) => undoes === commit.id).length, 1, 'one of them did it');
      assert.ok(nora.me);
    });

    it('words too, and what somebody writes afterwards is not in the way', async () => {
      const { nora, others: [mateo] } = await moved('mateo');
      const words = write(nora, 'ES', 'Wait');
      await words.done;
      const his = look(mateo, { type: 'change' });
      await until(() => his.value.length === 2, "Nora's words");
      world.cut(mateo);
      const late = mateo.undo(words.id);
      await words.undo().done;
      await write(nora, 'ES', 'Four days later').done;
      world.mend(mateo);
      await late.done;
      const spain = look(mateo, { type: 'market', id: 'ES' });
      await until(() => spain.value.note === 'Four days later', 'the newest words');
    });

    it('when the same button is pressed twice', async () => {
      const { screens, commit } = await moved();
      const [first, second] = [commit.undo(), commit.undo()];
      assert.ok(shown(screens, 6200));
      assert.equal(first.id, second.id);
      await Promise.all([first.done, second.done]);
      await commit.undo().done;
      await quiet();
      assert.ok(shown(screens, 6200));
      never(screens);
    });

    it('when the page is reloaded before the answer has come', async () => {
      const { nora, others: [mateo], screens: [, his] } = await moved('mateo');
      world.loseAnswer(nora);
      nora.undo().done.catch(() => {});
      await until(() => stock(his, 'GB') === 6200, 'the undo in the other browser: the server has it');
      const again = await world.reopen(nora);
      const after = look(again);
      await until(() => stock(after, 'GB') === 6200 && again.state === 'live', 'the same after the reload');
      await quiet();
      assert.ok(shown([after, his], 6200));
      assert.ok(mateo.me);
    });

    it('when the page is reloaded before it was sent, and another window has done it meanwhile', async () => {
      const { nora, others: [other], screens: [, screen] } = await moved('nora');
      world.cut(nora);
      nora.undo().done.catch(() => {});
      await other.undo().done;
      const again = await world.reopen(nora);
      const [after, refused] = [look(again), []];
      again.refused((list) => refused.push(...list));
      world.mend(again);
      await until(() => stock(after, 'GB') === 6200 && again.state === 'live', 'the units as they were');
      await quiet();
      assert.ok(shown([after, screen], 6200));
      assert.deepEqual(refused, []);
    });

    /** Nora writes a number without a net, and Mateo writes another one meanwhile. */
    async function met(does) {
      const { nora, others: [mateo] } = await moved('mateo');
      world.cut(nora);
      const commit = put(nora, 'GB', { week: 5 });
      const undone = does(commit);
      for (const { done } of [commit, ...undone]) done.catch(() => {});
      await put(mateo, 'GB', { week: 7 }).done;
      const his = look(mateo);
      const weeks = (...screens) => screens.map((screen) => screen.value.find(({ id }) => id === 'GB').week);
      return { nora, mateo, his, commit, undone, weeks };
    }

    it('and nobody is asked about something that was taken back before it was sent', async () => {
      const { nora, his, weeks } = await met((commit) => [commit.undo()]);
      const again = await world.reopen(nora);
      const [hers, refused] = [look(again), []];
      again.refused((list) => refused.push(...list));
      world.mend(again);
      await until(() => hers.value && again.state === 'live', 'the content, and nothing that waits');
      await quiet();
      assert.deepEqual(refused, []);
      assert.deepEqual(weeks(hers, his), [7, 7], "Mateo's number stands");
      assert.equal((await world.reopen(again)).state, 'live', 'and nothing is left for the next reload');
    });

    it('also in the same window, where both end quietly', async () => {
      const { nora, his, commit, undone: [undo], weeks } = await met((commit) => [commit.undo()]);
      const hers = look(nora);
      world.mend(nora);
      await Promise.all([commit.done, undo.done]);
      const from = hers.seen.length;
      await until(() => nora.state === 'live', 'nothing that waits');
      assert.deepEqual(weeks(hers, his), [7, 7]);
      await quiet();
      for (const { value } of hers.seen.slice(from)) assert.equal(value.find(({ id }) => id === 'GB').week, 7);
    });

    it('but what was taken back and then done again is asked about', async () => {
      const { nora, his, weeks } = await met((commit) => {
        const undo = commit.undo();
        return [undo, undo.undo()];
      });
      const again = await world.reopen(nora);
      const hers = look(again);
      let refused = [];
      again.refused((list) => (refused = list));
      world.mend(again);
      await until(() => refused.length && again.state === 'live', 'that it was refused');
      await quiet();
      assert.deepEqual(refused.map(({ undoes, lost }) => [undoes, lost]), [[null, [{ type: 'market', id: 'GB', field: 'week', mine: 5, theirs: 7 }]]]);
      assert.deepEqual(weeks(hers, his), [7, 7]);
    });

    it('and can be tried again after a no', async () => {
      const { nora, others: [mateo], screens, commit } = await moved('mateo');
      await mateo.commit(move('GB', 'ES', 7000)).done;
      await until(() => screens.every((screen) => stock(screen, 'GB') === 900), 'the units spent');
      const no = await refusal(commit.undo());
      assert.equal(no.code, 'invalid');
      await mateo.commit(move('ES', 'GB', 7000)).done;
      await until(() => stock(screens[0], 'GB') === 7900, 'the units back');
      await commit.undo().done;
      await until(() => shown(screens, 6200), 'the units as they were');
    });

    it('and can be tried again after a no that came when the page had been reloaded', async () => {
      const { nora, others: [mateo], commit } = await moved('mateo');
      world.cut(nora);
      nora.undo().done.catch(() => {});
      await mateo.commit(move('GB', 'ES', 7000)).done;
      const again = await world.reopen(nora);
      const screen = look(again);
      let refused;
      again.refused((list) => (refused = list));
      world.mend(again);
      await until(() => refused.length, 'that the undo was refused');
      assert.equal(refused[0].undoes, commit.id);
      await mateo.commit(move('ES', 'GB', 7000)).done;
      await until(() => stock(screen, 'GB') === 7900, 'the units back');
      await again.undo().done;
      assert.ok(shown([screen], 6200));
      assert.deepEqual(refused, [], 'and nothing is said any more of the first try');
    });
  });
}
