import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restHtml, rowHtml } from '../src/apps/sheets/table.js';
import { standingWord } from '../src/launch/markets.js';
import { onTopOf } from '../src/store/edits.js';
import { kelvin } from '../src/store/kelvin.js';
import { WIN, ask, cites, go, restock, says, sit } from './help/barkbot.js';
import { says as asks } from './help/widths.js';

/** An answer says the same as what it opens: the same name, the same sign and the same words. */

const PANE = `${WIN} .pane`;
const isMarked = (one) => one.getAttribute('aria-current') === 'true';
const drawn = (one) => one.querySelector('svg').innerHTML;

/** Nothing but BarkBot is open. */
const alone = async () => {
  const b = await sit({ address: '#desk' });
  for (const id of ['markets', 'launch', 'tasks']) b.desk.windows.close(id);
  await b.rest();
  return b;
};
const marked = (b, box = b.one(WIN)) => box.querySelectorAll('.cite').filter(isMarked);

test('a task has the same sign in the answer as in the list: a check when it is done, and an empty ring until then and when it is opened again', async () => {
  const b = await alone();
  go(b, 'left');
  const cited = () => cites(b, 'task').find(({ dataset }) => dataset.id === 'press');
  b.click(cited());
  const line = () => b.one(`${PANE} .tk1[data-task="press"]`);
  const seen = [];
  for (const word of ['Open', 'Done', 'Open']) {
    await b.rest();
    assert.equal(says(cited().querySelector('.unseen')).split(' ')[0], word, 'whoever hears the page is told how it stands');
    assert.equal(says(cited().querySelector('.is')), says(line().querySelector('.tx')), 'and the eye is shown its name');
    assert.equal(drawn(cited()), drawn(line()), `${word} is drawn as in the list`);
    seen.push(drawn(cited()));
    b.click(line());
  }
  assert.ok(seen[0] === seen[2] && seen[0] !== seen[1], 'open and done are two signs');
});

test('a task that is deleted before it was done has the empty ring still, for a check says that it is done', async () => {
  const b = await alone();
  go(b, 'left');
  const cited = () => cites(b, 'task').find(({ dataset }) => dataset.id === 'press');
  const open = drawn(cited());
  const { pace } = b.desk;
  for (const watcher of [...pace.watchers]) if (watcher.truth?.[0]?.type === 'task') pace.arrive(watcher, watcher.truth.filter(({ id }) => id !== 'press'));
  await b.rest();
  assert.match(says(cited()), /gone was Open$/);
  assert.equal(drawn(cited()), open);
});

test('what is cited is called what it is called where it opens, whatever it is', async () => {
  const b = await alone();
  b.desk.commit({ label: 'Rename', edits: [onTopOf(b.desk.content.one('page', 'launch'), { title: 'Kelvin Two, week by week' })] });
  await b.rest();
  for (const words of ['What blocks the launch?', 'What if we move the 1,700 units?', 'Who has work left?']) ask(b, words), await b.rest();
  const names = {
    market: (id) => b.one(`${PANE} .tr[data-market="${id}"] .co`).textContent.replace(id, ''),
    task: (id) => b.text(`${PANE} .tk1[data-task="${id}"] .tx`),
    decision: () => b.text(`${PANE} .tab.on [role="tab"]`),
  };
  const seen = new Set();
  const last = b.all(`${WIN} .barkbot`).slice(-3);
  for (const one of Object.keys(names).flatMap((type) => last.flatMap((box) => cites(b, type, box)))) {
    const { type, id } = one.dataset;
    b.click(one);
    await b.rest();
    assert.equal(says(one.querySelector(type === 'task' ? '.is' : '.at')), says({ textContent: names[type](id) }), `${type} ${id}`);
    seen.add(type);
  }
  assert.deepEqual([...seen], Object.keys(names));
});

test('the figure is marked in the answer only while the file it led to is the one in front, also looking back', async () => {
  const b = await alone();
  const [market, decision] = [cites(b, 'market')[0], cites(b, 'decision')[0]];
  b.click(market);
  const tab = (file) => `${PANE} [data-tab="${file}"] [role="tab"]`;
  b.double(tab('markets')); // or the next one takes its place
  b.click(decision);
  assert.deepEqual([marked(b).length, marked(b)[0] === decision], [1, true]);
  b.click(tab('markets'));
  assert.deepEqual(marked(b), [], 'another file stands there');
  restock(b, 7000);
  await b.rest();
  b.draw(24);
  assert.deepEqual(marked(b, b.was('barkbot')), [], 'and so it was');
  b.letGo();
  b.click(tab('launch'));
  assert.deepEqual([marked(b).length, marked(b)[0] === decision], [1, true], 'and there it is again');
  b.click(`${PANE} [data-tab="launch"] [data-act="shut"]`);
  assert.deepEqual(marked(b), [], 'it is closed');
});

test('a file that comes to the front in its own window leaves no mark in the answer while another one stands beside it', async () => {
  const b = await alone();
  b.desk.open('launch');
  await b.rest();
  b.desk.open('barkbot');
  b.click(cites(b, 'market')[0]);
  b.click(cites(b, 'decision')[0]);
  await b.rest();
  assert.equal(b.desk.windows.front().id, 'launch');
  assert.deepEqual([b.text(`${PANE} .tab.on [role="tab"]`), marked(b).length], ['Launch markets', 0]);
});

test('the button that turns to the file has the sign of the file it turns to', async () => {
  const b = await alone();
  const button = b.one(`${WIN} .head [data-act="file"]`);
  const seen = new Set();
  for (const type of ['market', 'decision']) {
    b.click(cites(b, type)[0]);
    await b.rest();
    assert.equal(drawn(button), drawn(b.one(`${PANE} .tab.on [role="tab"]`)), type);
    assert.deepEqual([says(button), button.getAttribute('aria-label')], ['File', 'File']);
    seen.add(drawn(button));
  }
  assert.equal(seen.size, 2);
  const [back, list] = [`${PANE} [data-act="back"]`, `${WIN} .head [data-act="list"]`].map((one) => drawn(b.one(one)));
  assert.ok(back !== list, 'one goes to the conversation and the other away from it, and on a phone they stand in the same place');
  const sign = button.querySelector('svg');
  b.desk.commit({ label: 'Rename', edits: [onTopOf(b.desk.content.one('page', 'launch'), { title: 'Kelvin Two, week by week' })] });
  await b.rest();
  assert.equal(b.text(`${PANE} .tab.on [role="tab"]`), 'Kelvin Two, week by week');
  assert.ok(button.querySelector('svg') === sign, 'a finger may be down on it, and it is the same one');
});

test('where the table has room only for a sign, how the market stands is said in words under it, and nowhere else', async () => {
  const word = '.rest [data-rest="status"]';
  for (let wide = 304; wide <= 1200; wide++) {
    const isSign = asks('.tr .st', 'font-size', wide) === '0';
    assert.equal(asks(word, 'display', wide) === 'inline', isSign, `at ${wide} px`);
    if (!isSign) continue;
    const gap = parseFloat(asks('.rest p:first-child', 'gap', wide));
    // px in letters of 12, as wide as Chrome draws the longest: “United Kingdom”, “Short”, “14 days” and fourteen bars
    assert.ok(91 + 30 + 42 + 82 + 3 * gap <= wide - 2 * 16, `at ${wide} px`);
  }
  const b = await alone();
  const seen = new Set();
  for (const market of kelvin().filter(({ type }) => type === 'market')) {
    const box = b.document.createElement('div');
    box.innerHTML = `${restHtml(market, 'Nora').text}${rowHtml(market, { chosen: false, editing: false, owner: 'Nora' }).text}`;
    const [said, stands] = ['[data-rest="status"]', '.st'].map((one) => box.querySelector(one).textContent);
    assert.equal(said, stands, market.title);
    seen.add(said);
  }
  assert.deepEqual([...seen].sort(), ['customs', 'ready', 'short'].map(standingWord).sort());
});

test('a pin that holds is filled, and one that offers to is not', () => {
  assert.equal(asks('.nail[aria-pressed="true"] g', 'fill', 1000), 'currentColor');
  assert.equal(asks('.nail g', 'fill', 1000), undefined);
});
