import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIXED } from '../src/apps/document/writing/places.js';
import { breath, long, page, passage, sit, two } from './help/pages.js';
import { Pen } from './stand-in/pen.js';

/** Two people write on the same page, and what a person would notice. That no letter is ever lost is in letters.test.js. */

test('what one writes, the other reads within a second, and it is beside the title how safe it is', async () => {
  const { nora, mateo, run } = await two();
  assert.equal(nora.text('.win.document .sub'), '', 'nothing has been written yet');
  nora.pen.at('Nora recommends').type(' And customers love it.');
  assert.equal(nora.text('.win.document .sub'), 'Saving');
  await run(950);
  assert.ok(page(mateo).some((text) => text.endsWith('a new date. And customers love it.')));
  await run(500);
  assert.equal(nora.text('.win.document .sub'), 'Saved');
  assert.equal(mateo.text('.win.document .sub'), '');
});

test('new lines keep coming from the others, faster than the page comes to rest: each is seen in its time, and doesn’t wait for the last', async () => {
  const { place, nora } = await two();
  for (let i = 0; i < 20; i++) {
    const { type, id, ...set } = passage(`line-${i}`, FIXED.lead + 1 + i, `Line ${i}.`);
    place.save({ id: `change-${i}`, label: 'Write', by: 'aiko', edits: [{ type, id, rev: '0', set }], knows: [], undoes: null });
    nora.run(40);
  }
  const first = nora.all('.col [data-para]').find((one) => nora.pen.text(one) === 'Line 0.');
  assert.ok(nora.light(first) > 0.9, `${nora.light(first)} after 800 ms`);
});

test('a new line, a changed one and one that is taken away all stand for both, also for whoever comes later', async () => {
  const { place, nora, mateo, run } = await two();
  nora.pen.at('Nora recommends').enter().type('First we ask the factory.').enter().type('Then we tell everybody.');
  assert.equal(nora.pen.where, 'Then we tell everybody.|');
  await run(1500);
  assert.deepEqual(page(mateo).slice(-2), ['First we ask the factory.', 'Then we tell everybody.']);
  mateo.pen.choose(['First we ask', 0], ['First we ask', 25]).erase().erase();
  await run(1500);
  mateo.pen.at('Then we', 5).type('all ');
  await run(1500);
  const later = await sit(place, 'aiko', 'Aiko Mori');
  for (const b of [nora, mateo, later]) assert.deepEqual(page(b).slice(-2), [page(nora).at(-2), 'Then all we tell everybody.']);
  assert.match(page(later).at(-2), /^Nora recommends/);
});

test('others’ words come in without moving my caret, what I have chosen, or the line I am on', async () => {
  const { nora, mateo, run } = await two(long);
  const box = nora.one('.page');
  nora.pen.at('Note 12 is', 7);
  box.scrollTop = 600;
  const { line } = nora.pen;
  mateo.pen.at('Note 3 is').type(' It was long ago, and there is much to say about it, so this becomes a whole line more, or two.').enter().type('And a new one.');
  await run(1500);
  assert.ok(page(nora).includes('And a new one.'));
  assert.equal(nora.pen.where, 'Note 12| is about something that somebody once wanted to remember.');
  assert.ok(Math.abs(nora.pen.line - line) < 1, `the line moved ${nora.pen.line - line} px`);
  const { placed } = nora.pen.selection;
  mateo.pen.at('Note 12 is', 0).type('Mateo: ');
  await run(1500);
  assert.equal(nora.pen.where, 'Mateo: Note 12| is about something that somebody once wanted to remember.');
  assert.equal(nora.pen.selection.placed, placed, 'the browser kept it by itself, so the arrows still know their column');

  nora.pen.choose(['Note 12 is', 17], ['Note 12 is', 15]); // backwards
  mateo.pen.at('Note 12 is', 7).type('dear ');
  await run(1500);
  const { anchorOffset, focusOffset } = nora.pen.selection;
  assert.deepEqual([anchorOffset, focusOffset], [22, 20]);
});

test('the caret stands by the same letters in a sentence that is drawn anew, and above a line that is taken away', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 2));
  nora.pen.at('Eleven of fourteen', 9);
  mateo.pen.at('Eleven of fourteen', 0).type('Today: ');
  await run(1500);
  assert.match(nora.pen.where, /^Today: Eleven of\| fourteen/);
  nora.pen.type(' all');
  await run(1500);
  assert.ok(page(mateo).some((text) => text.startsWith('Today: Eleven of all fourteen')));
  nora.pen.at('Note 1 is', 3);
  mateo.pen.at('Note 0 is').erase();
  mateo.pen.choose(['Note 1 is', 0], ['Note 1 is', 64]).erase().erase();
  await run(1500);
  assert.match(nora.pen.where, /^Note 0 is .*remember\|$/);
});

test('while you only read further down, the page stays where it is', async () => {
  const { nora, mateo, run } = await two(long);
  const box = nora.one('.page');
  box.scrollTop = 700;
  const first = nora.all('.col [data-para]').find((one) => one.getBoundingClientRect().top > box.getBoundingClientRect().top);
  const seen = () => first.getBoundingClientRect().top;
  const before = seen();
  mateo.pen.at('Kelvin Two ships').enter().type('A line right at the top.');
  await run(1500);
  assert.ok(page(nora).includes('A line right at the top.'));
  assert.ok(Math.abs(seen() - before) < 1, `it moved ${seen() - before} px`);

  nora.pen.at('Where we stand'); // she has written up there, and scrolled down to read
  box.scrollTop = 700;
  const now = seen();
  mateo.pen.at('Note 0 is').enter().type('A line between where she wrote and where she reads.');
  await run(1500);
  assert.ok(Math.abs(seen() - now) < 1, `it moved ${seen() - now} px`);
});

test('both change the same words: mine go on where I write, theirs stand under it, and I choose', async () => {
  for (const [choice, left] of [[/^Keep both$/, 2], [/^Keep mine$/, 1], [/^Keep theirs$/, 1]]) {
    const { nora, mateo, run } = await two(long.slice(0, 2));
    nora.pen.at('Note 0 is').type(' says Nora');
    mateo.pen.at('Note 0 is').type(' says Mateo');
    const wrote = new Map([nora, mateo].map((b) => [b, b.pen.block(b.pen.selection.focusNode)]));
    await run(2500);
    const [asked, other] = nora.has('.choice') ? [nora, mateo] : [mateo, nora];
    const [mine, theirs] = asked === nora ? ['Nora', 'Mateo'] : ['Mateo', 'Nora'];
    assert.equal(other.has('.choice'), false, 'one of them is asked');
    assert.equal(asked.pen.block(asked.pen.selection.focusNode), wrote.get(asked), 'the lines I write in haven’t been drawn anew');
    const at = page(asked).findIndex((text) => text.endsWith(`says ${mine}`));
    assert.ok(page(asked)[at + 1].endsWith(`says ${theirs}`));
    assert.match(asked.pen.where, new RegExp(`says ${mine}\\|$`));
    assert.match(asked.text('.choice'), new RegExp(`^${theirs} wrote this at the same time as you`));
    assert.deepEqual(page(asked), page(other), 'and both versions are safe already');
    asked.pen.type('!');
    asked.click(asked.button(choice, '.choice button'));
    await run(1500);
    assert.equal(asked.has('.choice'), false);
    for (const b of [asked, other]) assert.equal(page(b).filter((text) => text.startsWith('Note 0 is')).length, left);
    const stands = page(asked).filter((text) => text.startsWith('Note 0 is')).join();
    assert.equal(stands.includes(mine), !/theirs/.test(String(choice)));
    assert.equal(stands.includes(`says ${theirs}`), !/mine/.test(String(choice)));
    assert.deepEqual(page(asked), page(other));
    asked.pen.undo();
    await run(1500);
    assert.equal(page(other).filter((text) => text.startsWith('Note 0 is')).length, 2, 'and even that can be taken back');
  }
});

test('⌘Z in the text takes back my own words and never theirs; on the desk it never takes back words', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Nora recommends').type(' Hers.');
  mateo.pen.at('Kelvin Two ships', 0).type('His. ');
  await run(1500);
  nora.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) {
    assert.ok(page(b).some((text) => text.startsWith('His. Kelvin')));
    assert.equal(page(b).some((text) => text.includes('Hers.')), false);
  }
  nora.pen.undo();
  nora.pen.redo();
  await run(1500);
  assert.ok(page(mateo).some((text) => text.endsWith('Hers.')));

  nora.click(nora.button(/^Move 1,700/, '.decide button'));
  nora.document.activeElement.blur();
  nora.pen.at('Hers.').type(' More.');
  await run(1500);
  nora.document.activeElement.blur();
  nora.command('z');
  await run(1500);
  assert.match(mateo.text('.decide'), /Move 1,700 units/, 'the move is taken back');
  assert.ok(page(mateo).some((text) => text.endsWith('Hers. More.')), 'and the words stand');
});

test('letters put together of several keys are never disturbed, whatever comes in', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Nora recommends');
  mateo.pen.at('Nora recommends', 0).type('From Mateo: ');
  mateo.pen.at('Kelvin Two ships').enter().type('And a new line.');
  nora.pen.type(' caf').begins('´');
  await run(1500);
  assert.equal(page(nora).includes('And a new line.'), false, 'nothing is drawn under a letter that isn’t finished');
  nora.pen.begins('é').ends();
  assert.match(nora.pen.where, /^From Mateo: Nora recommends.* café\|$/, 'and then all of it at once');
  nora.pen.type(' ').compose(['k', 'か', 'かん', '漢字']);
  await run(2500);
  for (const b of [nora, mateo]) {
    assert.ok(page(b).some((text) => /^From Mateo: Nora recommends.* café 漢字$/.test(text)), page(b).join('\n'));
    assert.ok(page(b).includes('And a new line.'));
  }
});

test('what is pasted comes in as words, a paragraph for each line', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Nora recommends').enter().paste('One <b>bold</b> line\r\nand another', '<b>One</b>');
  nora.pen.type('!');
  await run(1500);
  assert.deepEqual(page(mateo).slice(-2), ['One <b>bold</b> line', 'and another!']);
  assert.equal(nora.pen.para('One <b>bold').innerHTML, 'One &lt;b&gt;bold&lt;/b&gt; line');
});

test('chosen across paragraphs, with the block of markets between, what is written takes its place', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 3));
  nora.pen.choose(['Note 0', 7], ['Note 2', 7]).type('and');
  await run(1500);
  assert.deepEqual(page(mateo).slice(-1), ['Note 0 andis about something that somebody once wanted to remember.']);
  nora.pen.undo();
  nora.pen.undo();
  await run(1500);
  assert.equal(page(mateo).filter((text) => /^Note \d is/.test(text)).length, 3);
  nora.pen.choose(['Eleven of fourteen', 7], ['Note 0', 7]).erase();
  await run(1500);
  assert.deepEqual(page(mateo).slice(-4), ['Eleven ', 'is about something that somebody once wanted to remember.', page(nora).at(-2), page(nora).at(-1)]);
  for (const b of [nora, mateo]) assert.ok(b.has('.live') && b.has('.decide'));
});

test('pressed three times, a paragraph is written over, and the next one is left alone', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 2));
  nora.pen.thrice('Note 0 is').type('Another note.');
  await run(1500);
  assert.deepEqual(page(mateo).slice(-2), ['Another note.', 'Note 1 is about something that somebody once wanted to remember.']);
  nora.pen.undo();
  assert.equal(page(nora).at(-2), 'Note 0 is about something that somebody once wanted to remember.', 'and one ⌘Z gives all of it back');
  nora.pen.redo();
  assert.equal(page(nora).at(-2), 'Another note.');
  nora.pen.choose(['Another note.', 8], ['Note 1 is', 7]).type('page ');
  assert.equal(page(nora).at(-1), 'Another page is about something that somebody once wanted to remember.');
  nora.pen.undo();
  await run(1500);
  assert.deepEqual(page(mateo).slice(-2), ['Another note.', 'Note 1 is about something that somebody once wanted to remember.']);
});

test('the lead and the headline go like any other line, and come back with ⌘Z; the title is always there', async () => {
  const { place, nora, mateo, run } = await two();
  nora.pen.choose(['Kelvin Two ships', 11], ['Move 1,700', 0]).type('x');
  assert.equal(page(nora).length, 4, 'at once, also for whoever does it');
  await run(1500);
  const left = ['Kelvin Two launch', 'Kelvin Two x', page(nora)[2], page(nora)[3]];
  assert.match(left[2], /^Move 1,700/);
  for (const b of [nora, mateo]) assert.deepEqual(page(b), left, 'no empty line is left where the headline was');
  const later = await sit(place, 'aiko', 'Aiko Mori');
  assert.deepEqual(page(later), left);
  nora.pen.undo();
  await run(1500);
  assert.equal(page(mateo).length, 7);
  assert.equal(page(mateo)[2], 'Where we stand');

  mateo.pen.at('Kelvin Two ships', 0).erase();
  await run(1500);
  assert.match(page(nora)[0], /^Kelvin Two launchKelvin Two ships/);
  assert.equal(page(nora)[1], 'Where we stand');
  mateo.pen.choose(['Where we stand', 0], ['Where we stand', 14]).erase();
  assert.equal(page(mateo)[1], '', 'emptied, it is there for as long as you are in it');
  await run(1500);
  assert.equal(page(mateo)[1], '', 'also when it has been saved');
  assert.match(page(nora)[1], /^Eleven of fourteen/, 'and nobody else sees an empty line');
  mateo.pen.type('Where');
  await run(1500);
  assert.equal(page(nora)[1], 'Where');
  mateo.pen.choose(['Where', 0], ['Where', 5]).erase();
  mateo.pen.at('Eleven of');
  await run(1500);
  assert.match(page(mateo)[1], /^Eleven of fourteen/, 'you have moved on, and so it goes');
  mateo.pen.undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.equal(page(b)[1], 'Where');
});

test('what you leave is saved at once: another place on the desk, another window, or the page itself', async () => {
  const { place, nora, run } = await two();
  const ways = [
    () => nora.document.activeElement.blur(),
    () => ((nora.document.hidden = true), nora.document.listeners.get('visibilitychange').forEach((tell) => tell({}))),
    () => nora.window.listeners.get('pagehide').forEach((tell) => tell({})),
  ];
  for (const [i, leave] of ways.entries()) {
    nora.pen.at('Nora recommends').type(` Way ${i}.`);
    leave();
    await breath();
    assert.ok([...place.docs.values()].some(({ text }) => text?.endsWith(`Way ${i}.`)), `way ${i}, and no time has gone`);
    nora.document.hidden = false;
    await run(1000);
  }
});

test('words that a helper has put on the page without telling are not lost when others’ come in', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 2));
  nora.pen.at('Note 0 is');
  nora.pen.selection.focusNode.data += ' Said aloud.';
  const loose = nora.document.createElement('div');
  loose.append(nora.document.createTextNode('A whole line of its own.'));
  nora.one('.col').append(loose);
  mateo.pen.at('Note 0 is', 0).type('Mateo: ');
  await run(3000);
  for (const b of [nora, mateo]) {
    assert.ok(page(b).some((text) => /^Mateo: Note 0 is .* Said aloud\.$/.test(text)), page(b).join('\n'));
    assert.ok(page(b).includes('A whole line of its own.'));
  }
});

test('the decision goes on under the hand that writes: your sentence is yours, and the others follow', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Move 1,700', 0).type('Nora: ');
  await run(1500);
  mateo.tap(mateo.button(/^Move 1,700/, '.decide button'));
  nora.pen.type('we ');
  await run(3000);
  for (const b of [nora, mateo]) {
    assert.ok(page(b).some((text) => text.startsWith('Nora: we Move 1,700 units')), page(b).join('\n'));
    assert.ok(page(b).some((text) => text.startsWith('It costs four days in Spain')));
    assert.ok(page(b).includes('What we decided'));
  }
  assert.match(nora.pen.where, /^Nora: we \|Move/);
  nora.pen.undo().undo();
  await run(1500);
  for (const b of [nora, mateo]) assert.ok(page(b).some((text) => text.startsWith('We moved 1,700 units from')), 'taken back, it follows the content again');
});

test('a window that is closed and opened again has every word, and can take back what it wrote', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.at('Nora recommends').type(' Before.');
  nora.click('.win.document [data-window-act="close"]');
  await run(1500);
  assert.ok(page(mateo).some((text) => text.endsWith('Before.')), 'what was written is saved all the same');
  mateo.pen.at('Before.').type(' And after.');
  await run(1500);
  nora.click(nora.button(/Agility/, '.di'));
  nora.pen = new Pen(nora);
  assert.ok(page(nora).some((text) => text.endsWith('Before. And after.')));
  nora.pen.at('Before.').undo();
  await run(1500);
  assert.ok(page(mateo).some((text) => text.endsWith('a new date. And after.')));
});

test('one takes a line away while the other writes in it: it comes back, and they are asked', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 2));
  nora.pen.at('Note 1').type(' And more.');
  mateo.pen.choose(['Note 0', 0], ['Note 1', 0]).erase();
  mateo.pen.choose(['Note 1', 0], ['Note 1', 68]).erase().erase();
  await run(3000);
  for (const b of [nora, mateo]) assert.ok(page(b).some((text) => text.includes('And more.')), page(b).join('\n'));
  assert.deepEqual(page(nora), page(mateo));
});

test('a line that came back is taken away after all, and the caret stands at the end of the one above', async () => {
  const { nora, mateo, run } = await two(long.slice(0, 2));
  nora.pen.at('Note 1 is').type(' And more.');
  mateo.pen.choose(['Note 1 is', 0], ['Note 1 is', 64]).erase().erase();
  await run(3000);
  const asked = [nora, mateo].find((b) => b.has('.choice'));
  asked.pen.at('Note 1 is');
  asked.click(asked.button(/^Take it away$/, '.choice button'));
  assert.match(asked.pen.where, /^Note 0 is .*\|$/);
  await run(1500);
  for (const b of [nora, mateo]) assert.equal(page(b).some((text) => text.startsWith('Note 1 is')), false);
});

test('a paragraph of a kind we don’t know can be written in like any other, whatever it claims to be', async () => {
  const { nora, mateo, run } = await two([passage('made-elsewhere', FIXED.why + 1000, 'Made elsewhere.', { from: 'what' }), passage('odd', FIXED.why + 2000, 'An odd one.', { kind: 'table', from: 'nothing' })]);
  nora.pen.at('Made elsewhere.').type(' And mended.');
  mateo.pen.at('An odd one.').type(' Still odd.');
  await run(1500);
  for (const b of [nora, mateo]) assert.deepEqual(page(b).slice(-2), ['Made elsewhere. And mended.', 'An odd one. Still odd.']);
});

test('a title is written over like anything else, and is never gone', async () => {
  const { nora, mateo, run } = await two();
  nora.pen.choose(['Kelvin Two launch', 0], ['Kelvin Two launch', 17]).erase();
  await run(1500);
  assert.equal(page(mateo)[0], '');
  assert.equal(mateo.all('h1').length, 1);
  nora.pen.type('Kelvin Two, week 3');
  await run(1500);
  assert.equal(page(mateo)[0], 'Kelvin Two, week 3');
});
