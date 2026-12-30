import assert from 'node:assert/strict';
import { test } from 'node:test';
import { move, tell } from '../src/launch/decision.js';
import { WIN, ask, cites, restock, says as said, sit } from './help/barkbot.js';
import { breath } from './help/pages.js';
import { says } from './help/widths.js';
import { Pen } from './stand-in/pen.js';

/** Everything an answer can cite, pressed: what you pressed is seen and marked where you come to, on a phone and on a large screen. */

const PANE = `${WIN} .pane`;
const STATES = {
  open: { decided: () => {}, cited: ['decision state', 'decision units', 'market orders', 'market stock', 'task state'] },
  told: { decided: (b, seen) => b.desk.commit(tell(seen, b.desk.time.moment())), cited: ['decision state', 'decision units', 'market orders', 'market stock', 'task state'] },
  moved: { decided: (b, seen) => b.desk.commit(move(seen, b.desk.time.moment())), cited: ['market orders', 'market stock', 'task state'] },
};
const SCREENS = [
  { size: { w: 320, h: 640 }, touch: true, wide: 304 },
  { size: { w: 390, h: 844 }, touch: true, wide: 358 },
  { size: { w: 1600, h: 1000 }, touch: false, wide: 520 },
];

const isMarked = (one) => one.getAttribute('aria-current') === 'true';

/** The marked one where a thing cited led to, and what it says. @param {any} b @param {{ type: string, id: string, field: string }} cite */
function found(b, { type, id, field }) {
  if (type === 'market') return b.all(`${PANE} .tr [data-field]`).filter(isMarked).map((one) => [one.closest('.tr').dataset.market === id && one.dataset.field === field, said(one)]);
  if (type === 'task') return b.all(`${PANE} .tk1`).filter(isMarked).map((one) => [one.dataset.task === id && one.classList.contains('on'), said(one.querySelector('.tx'))]);
  return b.all(`${PANE} .cited span`).filter(isMarked).map((one) => [true, said(one)]);
}

for (const [state, { decided, cited }] of Object.entries(STATES))
  for (const { size, touch, wide } of SCREENS)
    test(`${size.w} px wide, with the decision ${state}: every one of them is marked where it stands, and its column is there`, async () => {
      const b = await sit({ address: '#desk', size, touch });
      for (const id of ['markets', 'launch', 'tasks']) b.desk.windows.close(id);
      const one = (type, id) => b.desk.content.one(type, id);
      decided(b, { decision: one('decision', 'february'), task: one('task', one('decision', 'february').task) });
      await b.rest();
      if (state === 'moved') restock(b, 9000); // it is short again, so an answer has more to cite
      await b.rest();
      for (const words of b.talk.offers()) ask(b, words), await b.rest();
      const pressed = new Set();
      const answers = b.all(`${WIN} .barkbot`).slice(-3);
      for (const type of ['market', 'decision', 'task'])
        for (const cite of answers.flatMap((answer) => cites(b, type, answer))) {
          b.click(cite);
          await b.rest();
          const { id, field } = cite.dataset;
          const what = `${type} ${id} ${field}`;
          const marks = found(b, cite.dataset);
          assert.deepEqual(marks.map(([is]) => is), [true], what);
          assert.equal(marks[0][1], said(cite.querySelector('.is')), `${what}: the same words are marked in both`);
          if (type === 'market') {
            const row = b.one(`${PANE} .tr[data-market="${id}"]`);
            const nth = [...row.children].findIndex((cell) => cell.dataset.field === field || cell.querySelector(`[data-field="${field}"]`)) + 1;
            assert.ok(nth > 0 && says(`.row > :nth-child(${nth})`, 'display', wide) !== 'none', `${what} stands in a column nobody sees`);
          }
          pressed.add(`${type} ${field}`);
        }
      assert.deepEqual([...pressed].sort(), cited);
    });

test('the number on the page is marked until you write, also when somebody else writes beside it, and no word is changed by it', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  const units = cites(b, 'decision').find(({ dataset }) => dataset.field === 'units');
  const state = cites(b, 'decision').find(({ dataset }) => dataset.field === 'state');
  const marked = () => b.all(`${PANE} [data-para] [aria-current]`).map(said);
  const words = () => b.text(`${PANE} [data-para="launch-what"]`);
  b.click(state);
  const before = words();
  assert.deepEqual([marked(), b.all(`${PANE} .cited`).length], [['Move 1,700 units'], 1]);
  b.click(units);
  b.click(units);
  assert.deepEqual([marked(), words()], [['1,700'], before]);
  b.click(state);
  assert.deepEqual([marked(), words()], [['Move 1,700 units'], before], 'one at a time');
  b.click(units);
  const nora = await sit({ place: b.place });
  const pen = new Pen(nora);
  pen.into(nora.one('.page [data-para="launch-what"]'), 0);
  pen.type('Now: ');
  for (let i = 0; i < 40; i++) nora.run(50), await breath(); // it is sent when she has stopped for a moment
  await b.rest();
  assert.deepEqual([marked(), words()], [['1,700'], `Now: ${before}`]);
  const mine = new Pen(b);
  mine.into(b.one(`${PANE} [data-para="launch-stand"]`), 0);
  mine.type('x');
  assert.deepEqual([marked(), words()], [[], `Now: ${before}`]);
});

test('you write beside the marked number while somebody else writes there too, and take it back: every word is where it was', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  b.click(cites(b, 'decision').find(({ dataset }) => dataset.field === 'units'));
  const what = () => b.one(`${PANE} [data-para="launch-what"]`);
  const words = () => said(what());
  const before = words();
  const at = before.indexOf('1,700') + '1,700'.length;
  const mine = new Pen(b, `${PANE} .page`);
  const nora = await sit({ place: b.place });
  const hers = new Pen(nora);
  const hears = async () => { for (let i = 0; i < 40; i++) b.run(50), nora.run(50), await breath(); await b.rest(); };
  mine.into(what(), at);
  hers.into(nora.one('.page [data-para="launch-what"]'), 0);
  hers.type('Now: ');
  await hears();
  assert.equal(words(), `Now: ${before}`);
  mine.type(' new');
  await hears();
  const both = `Now: ${before.slice(0, at)} new${before.slice(at)}`;
  assert.deepEqual([words(), said(nora.one('.page [data-para="launch-what"]'))], [both, both], 'the cursor stood where it was put');
  mine.undo();
  await hears();
  assert.equal(words(), `Now: ${before}`);
});

test('what is decided while its words are marked is marked in its new words, in the answer and on the page', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  const state = cites(b, 'decision').find(({ dataset }) => dataset.field === 'state');
  b.click(state);
  const one = (type, id) => b.desk.content.one(type, id);
  b.desk.commit(move({ decision: one('decision', 'february'), task: one('task', 'decide') }, b.desk.time.moment()));
  await b.rest();
  assert.deepEqual(b.all(`${PANE} .cited [aria-current]`).map(said), ['We moved 1,700 units']);
  assert.equal(said(state), 'Kelvin Two launch We moved 1,700 units was Move 1,700 units');
});

test('the words of the decision are found on the page also when somebody has deleted the market it is about', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  b.store.said.delete('market GB'); // nothing on the desk deletes a market, but it can be gone from the store
  b.store.heard();
  await b.rest();
  assert.equal(b.desk.content.one('market', 'GB'), undefined);
  b.click(cites(b, 'decision').find(({ dataset }) => dataset.field === 'state'));
  await b.rest();
  assert.deepEqual(b.all(`${PANE} .cited [aria-current]`).map(said), ['Move 1,700 units']);
});

for (const [name, decided, words] of [['moved', move, 'We moved 1,700 units'], ['told', tell, 'We tell customers']])
  test(`and when it was ${name} before the market was deleted, the page still says what was decided`, async () => {
    const b = await sit({ address: '#desk' });
    b.desk.windows.close('launch');
    await b.rest();
    const one = (type, id) => b.desk.content.one(type, id);
    b.desk.commit(decided({ decision: one('decision', 'february'), task: one('task', 'decide') }, b.desk.time.moment()));
    await b.rest();
    b.store.said.delete('market GB');
    b.store.heard();
    await b.rest();
    b.click(cites(b, 'decision').find(({ dataset }) => dataset.field === 'state'));
    await b.rest();
    assert.deepEqual(b.all(`${PANE} .cited [aria-current]`).map(said), [words]);
    const page = said(b.one(`${PANE} .col`));
    assert.ok(page.includes('What we decided') && !/undefined|or tell customers/.test(page), page);
  });

test('a number that goes to another sentence when it is decided takes the mark with it, and back again', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  b.click(cites(b, 'decision').find(({ dataset }) => dataset.field === 'units'));
  const one = (type, id) => b.desk.content.one(type, id);
  const marked = () => [b.all(`${PANE} .cited`).map(({ dataset }) => dataset.para), b.all(`${PANE} .col [aria-current]`).map(said)];
  assert.deepEqual(marked(), [['launch-what'], ['1,700']]);
  b.desk.commit(tell({ decision: one('decision', 'february'), task: one('task', 'decide') }, b.desk.time.moment()));
  await b.rest();
  assert.deepEqual(marked(), [['launch-why'], ['1,700']]);
  b.desk.undo();
  await b.rest();
  assert.deepEqual(marked(), [['launch-what'], ['1,700']]);
  const mine = new Pen(b, `${PANE} .page`);
  mine.into(b.one(`${PANE} [data-para="launch-stand"]`), 0);
  mine.type('x');
  b.desk.commit(tell({ decision: one('decision', 'february'), task: one('task', 'decide') }, b.desk.time.moment()));
  await b.rest();
  assert.deepEqual(marked(), [[], []], 'whoever has gone on to write is led nowhere');
});

test('the mark goes with the number also when the page is opened again before it has turned, and stays when somebody writes the same number above', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  b.click(cites(b, 'decision').find(({ dataset }) => dataset.field === 'units'));
  const marked = () => [b.all(`${PANE} .cited`).map(({ dataset }) => dataset.para), b.all(`${PANE} .col [aria-current]`).map(said)];
  const nora = await sit({ place: b.place });
  const hers = new Pen(nora);
  hers.into(nora.one('.page [data-para="launch-stand"]'), 0);
  hers.type('1,700: ');
  for (let i = 0; i < 40; i++) b.run(50), nora.run(50), await breath();
  await b.rest();
  assert.ok(said(b.one(`${PANE} [data-para="launch-stand"]`)).startsWith('1,700: '));
  assert.deepEqual(marked(), [['launch-what'], ['1,700']]);
  const one = (type, id) => b.desk.content.one(type, id);
  b.desk.commit(tell({ decision: one('decision', 'february'), task: one('task', 'decide') }, b.desk.time.moment()));
  b.desk.windows.get('barkbot').work.tabs.work.reopen();
  assert.deepEqual(marked(), [['launch-why'], ['1,700']]);
});

test('somebody has made the sentence their own, and it still has the number when customers are told: the mark stays there', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('launch');
  await b.rest();
  const nora = await sit({ place: b.place });
  const hers = new Pen(nora);
  hers.into(nora.one('.page [data-para="launch-what"]'), 0);
  hers.type('Now: ');
  for (let i = 0; i < 40; i++) b.run(50), nora.run(50), await breath();
  await b.rest();
  const one = (type, id) => b.desk.content.one(type, id);
  b.desk.commit(tell({ decision: one('decision', 'february'), task: one('task', 'decide') }, b.desk.time.moment()));
  await b.rest();
  b.click(cites(b, 'decision').find(({ dataset }) => dataset.field === 'units'));
  const marked = () => [b.all(`${PANE} .cited`).map(({ dataset }) => dataset.para), b.all(`${PANE} .col [aria-current]`).map(said)];
  assert.deepEqual(marked(), [['launch-what'], ['1,700']]);
  assert.match(b.text(`${PANE} [data-para="launch-why"]`), /1,700/);
  b.desk.windows.get('barkbot').work.tabs.work.reopen();
  assert.deepEqual(marked(), [['launch-what'], ['1,700']]);
});

test('pressed twice, a number at the bottom is written in, though what stands under the table came in between', async () => {
  const b = await sit({ address: '#beside', isOpen: false });
  const box = '.win[data-file="markets"]';
  const field = () => b.all(`${box} .cell input`).map((one) => one.closest('.tr').dataset.market);
  b.tap(`${box} .tr[data-market="GB"] [data-stock]`);
  b.tap(`${box} .rest b`);
  b.fire(b.one(`${box} .rest b`), 'dblclick');
  assert.deepEqual(field(), ['GB']);
  b.press('Escape');
  for (let i = 0; i < 2; i++) b.tap(`${box} .rest b`);
  b.fire(b.one(`${box} .rest b`), 'dblclick');
  assert.deepEqual(field(), [], 'twice under the table is nobody’s number');
  b.tap(`${box} .tr[data-market="DE"] .co`);
  b.tap(`${box} .rest b`);
  b.fire(b.one(`${box} .rest b`), 'dblclick');
  assert.deepEqual(field(), [], 'and it was no number that was pressed first');
});

test('pressed twice under the table when a menu was open, no other market than the one that stands there is written in', async () => {
  const b = await sit({ address: '#beside', isOpen: false });
  const box = '.win[data-file="markets"]';
  b.tap(`${box} .tr[data-market="GB"] [data-stock]`);
  b.press('ArrowDown');
  const { sheet } = b.desk.windows.get('markets').work;
  assert.notEqual(sheet.chosen, 'GB');
  b.desk.menus.show('File');
  b.tap(`${box} .rest b`); // only closes the menu, and the table never hears of it
  assert.deepEqual([b.desk.menus.open, sheet.presses.at(-1)], [null, 'GB']);
  b.tap(`${box} .rest b`);
  b.fire(b.one(`${box} .rest b`), 'dblclick');
  assert.deepEqual(b.all(`${box} .cell input`).length, 0);
});

test('what a narrow table has no columns for, stands under it about the market you go to, and not before you go', async () => {
  const b = await sit({ address: '#beside', isOpen: false });
  const { sheet } = b.desk.windows.get('markets').work;
  const rest = () => said(b.one('.win[data-file="markets"] .rest'));
  assert.equal(rest(), '', 'the markets have all the height');
  sheet.goTo('GB');
  const { week, owner, orders, title } = b.desk.content.one('market', 'GB');
  for (const words of [title, '14 days', `Ships Week ${week}`, `Owner ${b.desk.content.one('person', owner).short}`]) assert.ok(rest().includes(words), `${words} in “${rest()}”`);
  assert.equal(b.all('.win[data-file="markets"] .rest .sp i').length, 14);
  restock(b, orders);
  await b.rest();
  assert.ok(rest().includes('Cover 100%'), 'what stands there now');
  sheet.choose('DE');
  assert.ok(rest().startsWith(b.desk.content.one('market', 'DE').title));
  b.draw(24);
  assert.ok(said(b.was('markets').querySelector('.rest')).startsWith(b.desk.content.one('market', 'DE').title), 'looking back');
});

test('on a phone no column is only gone: at every width it stands in the table or under it', () => {
  const UNDER = { 2: () => true, 5: (wide) => says('.rest [data-rest="cover"]', 'display', wide) === 'inline', 6: (wide) => says('.rest [data-rest="week"]', 'display', wide) === 'inline', 7: () => true };
  let gone = 0;
  for (let wide = 304; wide <= 967; wide++) {
    const how = says('.rest:not(:empty)', 'display', wide);
    assert.equal(how, wide <= 469 ? 'block' : 'var(--rest, none)');
    for (let n = 1; n <= 8; n++) {
      if (says(`.row > :nth-child(${n})`, 'display', wide) !== 'none') continue;
      gone++;
      assert.ok(UNDER[n]?.(wide), `at ${wide} px column ${n} is gone`);
    }
  }
  assert.ok(gone > 600);
});
