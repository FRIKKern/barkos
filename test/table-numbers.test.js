import assert from 'node:assert/strict';
import { test } from 'node:test';
import { howItStands } from '../src/launch/markets.js';
import { count } from '../src/launch/words.js';
import { onTopOf } from '../src/store/edits.js';
import { cell, change, row, starts, writes } from './help/table.js';
import { open } from './stand-in/browser.js';

/** The numbers in the table: what is written stands there at once, and the sums say the same as the page. */

/** What everything says about the United Kingdom, in every picture until all is still. */
const film = (b, id = 'GB') => {
  const seen = [];
  for (let i = 0; i < 60; i++) {
    b.frame();
    seen.push([cell(b, id).querySelector('[data-stock-now]')?.textContent, b.text('[data-figure]'), b.text('.say'), row(b, id).querySelector('.st').textContent, b.text('[data-waiting]')].join(' | '));
  }
  return [...new Set(seen)];
};

const ways = {
  Enter: (b) => b.key('Enter'),
  'a press elsewhere': (b) => b.click(row(b, 'NO')),
  'Done on a keypad': async (b) => (b.one('.rows input').blur(), await null),
};
for (const [how, leaves] of Object.entries(ways))
  for (const [number, says] of [['7900', '7,900 | 493 | units missing in one market | Ready | 2 not ready'], ['5200', '5,200 | 3,108 | units missing in two markets | Short | 3 not ready']])
    test(`${number} is written and left with ${how}: no picture shows another number, there or anywhere else`, async () => {
      const b = await open();
      writes(b, 'GB', number);
      await leaves(b);
      assert.deepEqual(film(b), [says]);
      b.command('z');
      const back = film(b);
      assert.ok(back.length > 5, 'taken back, it is seen to travel');
      assert.match(back.at(-1), /^6,200 \| 2,108 /);
    });

test('saved while you stay in the field, the sums and the page have the number in the next picture', async () => {
  const b = await open();
  writes(b, 'GB', '7900');
  b.command('s');
  assert.ok(b.has('.rows input'));
  b.frame();
  assert.deepEqual([b.text('[data-figure]'), b.text('[data-waiting]')], ['493', '2 not ready']);
  b.key('Escape');
  assert.deepEqual(film(b), ['7,900 | 493 | units missing in one market | Ready | 2 not ready']);
});

test('what is on its way from somebody else lands with the number you write, and stays there', async () => {
  const b = await open();
  writes(b, 'GB', '7900');
  starts(b, 'IT', 2600);
  assert.notEqual(cell(b, 'IT').textContent, '2,600');
  b.key('Enter');
  assert.deepEqual(film(b, 'IT'), ['2,600 | 293 | units missing in one market | Short | 2 not ready']);
});

test('the table counts as many short markets as the page names, and customs are never a market that is short', async () => {
  const b = await open();
  const agrees = (says, papers) => {
    assert.equal(b.text('.say'), says);
    assert.equal(b.text('[data-papers]'), papers);
    const stand = howItStands(b.desk.content.all('market'));
    const [, names = ''] = /\. (?:The )?([^.]*?) (?:is|are) short/.exec(stand) ?? [];
    const named = names ? names.split(/, | and /).length : 0;
    assert.equal(named ? `units missing in ${count(named)} market${named > 1 ? 's' : ''}` : '', /missing/.test(says) ? says : '', stand);
  };
  agrees('units missing in two markets', '2,206 wait for customs ·');
  change(b, 'GB', '7900');
  agrees('units missing in one market', '2,206 wait for customs ·');
  change(b, 'IT', '2893');
  agrees('orders wait for customs papers', '');
  assert.match(b.text('.sum'), /^2,206orders wait for customs papers47,754 of 49,960/);
  change(b, 'CH', '1');
  agrees('units missing in one market', '');
  assert.equal(b.text('[data-figure]'), '2,205');
  change(b, 'CH', '2206');
  agrees('units to spare, every market is ready', '');
});

test('a market that gets its first units, or loses its last, is never said to be a little short on the way', async () => {
  const b = await open();
  const all = new Set();
  for (const [stock, says] of [[2500, '2,500 | 2,108 | units missing in two markets | Ready | 2 not ready'], [0, '0 | 2,108 | units missing in two markets | Customs | 3 not ready']]) {
    b.store.commit({ label: 'Theirs', edits: [onTopOf(b.desk.content.one('market', 'CH'), { stock })] });
    b.frame();
    for (const one of film(b, 'CH')) all.add(one);
    assert.ok(all.has(says), [...all].join('\n'));
  }
  assert.equal(all.size, 2, [...all].join('\n'));
});
