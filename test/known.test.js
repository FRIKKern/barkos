import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { answerTo, offers } from '../src/talk/known.js';

/** What can be answered from the desk alone: true as it is asked, also when something is missing, and no loose figure in it. */

const on = (docs) => ({ all: (type) => docs.filter((doc) => doc.type === type), one: (type, id) => docs.find((doc) => doc.type === type && doc.id === id) });
const read = (parts) => parts.map((part) => (typeof part === 'string' ? part : `[${part.place}: ${part.said}]`)).join('');
const set = (type, id, more) => kelvin().map((doc) => (doc.type === type && doc.id === id ? { ...doc, ...more } : doc));
const answers = (docs) => offers(on(docs)).map((words) => read(answerTo(words, on(docs))));

test('the three answers say what the desk says', () => {
  assert.deepEqual(answers(kelvin()), [
    'I look at the markets and the decision. This stands in the way.\nThe United Kingdom is short: [United Kingdom: 6,200] in stock for [United Kingdom: 7,815] orders.\nItaly is short: [Italy: 2,400] in stock for [Italy: 2,893] orders.\nSwitzerland waits for customs papers: [Switzerland: 0] in stock for [Switzerland: 2,206] orders.\nWhether to move units to the United Kingdom is not decided: [February batch: Open].',
    'The United Kingdom gets [February batch: 1,700] more. It has [United Kingdom: 6,200] in stock for [United Kingdom: 7,815] orders. That is enough. It costs four days in Spain and Poland, and no customer is told a new date.\nIt is not decided yet: [February batch: Open].',
    'These tasks are still open.\nScout: [Check stock against orders, all markets: Open]\nYou: [Decide on the 1,700 units: Open]\nMateo: [Swiss customs form, second page: Open]\nAiko: [Approve the still for the front page: Open]\nNora: [Write to the press list: Open]',
  ]);
});

test('a line names each country once, and a figure without a name has it in its own line', () => {
  for (const words of offers(on(kelvin()))) {
    const said = answerTo(words, on(kelvin())).map((part) => (typeof part === 'string' ? part : part.isBare ? `{${part.place}}` : part.place));
    for (const line of said.join('').split('\n'))
      for (const { title } of kelvin().filter(({ type }) => type === 'market')) {
        const seen = line.replaceAll(`{${title}}`, '').split(title).length - 1;
        assert.ok(seen < 2, `“${line}” says ${title} ${seen} times`);
        if (line.includes(`{${title}}`)) assert.equal(seen, 1, `“${line}” doesn’t say that it is about ${title}`);
      }
  }
});

test('they say something else when something else is so', () => {
  const [, moved] = answers(set('decision', 'february', { state: 'moved' }));
  assert.match(moved, /^They are moved already\. The United Kingdom has /);
  const told = answers(set('decision', 'february', { state: 'told' }))[1];
  assert.match(told, / That is enough\. It costs four days in Spain and Poland\.\nSomething else is decided: \[February batch: Customers told\]\.$/);
  assert.doesNotMatch(told, /no customer/, 'they have just been told');
  assert.match(answers(set('market', 'GB', { stock: 3000 }))[1], /That is not enough\./);
  assert.match(answers(set('market', 'GB', { stock: 9000 }))[1], /It has enough without them\./);
  const full = kelvin().map((doc) => (doc.type === 'market' ? { ...doc, stock: 99999 } : doc.type === 'task' ? { ...doc, state: 'done' } : doc.type === 'decision' ? { ...doc, state: 'moved' } : doc));
  const [blocks, , left] = answers(full);
  assert.deepEqual([blocks, left], ['No market does. Every market has the stock it needs.', 'Nobody. Every task is done.']);
});

test('that no customer is told a new date is said only while the units are enough for every order', () => {
  const units = (stock, state) => answers(set('decision', 'february', { state }).map((doc) => (doc.id === 'GB' ? { ...doc, stock } : doc)))[1];
  for (const [stock, state, isSo] of [[6200, 'open', true], [6115, 'open', true], [6114, 'open', false], [3000, 'open', false], [7815, 'moved', true], [7814, 'moved', false], [9000, 'told', false]]) {
    const answer = units(stock, state);
    assert.match(answer, /It costs four days in Spain and Poland/);
    assert.equal(/no customer is told a new date/.test(answer), isSo, `${state}, with ${stock} in stock: ${answer}`);
  }
});

test('with something missing every question still has an answer that is a sentence', () => {
  for (const gone of ['market', 'decision', 'task', 'person'])
    for (const answer of answers(kelvin().filter(({ type }) => type !== gone))) {
      assert.doesNotMatch(answer, /isn’t connected/, `without any ${gone} it turns down a question it offered itself`);
      assert.doesNotMatch(answer, /undefined|NaN|null|\[object/, `without any ${gone}`);
      if (gone === 'decision') assert.doesNotMatch(answer, /the decision\. This/, 'it has looked at none');
      assert.match(answer, /[.\]]$/);
    }
});

test('no figure stands loose in what is said, and a question is known by its words and not by a likeness', () => {
  for (const words of offers(on(kelvin()))) assert.doesNotMatch(answerTo(words, on(kelvin())).filter((part) => typeof part === 'string').join(''), /\d/);
  const isKnown = (words) => !/isn’t connected/.test(read(answerTo(words, on(kelvin()))));
  assert.deepEqual(['who has work left', '  What’s   blocking the launch ', 'what if we move the 1700 units', 'What if we move the units?'].map(isKnown), [true, true, true, true]);
  const [, ...own] = /tell you (.*), (.*), and (.*)\.$/.exec(read(answerTo('Something else', on(kelvin()))));
  assert.deepEqual(own.map(isKnown), [true, true, true], 'what it says it can answer, it answers in those words');
  assert.deepEqual(['What blocks Norway?', 'What if we move the 1,600 units?', ''].map(isKnown), [false, false, false]);
});
