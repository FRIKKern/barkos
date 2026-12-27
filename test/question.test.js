import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './stand-in/browser.js';

/** ⌘K: asking, being answered, and leaving again. */

const answer = (b) => (b.has('.ans .av') ? b.text('.ans .av') : '');
const lines = (b) => b.all('.o');
/** How much there is of the question: 0 to 1. */
const seen = (b) => Number(b.element.querySelector('.ground').style.opacity || 0);

test('it can be written in from the first picture, and answers at once', async () => {
  const b = await open();
  b.command('k');
  assert.equal(b.document.activeElement, b.one('.cmd input'));
  assert.deepEqual([...new Set(b.all('.res .gl').map((head) => head.textContent))], ['Files', 'People']);
  assert.equal(lines(b).length, 8);
  b.ask('uk');
  assert.equal(lines(b).length, 5);
  assert.equal(b.all('.res .gl').map((head) => head.textContent).join(), 'Files,People,Actions');
  assert.match(answer(b), /^United KingdomShort1,615short6,200 in stock7,815 ordered14 days480 todayShipsWeek 4Price£129OwnerMateo CruzMove 1,700 units hereFrom February, as Nora recommends\./);
});

test('every line has its own answer, and there is something behind each of them', async () => {
  const b = await open();
  b.ask('uk');
  const answers = [];
  for (let i = 0; i < 5; i++) {
    answers.push(answer(b));
    b.key('ArrowDown');
  }
  assert.equal(new Set(answers).size, 5);
  assert.doesNotMatch(b.text('.res'), /box and manual|retail terms/);
  assert.match(answers[1], /^Mateo CruzSupply5markets, 2 not readyGermanyUnited KingdomNetherlandsSwitzerlandAustriaNow inLaunch marketsGo to Mateo/);
  assert.match(answers[2], /Yesit is enough6,200 becomes 7,900.*needs 1,615 more.*85 are left over/);
  assert.match(answers[4], /1,700units6,200 becomes 7,900.*79% becomes 101%/);
  assert.ok(lines(b)[0].classList.contains('on'), 'and round to the first again');
});

test('it finds what is there', async () => {
  const b = await open();
  const finds = (words) => (b.ask(words), b.settle(), [lines(b).length, answer(b)]);
  assert.match(finds('norw')[1], /182to spare.*PLN|182to spare/);
  assert.match(finds('still')[1], /Front page stillPicturesStateNot approvedTask forAiko MoriRemind Aiko/);
  assert.match(finds('view as')[1], /You are still the one at the keyboard/);
  assert.match(finds('poland')[1], /PLN 649/);
  assert.deepEqual(finds('zzz'), [0, '']);
  assert.equal(b.text('.res'), 'Nothing here called “zzz”');
  b.key('Enter');
  b.press('Enter', { metaKey: true });
  assert.ok(b.has('.cmd input'), 'Enter on nothing does nothing');
});

test('Enter goes there, and the desk has the keys again', async () => {
  const b = await open();
  b.ask('norw');
  b.key('Enter');
  assert.equal(b.has('.cmd'), false);
  assert.equal(b.all('.tr.on')[0].dataset.market, 'NO');
  assert.equal(b.document.activeElement, b.one('.rows'));
});

test('asked the same twice, it answers the same twice', async () => {
  const b = await open();
  b.ask('uk');
  const first = answer(b);
  assert.match(first, /^United Kingdom/);
  b.key('Escape');
  b.command('k');
  b.ask('uk');
  assert.equal(answer(b), first);
  assert.ok(b.button(/^Move 1,700/, '.ans .go'));
});

test('left without an answer, the keys are back where they were before it is out of sight', async () => {
  const b = await open();
  b.click('.tr[data-market="IT"]');
  b.command('k');
  b.run(200);
  b.press('Escape');
  b.press('ArrowDown');
  assert.equal(b.all('.tr.on')[0].dataset.market, 'DK');
});

test('Tab goes to the button and back, and resting on a line shows its answer', async () => {
  const b = await open();
  b.ask('uk');
  b.press('Tab');
  assert.equal(b.document.activeElement, b.one('.ans .go'));
  b.press('Tab');
  assert.equal(b.document.activeElement, b.one('.cmd input'));
  b.fire(lines(b)[1], 'pointermove');
  assert.match(answer(b), /^Mateo/);
  b.key('Escape');
  assert.match(b.text('.tr[data-market="GB"]'), /6,200/, 'looking changes nothing');
});

for (const [words, says] of [
  ['uk', /^United KingdomReady85to spare7,900 in stock7,815 ordered/],
  ['scout uk', /^ScoutAgent85to spare7,900 in stock.*has the stock it needs/],
  ['move units', /^Moved to the United KingdomReady1,700units7,900 in stock.*Cover101%/],
])
  test(`beside “Moved” nothing says that something is missing (${words})`, async () => {
    const b = await open();
    b.ask(words);
    b.settle();
    const button = b.one('.ans .go');
    const under = b.has('.ans .so') ? b.text('.ans .so') : '';
    b.press('Enter', { metaKey: true });
    let seenFor = 0;
    for (; b.has('.ans .av'); b.frame()) {
      if (/Moved$/.test(button.textContent)) seenFor += 1;
      assert.match(answer(b), says);
      assert.ok(button.isConnected, 'the button that was pressed is the one that answers');
      if (under) assert.equal(b.text('.ans .so'), under, 'what is under the button stays, so the button does too');
    }
    assert.ok(seenFor >= 12, 'long enough to be read');
  });

test('the picture of the still stays as it is approved', async () => {
  const b = await open();
  b.click(b.button(/^View$/, '.mi'));
  b.click(b.button(/View as Aiko/, '.menu button'));
  b.ask('still');
  b.settle();
  const picture = b.one('.ans img');
  b.press('Enter', { metaKey: true });
  assert.match(answer(b), /StateApproved/);
  assert.equal(b.one('.ans img'), picture);
});

test('a move can be taken back from here, and made again', async () => {
  const b = await open();
  const stock = () => b.text('.tr[data-market="GB"] [data-stock]');
  b.ask('uk');
  b.click('.ans .go');
  assert.match(stock(), /7,900/);
  b.ask('uk');
  assert.match(answer(b), /85to spare.*Undo the move/);
  b.click('.ans .go');
  assert.match(stock(), /6,200/);
  assert.match(b.text('.note'), /1,700 units taken back/);
  b.command('z');
  b.settle();
  assert.match(stock(), /7,900/, 'and that too can be undone');
});

test('Scout answers in the open sheet, and offers to do it', async () => {
  const b = await open();
  b.ask('scout uk');
  b.key('Enter');
  assert.match(b.text('.note'), /covers it, with 85 left over ?Move 1,700 units/);
  b.click('.note .bt');
  assert.match(b.text('.tr[data-market="GB"] [data-stock]'), /7,900/);
});

test('one window can be given to one person', async () => {
  const b = await open();
  b.click(b.button(/^Share$/, '[data-file="markets"] button'));
  assert.match(b.text('.res'), /Share Launch markets with/);
  assert.doesNotMatch(b.text('.res'), /You|Mateo/);
  b.ask('pri');
  assert.match(answer(b), /Priya Nair.*Share with Priya/);
  b.key('Enter');
  assert.equal(b.has('.cmd'), false);
  assert.match(b.win('markets').querySelector('.pp').textContent, /P$/);
});

/*
 * Two wishes pull against each other here. Words that have gone before the panel thins leave it empty for a moment, and
 * words that stay as clear as the panel lie over the desk's. So they are measured together: what is seen of the one text
 * times what is seen of the other never comes above 0.065. A quarter of each is a breath of grey; half of each is a mess.
 */
test('it comes as one with the ground behind it, never dark alone, never empty, and never two clear sets of words', async () => {
  const b = await open();
  const parts = () => {
    const panel = b.element.querySelector('.cmd');
    return { ground: seen(b), panel: panel ? b.light(panel) : 0, words: panel ? b.light(panel.children[0]) : 0 };
  };
  let last = 0;
  const look = (ms, soft) => {
    for (let t = 0; t < ms; t += 17) {
      b.frame();
      const { ground, panel, words } = parts();
      assert.ok(ground <= panel + 0.001, `dark alone: ${ground} behind a panel of ${panel}`);
      const behind = (1 - ground) * (1 - panel);
      assert.ok(words * behind <= 0.065, `the words of the desk show through: ${words} over ${behind}`);
      assert.ok(panel < 0.4 || words >= panel * 0.25, `an empty panel: ${words} of its words in a panel of ${panel}`);
      if (soft) assert.ok(last - ground < 0.3, 'a jump to full light');
      last = ground;
    }
  };
  b.command('k');
  look(150);
  assert.equal(parts().words, 1);
  b.press('Escape');
  look(60, true);
  const there = seen(b);
  b.command('k');
  assert.ok(Math.abs(seen(b) - there) < 0.001, 'asked again on its way out, it comes back from where it is');
  look(150);
  b.press('Escape');
  look(200, true);
  assert.equal(b.has('.cmd'), false);
});

test('it turns round from where it is, and ten quick turns end where the last one says', async () => {
  const b = await open();
  b.command('k');
  b.run(70);
  const there = seen(b);
  b.press('Escape');
  assert.ok(Math.abs(seen(b) - there) < 0.001);
  b.frame();
  assert.ok(seen(b) < there);
  for (let i = 0; i < 9; i++) {
    b.command('k');
    b.run(25);
  }
  b.settle();
  assert.equal(b.has('.cmd'), true);
  assert.equal(seen(b), 1);
  b.tap('.veil');
  b.settle();
  assert.equal(b.has('.cmd'), false);
});

test('the ground is painted ahead, a little at a time, and again when something has changed', async () => {
  const b = await open();
  const { backdrop } = b.desk;
  let steps = 0;
  b.window.requestIdleCallback = (paint) => {
    steps += 1;
    b.window.setTimeout(() => paint({ timeRemaining: () => 0 }), 1);
  };
  b.run(2000);
  assert.ok(backdrop.isPainted);
  assert.ok(steps > 10, `painted in ${steps} steps`);
  b.tap('.tr[data-market="IT"]');
  await null;
  assert.equal(backdrop.isPainted, false);
  b.command('k');
  assert.ok(backdrop.isPainted, 'asked at once, it is painted then');
  assert.equal(b.element.querySelector('.ground').style.visibility, 'visible');
});

test('a browser that can’t blur a picture gets the same look in another way', async () => {
  const b = await open();
  b.document.canPaint = false;
  b.command('k');
  assert.ok(b.element.classList.contains('soft'));
  b.press('Escape');
  b.settle();
  assert.equal(b.element.classList.contains('soft'), false);
});

test('after the desk has been quiet a canvas without a blur still gives way to the style sheet', async () => {
  const b = await open();
  const pen = { drawImage() {}, roundRect() {} };
  b.desk.backdrop.canvas.getContext = () => pen;
  b.run(2000);
  b.command('k');
  assert.ok(b.element.classList.contains('soft'));
  assert.equal(b.one('.ground').style.visibility, 'hidden');
  assert.ok(!('filter' in pen));
});

test('a canvas that cannot draw the rounded windows also leaves search to the style sheet', async () => {
  const b = await open();
  b.document.pen.roundRect = undefined;
  b.command('k');
  assert.ok(b.element.classList.contains('soft'));
  assert.equal(b.one('.ground').style.visibility, 'hidden');
});
