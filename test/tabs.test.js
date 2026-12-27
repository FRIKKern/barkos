import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { again, comeIn, lend, until } from './help/lent.js';
import { dice, sameNames } from './help/dice.js';
import { World } from './help/writers.js';
import { Pen } from './stand-in/pen.js';

/** One person with the page in two tabs. Both can be gone in the same moment, each with something on its way. */

const HOME = { 'nora 1': /stand$|heading$/, 'nora 2': /what$|why$/, 'mateo 1': /^lead$/ };

/**
 * Every letter is written once. It stands in the end, and when each of them keeps to their own lines it stands once, and nobody is asked.
 * @param {number} seed @param {{ isApart: boolean }} how @param {{ tick(ms: number): void }} timers
 */
async function season(seed, { isApart }, timers) {
  const roll = dice(seed);
  sameNames(seed);
  const world = new World().twoTabs();
  let used = 0;
  let gone = 0;
  for (let i = 0; i < 50; i++) {
    const writer = world.writers[roll(3)];
    if (!writer.paper) writer.mend();
    const { paper } = writer;
    const mine = paper?.shown().filter(({ id }) => id !== 'title' && (!isApart || HOME[`${writer.name} ${writer.tab}`].test(id))) ?? [];
    if (mine.length) {
      const one = mine[roll(mine.length)];
      const at = roll(3) ? one.text.length : [...one.text].slice(0, roll([...one.text].length + 1)).join('').length;
      const put = String.fromCodePoint(0x4e00 + used++);
      writer.does(true, () => paper.write(one, one.text.slice(0, at) + put + one.text.slice(at)), { para: one, offset: at + 1 });
    }
    if (roll(2)) await world.run(50 * (1 + roll(10)), timers);
    const what = roll(20);
    if (what === 0) for (const one of [world.nora, world.noras]) one.line.losing = roll(2); // it is saved, and nobody is told
    if (what === 1) for (const one of [world.nora, world.noras]) one.cut();
    if (what === 2) writer.reload();
    if (what === 3) world.mateo.cut();
    if (what === 5 || what === 6) for (const one of world.writers) one.line.slow = 400 * roll(3);
    if (what > 16) for (const one of world.writers) one.mend();
    if (what === 4) {
      // the browser goes with both, and one of them is opened first
      gone += 1;
      const both = roll(2) ? [world.nora, world.noras] : [world.noras, world.nora];
      for (const one of both) one.goes();
      for (const one of both) (one.load(), await world.run(50 * roll(8), timers));
    }
    if (!isApart || (what !== 2 && what !== 4)) continue;
    // whichever opens first takes over what the others had written, and is given time to save it before anybody writes in those lines
    for (const one of world.writers) one.mend();
    await world.run(3000, timers);
  }
  for (const one of world.writers) (Object.assign(one.line, { losing: 0, slow: 0 }), one.mend());
  for (let i = 0; i < 12; i++) await world.run(1000, timers);
  const [first, ...others] = world.writers.map((one) => one.texts());
  for (const other of others) assert.deepEqual(other, first, `${seed}: the screens differ`);
  const all = first.join('\n');
  for (let i = 0; i < used; i++) {
    const letter = String.fromCodePoint(0x4e00 + i);
    const times = all.split(letter).length - 1;
    assert.ok(isApart ? times === 1 : times, `${seed}: letter ${i} (${letter}) stands ${times} times\n${all}`);
  }
  if (isApart) assert.deepEqual(world.writers.flatMap(({ asked }) => asked), [], `${seed}: somebody is asked`);
  return { used, gone };
}

for (const [name, isApart] of [
  ['in lines of her own in each: nothing is lost, nothing stands twice, and nobody is asked', true],
  ['in the same lines too: nothing is lost', false],
])
  test(`Nora writes in two tabs, and now and then the whole browser goes, ${name}: 80 seasons`, async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
      let gone = 0;
      for (let seed = 1; seed <= 80; seed++) gone += (await season(seed, { isApart }, mock.timers)).gone;
      assert.ok(gone > 80, `the browser only went ${gone} times, so this says little`);
    } finally {
      mock.timers.reset();
    }
  });

/** @param {(world: any, run: (ms: number) => Promise<void>, line: (writer: any) => any) => Promise<void>} act */
const withTabs = async (act) => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const world = new World().twoTabs();
    await act(world, (ms) => world.run(ms, mock.timers), (writer) => writer.paper.paras.get('launch-stand'));
  } finally {
    mock.timers.reset();
  }
};
/** Written at the end of a line. */
const add = (writer, one, words) => writer.does(true, () => writer.paper.write(one, one.text + words), { para: one, offset: one.text.length + words.length });
const stands = (world, words) => world.writers.map((writer) => writer.texts().join('\n').split(words).length - 1);

for (const [isOld, isHisFirst] of [[false, false], [false, true], [true, false], [true, true]])
test(`she opens a second tab while the first is saving, and goes on in the same line${isOld ? ', which was saved before' : ''}: what he writes there ${isHisFirst ? 'before' : 'after'} her stands`, () =>
  withTabs(async (world, run, line) => {
    const { nora, noras, mateo } = world;
    if (isOld) add(mateo, line(mateo), ' Before.');
    await run(1500);
    nora.line.slow = 4000;
    add(nora, line(nora), ' First tab.');
    await run(600); // it is on its way, and will be for a while
    noras.slow = 3000;
    noras.reload();
    for (const [writer, words] of isHisFirst ? [[mateo, ' His.'], [noras, ' Second tab.']] : [[noras, ' Second tab.'], [mateo, ' His.']]) {
      add(writer, line(writer), words);
      await run(600);
    }
    for (const one of [nora, noras]) one.line.slow = 0;
    await run(9000);
    for (const words of [' First tab.', ' His.', ' Second tab.']) assert.ok(stands(world, words).every(Boolean), `${words} ${stands(world, words)}`);
  }));

test('she has written the same in both tabs, and the one that was saving it is refused and gone: it still stands in the other', () =>
  withTabs(async (world, run, line) => {
    const { nora, noras, mateo } = world;
    noras.cut();
    add(noras, line(noras), ' Yes.');
    nora.line.slow = 4000;
    add(nora, line(nora), ' Yes.');
    await run(600);
    Object.assign(noras, { slow: 3000, hasNet: true });
    noras.reload(); // now it knows what the first tab has on its way
    add(mateo, line(mateo), ' His.');
    await run(600);
    nora.goes();
    await run(9000);
    for (const writer of [noras, mateo]) for (const words of [' Yes.', ' His.']) assert.ok(writer.texts().join().includes(words), words);
  }));

test('both tabs have something unsaved in the same line, and both go: it is one line, with both', () =>
  withTabs(async (world, run, line) => {
    const { nora, noras } = world;
    for (const one of [nora, noras]) one.cut();
    nora.does(true, () => nora.paper.write(line(nora), `Look: ${line(nora).text}`));
    noras.does(true, () => noras.paper.write(line(noras), `${line(noras).text} Yes.`));
    await run(300);
    for (const one of [nora, noras]) one.goes();
    for (const one of [nora, noras]) (one.load(), one.mend());
    await run(3000);
    assert.deepEqual(stands(world, 'Look: The content says stand here. Yes.'), [1, 1, 1]);
    assert.deepEqual(stands(world, 'stand here'), [1, 1, 1]);
  }));

for (const [what, takes] of Object.entries({
  'joins a line to the one above': (paper, above, line) => paper.replace({ para: above, offset: above.text.length }, { para: line, offset: 0 }, ['']),
  'writes over a choice that covers a line': (paper, above, line) => paper.replace({ para: above, offset: above.text.length }, { para: line, offset: line.text.length }, [' Never mind.']),
}))
  for (const isTakenFirst of [true, false])
    test(`without a net she ${what} in one tab, and writes in it in the other. Both go${isTakenFirst ? '' : ', the other way round'}: what she wrote stands for everybody`, () =>
      withTabs(async (world, run) => {
        const { nora, noras } = world;
        const above = nora.paper.shown().at(-1);
        nora.does(false, () => nora.paper.replace({ para: above, offset: above.text.length }, { para: above, offset: above.text.length }, ['', 'Call the factory.']));
        await run(1500);
        const last = (writer) => writer.paper.shown().at(-1);
        assert.ok([...world.writers].every((writer) => last(writer).text === 'Call the factory.'), 'everybody has the line');
        const [one, other] = isTakenFirst ? [nora, noras] : [noras, nora];
        for (const tab of [one, other]) tab.cut();
        one.does(false, () => takes(one.paper, one.paper.shown().at(-2), last(one)));
        add(other, last(other), ' Ask for Ingrid.');
        await run(300);
        for (const tab of [nora, noras]) tab.goes();
        for (const tab of [nora, noras]) (tab.load(), tab.mend());
        await run(3000);
        assert.deepEqual(stands(world, 'Call the factory. Ask for Ingrid.'), [1, 1, 1]);
      }));

test('without a net she takes a line away in one tab, and writes in it and then takes it away in the other: it stays away', () =>
  withTabs(async (world, run) => {
    const { nora, noras } = world;
    const above = nora.paper.shown().at(-1);
    nora.does(false, () => nora.paper.replace({ para: above, offset: above.text.length }, { para: above, offset: above.text.length }, ['', 'Call the factory.']));
    await run(1500);
    for (const tab of [nora, noras]) tab.cut();
    const takeAway = (tab) => tab.does(false, () => (tab.paper.remove(tab.paper.shown().at(-1)), tab.paper.changed()));
    takeAway(nora);
    add(noras, noras.paper.shown().at(-1), ' Today.');
    takeAway(noras);
    await run(300);
    for (const tab of [nora, noras]) tab.goes();
    for (const tab of [nora, noras]) (tab.load(), tab.mend());
    await run(3000);
    assert.deepEqual(stands(world, 'Call the factory.'), [0, 0, 0]);
  }));

test('on Barkpark: two tabs die with a save each on its way, and she had written a little more in both', async () => {
  const sit = (b) => Object.assign(b, { pen: new Pen(b) });
  const page = (b) => b.all('.col [data-para]').map((one) => b.pen.text(one));
  const barkpark = await lend();
  const one = sit(await comeIn(barkpark, 'nora', { address: '#write' }));
  const other = sit(await comeIn(barkpark, 'nora', { address: '#write', kept: { ...one.kept, session: undefined } }));
  one.net.dead = other.net.dead = true;
  one.pen.at('Nora recommends').type(' Alone');
  other.pen.at('Kelvin Two ships').type(' Second');
  for (const b of [one, other]) await until(b, () => b.store.waiting.length, 'it is sending');
  one.pen.type(' more');
  other.pen.type(' extra');
  for (const b of [one, other]) (b.store.close(), b.window.navigator.locks.goes());
  one.net.dead = false;
  const later = sit(await again(barkpark, one));
  const says = (words) => page(later).filter((text) => text.includes(words)).length;
  await until(later, () => later.text('.win.document .sub') === 'Saved', 'it is all saved');
  assert.deepEqual([says(' Alone more'), says(' Second extra'), later.has('.choice')], [1, 1, false]);
});
