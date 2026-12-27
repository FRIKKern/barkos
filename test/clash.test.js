import assert from 'node:assert/strict';
import { test } from 'node:test';
import { page, passage, two } from './help/pages.js';

/** Both have written in the same words. What each of them can take back afterwards is their own, whatever words the other has used. */

const closed = () => [passage('n0', 8001000, 'The factory is closed.')];
const [HERS, HIS] = [' I think we should wait until March.', ' I think we should tell the customers now.'];
const asked = (...people) => people.find((b) => b.has('.choice'));

test('one ⌘Z after a clash takes back my words, and the paragraph they had been given, and the other’s sentence stands whole', async () => {
  for (const isHersFirst of [true, false]) {
    const { nora, mateo, run } = await two(closed());
    const write = [() => nora.pen.at('The factory').type(HERS), () => mateo.pen.at('The factory').type(HIS)];
    for (const go of isHersFirst ? write : write.reverse()) go();
    await run(2500);
    const me = asked(nora, mateo);
    const other = me === nora ? mateo : nora;
    const theirs = `The factory is closed.${me === nora ? HIS : HERS}`;
    me.pen.undo();
    await run(2500);
    for (const b of [me, other]) assert.deepEqual(page(b).slice(7), [theirs], 'theirs, once and whole');
    assert.equal(me.has('.choice'), false, 'and there is nothing to choose between any more');
    assert.ok(me.pen.block(me.pen.selection.focusNode), 'the caret stands in a paragraph');
    me.pen.redo();
    await run(2500);
    for (const b of [me, other]) assert.equal(page(b).filter((text) => text.startsWith('The factory is closed. I think')).length, 2, 'done again, both versions are there again');
    other.pen.undo();
    await run(2500);
    assert.ok(page(me).includes(`The factory is closed.${me === nora ? HERS : HIS}`), 'and what the other takes back is their own');
    assert.equal(page(me).some((text) => text.includes(me === nora ? 'customers now' : 'until March')), false);
  }
});

test('the same in the lead, and after “Keep both”', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Kelvin Two ships').type(' It is a plan for the spring.');
  mateo.pen.at('Kelvin Two ships').type(' It is a plan for the board.');
  await run(2500);
  const me = asked(nora, mateo);
  const theirs = me === nora ? 'board' : 'spring';
  me.click(me.button(/^Keep both/, '.choice button'));
  await run(1000);
  me.pen.undo();
  await run(2500);
  for (const b of [nora, mateo]) {
    assert.equal(page(b).filter((text) => text.startsWith('Kelvin Two ships')).length, 1);
    assert.ok(page(b)[1].endsWith(` It is a plan for the ${theirs}.`), page(b)[1]);
  }
});

test('“Keep mine”, and then ⌘Z twice: first theirs is back, and then mine is gone', async () => {
  const { nora, mateo, run } = await two(closed());
  nora.pen.at('The factory').type(HERS);
  mateo.pen.at('The factory').type(HIS);
  await run(2500);
  const me = asked(nora, mateo);
  const [mine, theirs] = me === nora ? [HERS, HIS] : [HIS, HERS];
  me.click(me.button(/^Keep mine/, '.choice button'));
  await run(1500);
  assert.deepEqual(page(me).slice(7), [`The factory is closed.${mine}`]);
  me.pen.undo();
  await run(1500);
  assert.deepEqual(page(me).slice(7), [`The factory is closed.${mine}`, `The factory is closed.${theirs}`]);
  me.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [`The factory is closed.${theirs}`]);
});

test('without any clash: he writes much the same before what I wrote, or after it, and mine goes whole', async () => {
  for (const offset of [22, undefined]) {
    const { nora, mateo, run } = await two(closed());
    nora.pen.at('The factory').type(' We should wait.');
    await run(1500);
    mateo.pen.at('The factory', offset).type(' We should call them.');
    await run(1500);
    nora.pen.undo();
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['The factory is closed. We should call them.']);
  }
});

test('what somebody else has changed the words of is ours together: ⌘Z leaves it, and takes back what I did before', async () => {
  const { nora, mateo, run } = await two([...closed(), passage('n1', 8002000, 'Another line.')]);
  nora.pen.at('Another line').type(' First.');
  await run(1500);
  nora.pen.at('The factory').type(' We should wait until March.');
  await run(1500);
  mateo.pen.choose(['The factory', 33], ['The factory', 37]).type('call');
  await run(1500);
  const shared = 'The factory is closed. We should call until March.';
  assert.equal(page(nora).at(-2), shared);
  const says = () => nora.text('.win.document .sub');
  nora.pen.undo();
  await run(1500);
  assert.equal(says(), 'Mateo has changed this too, so it stays');
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [shared, 'Another line. First.'], 'the first press takes nothing back');
  nora.pen.undo();
  await run(1500);
  assert.equal(says(), 'Saved');
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [shared, 'Another line.']);
  assert.equal(nora.pen.where, 'Another line.|', 'and that is where the caret is');
  nora.pen.undo();
  assert.equal(says(), 'Saved', 'said once');
});

test('⌘Z takes back a sentence at a time, however fast they were written', async () => {
  const { nora } = await two(closed());
  nora.pen.at('The factory').type(' We should wait. Or call them!');
  nora.pen.undo();
  assert.equal(page(nora).at(-1).trimEnd(), 'The factory is closed. We should wait.');
  nora.pen.undo();
  assert.equal(page(nora).at(-1), 'The factory is closed.');
  nora.pen.redo().redo();
  assert.equal(page(nora).at(-1), 'The factory is closed. We should wait. Or call them!');
});

test('with nothing older to take back, it still says why, and is quiet again when I write', async () => {
  const { nora, mateo, run } = await two(closed());
  const says = () => nora.text('.win.document .sub');
  nora.pen.at('The factory').type(' We should wait.');
  await run(1500);
  mateo.pen.choose(['The factory', 33], ['The factory', 37]).type('call');
  await run(1500);
  nora.pen.undo();
  assert.equal(says(), 'Mateo has changed this too, so it stays');
  nora.pen.at('The factory').type('!');
  assert.equal(says(), 'Saving');
});

test('he adds words in the middle of mine: mine go, and his stand', async () => {
  const { nora, mateo, run } = await two(closed());
  nora.pen.at('The factory').type(' We should wait.');
  await run(1500);
  mateo.pen.at('The factory', 32).type(' (he says)');
  await run(1500);
  assert.equal(page(nora).at(-1), 'The factory is closed. We should (he says) wait.');
  nora.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'The factory is closed. (he says)');
});

test('both write exactly the same: it stands once, and whoever has heard that the other wrote it too can’t take it back alone', async () => {
  const { nora, mateo, run } = await two(closed());
  nora.pen.at('The factory').type(' Yes.');
  await run(300);
  mateo.pen.at('The factory').type(' Yes.'); // hers comes before his is saved
  await run(2500);
  mateo.pen.undo();
  await run(1500);
  assert.equal(mateo.text('.win.document .sub'), 'Nora wrote this too, so it stays');
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['The factory is closed. Yes.']);
});

test('he takes back his words in a sentence I have unsaved words in: his go, and mine stand', async () => {
  const { nora, mateo, run } = await two();
  mateo.pen.at('Nora recommends', 0).type('Mateo was here. ');
  await run(1500);
  nora.pen.at('Nora recommends').type(' Hers.');
  mateo.pen.undo();
  await run(2500);
  for (const b of [nora, mateo]) assert.match(page(b).at(-1), /^Nora recommends .* Hers\.$/);
});

test('both take away the same word, and one of them takes it back: it stands there once', async () => {
  const { nora, mateo, run } = await two(closed());
  for (const b of [nora, mateo]) b.pen.choose(['The factory', 14], ['The factory', 21]).erase();
  await run(2500);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'The factory is.');
  nora.pen.undo();
  await run(1500);
  mateo.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'The factory is closed.');
});

test('the same with the whole headline: it is there again, and the other’s ⌘Z has nothing left to do', async () => {
  const { nora, mateo, run } = await two();
  const before = page(nora);
  for (const b of [nora, mateo]) b.pen.choose(['Kelvin Two ships', before[1].length], ['Where we stand', 14]).erase();
  await run(2500);
  for (const b of [nora, mateo]) assert.equal(page(b).includes('Where we stand'), false);
  for (const b of [nora, mateo]) {
    b.pen.undo();
    await run(1500);
    for (const one of [nora, mateo]) assert.deepEqual(page(one), before);
  }
});

test('and if they both take it back in the same moment', async () => {
  const { nora, mateo, run } = await two([passage('n0', 8001000, 'The factory is closed. We should wait. Or not.')]);
  for (const b of [nora, mateo]) b.pen.choose(['The factory', 22], ['The factory', 38]).erase();
  await run(2500);
  nora.pen.at('The factory').type(' Hers.');
  for (const b of [nora, mateo]) b.pen.undo();
  nora.pen.undo();
  await run(2500);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'The factory is closed. We should wait. Or not.');
});

test('both write the same sentence, and one of them one more: it stands once, and nobody is asked', async () => {
  const { nora, mateo, run } = await two(closed());
  nora.pen.at('The factory').type(' We should wait. Until March.');
  mateo.pen.at('The factory').type(' We should wait.');
  await run(2500);
  for (const b of [nora, mateo]) assert.deepEqual([page(b).slice(7), b.has('.choice')], [['The factory is closed. We should wait. Until March.'], false]);
});

test('I split a line he has written in, or join it to the one above. ⌘Z and ⇧⌘Z move his words with it, and never take them away', async () => {
  const { nora, mateo, run } = await two([...closed(), passage('n1', 8002000, 'Another line.')]);
  mateo.pen.at('The factory').type(' He was there.');
  await run(1500);
  const lines = (b) => page(b).slice(7);
  const whole = ['The factory is closed. He was there.', 'Another line.'];
  for (const [cut, does] of [
    [['The factory is closed.', ' He was there.', 'Another line.'], () => nora.pen.at('The factory', 22).enter()],
    [['The factory is closed. He was there.Another line.'], () => nora.pen.at('Another line', 0).erase()],
  ]) {
    does();
    await run(1500);
    assert.deepEqual(lines(mateo), cut);
    for (const [turn, now] of [['undo', whole], ['redo', cut], ['undo', whole]]) {
      nora.pen[turn]();
      await run(1500);
      for (const b of [nora, mateo]) assert.deepEqual(lines(b), now, turn);
    }
  }
});

test('he writes in a line I made. ⌘Z takes my words out of it, and the line stays with his', async () => {
  const { nora, mateo, run } = await two(closed());
  nora.pen.at('The factory').enter().type('It opens in May.');
  await run(1500);
  mateo.pen.at('It opens').type(' Ask the guard.');
  await run(1500);
  for (let n = 0; n < 3; n++) {
    nora.pen.undo();
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['The factory is closed.', ' Ask the guard.'], `after ${n + 1}`);
  }
});

test('I join a line to the one above and take it back, and he writes in it. ⇧⌘Z leaves it with his words, and says why', async () => {
  const { nora, mateo, run } = await two([...closed(), passage('n1', 8002000, 'Another line.')]);
  nora.pen.at('Another line', 0).erase();
  nora.pen.undo();
  await run(1500);
  mateo.pen.at('Another line').type(' Ask the guard.');
  await run(1500);
  const whole = ['The factory is closed.', 'Another line. Ask the guard.'];
  for (let n = 0; n < 2; n++) {
    nora.pen.redo();
    if (!n) assert.equal(nora.text('.win.document .sub'), 'Mateo has changed this too, so it stays');
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), whole);
  }
});

test('I split a line, he takes the first half away, and ⌘Z doesn’t take the second half with it', async () => {
  const { nora, mateo, run } = await two([passage('n0', 8001000, 'The factory is closed. He was there.')]);
  nora.pen.at('The factory', 22).enter();
  await run(1500);
  mateo.pen.thrice('The factory').erase();
  if (page(mateo).includes('')) mateo.pen.erase();
  await run(1500);
  assert.deepEqual(page(mateo).slice(7), [' He was there.']);
  nora.pen.undo();
  await run(1500);
  assert.equal(nora.text('.win.document .sub'), 'Mateo has changed this too, so it stays');
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [' He was there.']);
});

test('what I did in the line before we clashed is still mine there: ⌘Z takes it back once, or brings it back once, and never his', async () => {
  for (const isTaken of [false, true]) {
    const { nora, mateo, run } = await two([passage('n0', 8001000, 'The factory is closed. We should wait. Or not.')]);
    for (const b of [nora, mateo]) {
      // each of them has done something here that is saved
      if (isTaken) b.pen.choose(['The factory', b === nora ? 22 : 7], ['The factory', b === nora ? 38 : 7]);
      if (isTaken && b === nora) b.pen.erase();
      if (!isTaken) b.pen.at('The factory', b === nora ? 22 : 0).type(b === nora ? ' Hers.' : 'His. ');
      await run(1500);
    }
    const before = page(nora).at(-1);
    mateo.pen.at(before.slice(0, 11)).type(HIS);
    await run(100); // his is saved first, so she is the one who is asked
    nora.pen.at(before.slice(0, 11)).type(HERS);
    await run(2500);
    const me = asked(nora);
    const theirs = HIS;
    me.pen.undo();
    await run(1500);
    assert.deepEqual(page(me).slice(7), [`${before}${theirs}`], 'first what we clashed over');
    me.pen.undo();
    await run(1500);
    const now = isTaken ? 'The factory is closed. We should wait. Or not.' : before.replace(' Hers.', '');
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [`${now}${theirs}`], 'and then what I did before');
  }
});

test('what I took away comes back whole, and not in the middle of what he has written there since', async () => {
  const { nora, mateo, run } = await two([passage('n0', 8001000, 'The factory is closed. We should wait. Or not.')]);
  nora.pen.choose(['The factory', 22], ['The factory', 38]).erase();
  await run(1500);
  mateo.pen.choose(['The factory', 15], ['The factory', 26]).type('shut, or ');
  await run(1500);
  assert.equal(page(nora).at(-1), 'The factory is shut, or not.');
  nora.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'The factory is shut, or not. We should wait.');
});

test('I write in a line and then take it away, while he is writing in it: his comes back and I am asked, and mine doesn’t', async () => {
  const { nora, mateo, run } = await two(closed());
  mateo.pen.at('The factory').type(HIS);
  await run(100);
  nora.pen.at('The factory').type(' Never mind.').choose(['The factory', 0], ['The factory', 34]).erase().erase();
  assert.equal(page(nora).length, 7, 'the line is gone');
  await run(2500);
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [`The factory is closed.${HIS}`]);
  assert.equal(nora.text('.choice span'), 'Mateo wrote in this while you took it away');
});

test('⌘Z while the save is on its way: what I took back is gone for everybody, and his stands', async () => {
  for (const ms of [0, 100, 400, 450, 600, 1100]) {
    const { nora, mateo, run } = await two(closed());
    mateo.pen.at('The factory', 0).type('Look: ');
    nora.pen.at('The factory').type(' We should wait.');
    await run(ms);
    nora.pen.undo();
    await run(2500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['Look: The factory is closed.'], `${ms} ms`);
    nora.pen.redo();
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), ['Look: The factory is closed. We should wait.'], `done again, ${ms} ms`);
  }
});

test('after each of the buttons ⌘Z brings back what was chosen away, and then takes back mine, and never his', async () => {
  for (const keep of [/^Keep both/, /^Keep mine/, /^Keep theirs/]) {
    const { nora, mateo, run } = await two(closed());
    nora.pen.at('The factory').type(HERS);
    mateo.pen.at('The factory').type(HIS);
    await run(2500);
    const me = asked(nora, mateo);
    const both = page(me).slice(7);
    const theirs = `The factory is closed.${me === nora ? HIS : HERS}`;
    me.click(me.button(keep, '.choice button'));
    await run(1500);
    const chosen = page(me).slice(7);
    if (chosen.length < 2) {
      me.pen.undo();
      await run(1500);
      for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), both, `${keep}`);
    }
    me.pen.undo();
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), [theirs], `${keep}`);
    while (me.pen.redo() && page(me).slice(7).join() !== chosen.join()) assert.ok(page(me).slice(7).length <= 2);
    await run(1500);
    for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(7), chosen, `${keep}, done again`);
  }
});
