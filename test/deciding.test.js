import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onTopOf } from '../src/store/edits.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

/** The one decision of the launch, made from the page and from ⌘K. */

const WAS = 'Eleven of fourteen markets have the stock they need. The United KingdomAiko and Italy are short, and Switzerland is waiting for customs papers.';
const decide = (b) => b.tap(b.button(/^Move 1,700/, '.decide button'));
const stand = (b) => b.text('[data-sentence="stand"]');
const task = (b) => b.button(/Decide on the 1,700/, '.tk1');
const row = (b) => b.one('.lr');

/** Everything on the screen that says how it stands with the United Kingdom, and what each of them says. */
function says(b) {
  const list = [];
  for (const line of b.all('[data-market="GB"]')) {
    const where = line.classList.contains('tr') ? 'table' : 'page';
    list.push([`${where} percent`, parseInt(line.querySelector('[data-percent]').textContent, 10) >= 100]);
    list.push([`${where} word`, /Ready/.test(line.querySelector('.st').textContent)]);
    list.push([`${where} bar`, !line.querySelector('.b').classList.contains('low') && !line.querySelector('.gap')]);
    if (where === 'table') list.push(['table weight', !line.classList.contains('hot')]);
  }
  if (b.has('.sum')) {
    list.push(['headline', /two markets/.test(b.text('.sum'))], ['figure', b.text('[data-figure]') === '2,699'], ['filter', /Not ready2/.test(b.text('.seg'))]);
  }
  if (b.has('.live')) list.push(['page units', row(b).querySelector('[data-missing]').textContent === ''], ['page head', b.text('[data-waiting]') === '2 not ready'], ['sentence', /^Twelve/.test(stand(b))]);
  return list;
}

/** Follows every picture until all is still. Gives back when things happened, in ms. */
function film(b, look, pictures = 70) {
  const times = {};
  const mark = (name) => (times[name] ??= Math.round(b.time.now - begun));
  const begun = b.time.now;
  for (let i = 0; i < pictures; i++) {
    b.frame();
    look(mark);
  }
  return times;
}

for (const [scene, way] of [['#write', 'decided'], ['#write', 'undone'], ['#desk', 'decided'], ['#desk', 'undone']])
  test(`one value, one frame: ${way} ${scene === '#write' ? 'on the page' : 'from ⌘K'}, everything says the same in every picture`, async () => {
    const b = await open(scene);
    const act = () => {
      if (scene === '#write') return decide(b);
      b.ask('uk');
      b.settle();
      b.press('Enter', { metaKey: true });
    };
    act();
    if (way === 'undone') {
      b.settle();
      b.command('z');
    }
    let turns = 0;
    let before = null;
    film(b, () => {
      const now = says(b);
      const yes = now.filter(([, is]) => is).map(([name]) => name);
      assert.ok(!yes.length || yes.length === now.length, `only these have turned: ${yes}`);
      if (before !== null && before !== yes.length > 0) turns += 1;
      before = yes.length > 0;
    });
    assert.equal(before, way === 'decided');
    assert.ok(turns <= 1);
  });

test('on the page: it says so at once, the page closes up with its words, everything lands, and Undo never moves', async () => {
  const b = await open('#write');
  const button = b.button(/^Move 1,700/, '.decide button');
  const words = [];
  const tops = [];
  decide(b);
  const times = film(b, (mark) => {
    const undo = /Undo/.test(b.text('.decide'));
    if (/^Moved$/.test(button.textContent.replace(/Move 1,700 units/, '')) && b.legible(button) === 1) mark('moved');
    if (/Decided by you, 14:20/.test(b.text('.decide'))) mark('landed');
    const top = b.one('.decide').getBoundingClientRect().top;
    if (tops.length && Math.abs(top - tops.at(-1)) > 0.4) mark(undo ? 'moved under Undo' : 'closing');
    tops.push(top);
    for (const element of b.all('[data-sentence]')) words.push(b.light(element));
    assert.deepEqual(b.overlaps(), []);
  });
  assert.ok(times.moved <= 17, `the button said so after ${times.moved} ms`);
  assert.ok(times.closing >= 200 && times.closing <= 234, `it began to close up after ${times.closing} ms`);
  assert.ok(times.landed >= 400 && times.landed <= 434, `it landed after ${times.landed} ms`);
  assert.equal(times['moved under Undo'], undefined);
  assert.ok(Math.min(...words) >= 0.44, 'a sentence was empty for a moment');
  assert.match(b.text('.page'), /What we decidedWe moved 1,700 units from the February batch to the United Kingdom\.It costs four days/);
  assert.ok(task(b).classList.contains('done'), 'the task is done with it');
});

test('the page stops saying that no customer is told a new date when the units are not enough any more', async () => {
  const b = await open('#write');
  const why = () => b.text('[data-sentence="why"]');
  const restock = (stock) => (b.desk.commit({ label: 'Change stock', edits: [onTopOf(b.desk.content.one('market', 'GB'), { stock })] }), b.settle());
  restock(6000);
  assert.match(why(), /^Nora recommends/, 'while it is open, these are her words');
  restock(6200);
  decide(b);
  b.settle();
  assert.match(why(), /^It costs four days in Spain and Poland, and no customer is told a new date\./);
  restock(3000);
  assert.match(why(), /^It costs four days in Spain and Poland\./);
  assert.match(b.text('[data-sentence="what"]'), /^We moved 1,700 units/);
  restock(7900);
  assert.match(why(), /no customer is told a new date/);
});

for (const [scene, way] of [['#write', 'move'], ['#write', 'tell'], ['#desk', 'move']])
  test(`it lands softly (${way}, ${scene}): what turns has stepped back first, comes up over a good tenth of a second, and nothing moves`, async () => {
    const b = await open(scene);
    if (scene === '#desk') {
      b.ask('uk');
      b.settle();
      b.press('Enter', { metaKey: true });
    } else b.tap(b.button(way === 'move' ? /^Move 1,700/ : /^Tell customers/, '.decide button'));
    const places = '.decide, [data-task="decide"], .lr .st, .tr[data-market="GB"] .st, .tr[data-market="GB"] .co, .say, [data-sentence="stand"], [data-waiting]';
    const looks = (element) => `${element.textContent}${element.classList.contains('done') ? ', done' : ''}`;
    const watched = b.all(places).map((element) => ({ element, text: looks(element), light: 1, turned: null, top: 0 }));
    film(b, () => {
      for (const one of watched) {
        const { element } = one;
        const light = b.light(element);
        const { top } = element.getBoundingClientRect();
        const turns = looks(element) !== one.text && !element.querySelector('.said');
        if (turns && one.turned === null) {
          assert.ok(one.light < 0.56 && light < 0.56, `“${one.text}” turned at ${one.light.toFixed(2)} of its light`);
          Object.assign(one, { turned: b.time.now, top });
        }
        if (one.turned !== null) {
          assert.ok(light >= one.light - 0.01 || one.turned === b.time.now, 'it sank again');
          assert.ok(Math.abs(top - one.top) < 0.6, `“${element.textContent}” moved after it had turned`);
          if (light === 1) one.took ??= b.time.now - one.turned;
        }
        one.light = light;
      }
    });
    const turned = watched.filter((one) => one.turned !== null);
    assert.ok(turned.length >= (way === 'tell' ? 2 : 3), `only ${turned.length} turned`);
    for (const { took, text } of turned) assert.ok(took > 90 && took < 140, `“${text}” took ${took} ms`);
    assert.ok(watched.every(({ element }) => b.light(element) === 1), 'something was left pale');
  });

test('undone just before it lands, everything comes up again as it was', async () => {
  for (const after of [350, 370, 390, 410]) {
    const b = await open('#write');
    decide(b);
    b.run(after);
    b.command('z');
    b.settle();
    assert.ok(b.all('.lr > span, .decide, [data-task], [data-waiting], [data-sentence]').every((element) => b.light(element) === 1), `after ${after} ms something is pale`);
    assert.equal(stand(b), WAS);
  }
});

test('from ⌘K: the button can be read for 200 ms, no figure moves behind the panel’s words, and the note comes last', async () => {
  const b = await open('#desk');
  b.ask('uk');
  b.settle();
  const button = b.one('.ans .go');
  b.press('Enter', { metaKey: true });
  assert.equal(b.store.shown.get('market GB').stock, 7900, 'true at once');
  const stock = () => b.text('.tr[data-market="GB"] [data-stock-now]');
  const times = film(b, (mark) => {
    const panel = b.element.querySelector('.cmd .in');
    if (button.isConnected && /Moved/.test(button.textContent) && b.legible(button) > 0.98) mark('moved');
    if (stock() !== '6,200') {
      mark('count');
      assert.ok(!panel || b.light(panel) < 0.05, 'the figures moved behind the words of ⌘K');
    }
    if (stock() === '7,900') mark('landed');
    if (b.has('.note')) mark('note');
  });
  assert.ok(times.moved <= 17);
  assert.ok(times.count >= 300 && times.count <= 334, `the figures started after ${times.count} ms`);
  assert.ok(times.landed <= 534, `it landed after ${times.landed} ms`);
  assert.equal(times.note, times.landed);
  assert.match(b.text('.note'), /1,700 units moved to the United Kingdom Undo|1,700 units moved to the United KingdomUndo/);
  assert.equal(b.win('markets').classList.contains('on'), true);
});

test('⌘Z takes all of it back, whenever it comes', async () => {
  for (const after of [30, 170, 190, 210, 300, 410, 420, 480, 900]) {
    const b = await open('#write');
    const top = b.one('.decide').getBoundingClientRect().top;
    decide(b);
    b.run(after);
    b.command('z');
    b.settle();
    assert.equal(stand(b), WAS, `after ${after} ms`);
    assert.match(b.text('.page'), /What we decide todayMove 1,700 units from the February batch/);
    assert.match(b.text('.decide'), /^Move 1,700 units ?Tell customers week 6$/);
    assert.match(b.text('.live'), /3 not readyGBUnited Kingdom79%1,615 unitsShort/);
    assert.equal(task(b).classList.contains('done'), false);
    assert.ok(Math.abs(b.one('.decide').getBoundingClientRect().top - top) < 0.1, 'the page has its old length');
    assert.ok(b.all('[data-sentence]').every((element) => b.light(element) === 1 && !element.style.minHeight));
  }
});

test('the market that became ready keeps its row until the page is opened again, and comes back if it is undone', async () => {
  const b = await open('#write');
  decide(b);
  b.run(3000);
  assert.equal(b.all('.lr').length, 3);
  assert.match(b.text('.live'), /2 not readyGBUnited Kingdom101%Ready/);
  b.click(b.button(/Minimise/, '[data-file="launch"] button'));
  b.click(b.button(/Agility/, '.di'));
  assert.equal(b.all('.lr').length, 2);
  b.command('z');
  b.settle();
  assert.equal(b.all('.lr').length, 3);
  assert.equal(stand(b), WAS);
});

test('a market that falls short again comes back on the page, also when no sentence changes with it', async () => {
  const b = await open('#desk');
  b.double('.tr[data-market="GB"] [data-stock]');
  b.write('.rows input', '7900');
  b.key('Enter');
  b.click(b.button(/Minimise/, '[data-file="launch"] button'));
  b.click(b.button(/Agility/, '.di'));
  assert.deepEqual(b.all('.lr').map((one) => one.dataset.market), ['IT', 'CH']);
  b.command('z');
  b.settle();
  assert.deepEqual(b.all('.lr').map((one) => one.dataset.market), ['GB', 'IT', 'CH'], 'in its old place');
});

test('telling the customers is the other way, and it can be opened again', async () => {
  const b = await open('#write');
  const tops = [];
  b.tap(b.button(/^Tell customers/, '.decide button'));
  film(b, () => /Undo/.test(b.text('.decide')) && tops.push(b.one('.decide').getBoundingClientRect().top));
  assert.ok(tops.length && Math.max(...tops) - Math.min(...tops) < 0.6, 'Undo moved after it had come');
  assert.match(b.text('.page'), /We tell customers in the United Kingdom that some orders ship in week 6\./);
  assert.ok(task(b).classList.contains('done'));
  b.click(b.button(/^Undo/, '.decide button'));
  assert.match(b.text('.decide'), /^Move 1,700 units/);
  assert.equal(task(b).classList.contains('done'), false);
});

test('the choice that isn’t taken steps back as the other one is made', async () => {
  const b = await open('#write');
  const other = b.button(/^Tell customers/, '.decide button');
  decide(b);
  b.run(110);
  assert.ok(b.light(other) < 0.5);
  b.command('z');
  b.settle();
  assert.equal(b.light(b.button(/^Tell customers/, '.decide button')), 1);
});

test('a sentence somebody has written over is theirs', async () => {
  const b = await open('#write');
  new Pen(b).at('Nora recommends').type(' I have talked to the factory.');
  decide(b);
  b.settle();
  assert.match(b.text('.page'), /I have talked to the factory/);
  assert.match(b.text('.page'), /We moved 1,700 units/);
});

test('whoever looks as Aiko sees the decision, but can’t take it', async () => {
  const b = await open('#write');
  b.click(b.button(/^View$/, '.mi'));
  b.click(b.button(/View as Aiko/, '.menu button'));
  assert.match(b.text('.decide'), /Aiko can see this, but not decide it/);
  b.click(b.button(/^Move 1,700/, '.decide button'));
  assert.equal(stand(b), WAS);
  b.click('.as');
  assert.match(b.text('.decide'), /Tell customers week 6/);
});
