import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onTopOf } from '../src/store/edits.js';
import { kelvin } from '../src/store/kelvin.js';
import { here } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Place } from '../src/store/place.js';
import { talkHere } from '../src/talk/here.js';
import { takesTheClock } from './help/hand.js';
import { breath } from './help/pages.js';
import { begin, open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';

/** BarkBot on the desk: what it says is said once, what that rests on is always as it is now, and it never pretends. */

const WIN = '.win[data-file="barkbot"]';
const OFF = /isn’t connected to this desk yet/;

/** A desk with BarkBot open, and its door. @param {any} [how] `door` is another door than the one in this page */
async function sit({ address = '#write', door = talkHere, place = new Place({ docs: kelvin() }), isOpen = true, ...how } = {}) {
  let talk;
  const { browser: b, opened } = begin({ address, ...how }, async ({ motion }) => {
    const store = Object.assign(new MemoryStore({ line: here(place), me: { id: 'you', name: 'You' } }), { began: kelvin() });
    talk = door(store, motion);
    return { store, talk };
  });
  await opened;
  if (isOpen) b.desk.open('barkbot');
  const rest = async () => { for (let i = 0; i < 4; i++) await breath(), b.settle(); };
  await rest();
  return Object.assign(takesTheClock(b), { place, rest, talk });
}

const field = (b) => b.one(`${WIN} textarea`);
const put = (b, words) => b.write(`${WIN} textarea`, words);
const ask = (b, words) => (field(b).focus(), put(b, words), b.press('Enter'));
const cites = (b, type, box = b.one(WIN)) => box.querySelectorAll('.cite').filter(({ dataset }) => dataset.type === type);
const stock = (b, box) => cites(b, 'market', box).find(({ dataset }) => dataset.id === 'GB' && dataset.field === 'stock');
const says = (one) => one.textContent.replace(/\s+/g, ' ').trim();
/** What was said, without what it rests on. */
const sentences = (b) => b.all(`${WIN} .barkbot p`).map((one) => one.childNodes.filter((node) => node.nodeType === 3).map((node) => node.data).join('…'));
const lines = (one) => one.querySelectorAll('p').map(says);
const answers = (b) => b.all(`${WIN} .barkbot`).map((one) => lines(one).join(' '));
const last = (b) => answers(b).at(-1);
const restock = (b, units) => b.desk.commit({ label: 'Change stock', edits: [onTopOf(b.desk.content.one('market', 'GB'), { stock: units })] });
const go = (b, id) => b.click(`${WIN} [data-talk="${id}"]`);

test('something cited opens the right file at the right place, also when that is open already and shows something else', async () => {
  const b = await sit();
  const table = () => b.desk.windows.get('markets')?.work.sheet;
  assert.equal(table(), undefined);
  b.click(cites(b, 'market').find(({ dataset }) => dataset.id === 'CH'));
  assert.deepEqual([b.desk.windows.front().id, table().chosen, b.text('.win[data-file="markets"] .tr.on .code')], ['markets', 'CH', 'CH']);
  table().choose('DE');
  b.click(b.button(/^Not ready/, '.seg button'));
  b.desk.open('barkbot');
  b.click(stock(b));
  assert.deepEqual([b.desk.windows.front().id, table().chosen], ['markets', 'GB']);

  const page = b.one('.win[data-file="launch"] .page');
  page.scrollTop = 2000;
  b.tap(cites(b, 'decision').at(-1));
  const what = b.all('.win[data-file="launch"] [data-para]').find(({ dataset }) => dataset.para === 'launch-what');
  assert.ok(b.light(what) < 0.6, 'it comes up, so the eye finds it');
  b.settle();
  const [line, box] = [what, page].map((one) => one.getBoundingClientRect());
  assert.equal(b.desk.windows.front().id, 'launch');
  assert.ok(line.top >= box.top && line.top < box.bottom, `the paragraph stands at ${line.top}, and the page from ${box.top} to ${box.bottom}`);

  b.desk.open('barkbot');
  go(b, 'left');
  b.click(cites(b, 'task').find(({ dataset }) => dataset.id === 'press'));
  assert.equal(b.desk.windows.front().id, 'tasks');
  assert.deepEqual(b.all('.tk1.on').map(({ dataset }) => dataset.task), ['press']);
});

test('the paragraph an answer led to is marked until you press or write on the page, whatever others write in it', async () => {
  const b = await sit();
  const marked = () => b.all('.page .cited').map(({ dataset }) => dataset.para);
  const lead = () => (b.desk.open('barkbot'), b.click(cites(b, 'decision').at(-1)), b.settle(), marked());
  assert.deepEqual(marked(), []);
  assert.deepEqual(lead(), ['launch-what']);
  const nora = await sit({ place: b.place });
  const pen = new Pen(nora);
  pen.into(nora.one('[data-para="launch-what"]'), 0);
  pen.type('Now: ');
  for (let i = 0; i < 40; i++) nora.run(50), await breath(); // it is sent when she has stopped for a moment
  await b.rest();
  assert.ok(b.all('.page [data-para]').some((one) => /^Now:/.test(one.textContent)), 'what somebody else wrote is here');
  assert.deepEqual(marked(), ['launch-what']);
  b.click('[data-para="launch-stand"]');
  assert.deepEqual(marked(), []);
  assert.deepEqual(lead(), ['launch-what'], 'led there again, it is marked again');
  const mine = new Pen(b);
  mine.into(b.one('[data-para="launch-stand"]'), 0);
  assert.deepEqual(marked(), ['launch-what']);
  mine.type('x');
  assert.deepEqual(marked(), []);
});

test('a number that changes is the same in the table and in the answer in every picture, and what was said stands', async () => {
  const b = await sit();
  b.desk.open('markets');
  await b.rest();
  const before = [answers(b), sentences(b)];
  assert.equal(says(stock(b)), 'United Kingdom 6,200');
  restock(b, 7000);
  const seen = new Set();
  for (let i = 0; i < 90; i++) {
    b.frame();
    const figure = stock(b).querySelector('.n').textContent;
    assert.equal(figure, b.text('.tr[data-market="GB"] [data-stock-now]'));
    seen.add(figure);
  }
  assert.ok(seen.size > 5, 'it travels');
  assert.equal(says(stock(b)), 'United Kingdom 7,000 was 6,200');
  assert.deepEqual(sentences(b), before[1]);
  b.desk.undo();
  await b.rest();
  assert.deepEqual([answers(b), sentences(b)], before, 'taken back, nothing “was”');
});

test('each line of an answer is a paragraph of its own, also while it comes, and a line you wrote yourself is not', async () => {
  const b = await sit();
  ask(b, 'What blocks the launch?');
  const box = b.all(`${WIN} .barkbot`).at(-1);
  const seen = [];
  for (let i = 0; i < 200 && box.getAttribute('aria-busy') === 'true'; i++) {
    b.run(20);
    seen.push(lines(box));
  }
  const whole = lines(box);
  assert.deepEqual(whole.map((line) => line.split(' ').slice(0, 3).join(' ')), ['This is what', 'The United Kingdom', 'Italy is short:', 'Switzerland waits for', 'Whether to move']);
  assert.ok(new Set(seen.map(({ length }) => length)).size > 3, 'they come one after the other');
  for (const some of seen) some.forEach((line, i) => assert.ok(whole[i].startsWith(line) && (i === some.length - 1 || line === whole[i]), `“${line}” is the beginning of “${whole[i]}”`));
  ask(b, 'What blocks\n\nthe launch?');
  await b.rest();
  assert.deepEqual(b.all(`${WIN} .you`).at(-1).querySelectorAll('p').map((one) => one.textContent), ['What blocks\n\nthe launch?']);
  assert.deepEqual(lines(b.all(`${WIN} .barkbot`).at(-1)), whole);
});

test('a figure whose country the sentence has said stands alone, for the eye, also after it has changed', async () => {
  const b = await sit();
  const isAlone = () => [stock(b).classList.contains('bare'), stock(b).querySelectorAll('svg').length, stock(b).getAttribute('title'), stock(b).querySelector('.at').textContent];
  assert.deepEqual(isAlone(), [true, 0, 'United Kingdom', 'United Kingdom'], 'whoever hears the page is still told which country');
  restock(b, 7000);
  await b.rest();
  assert.deepEqual(isAlone(), [true, 0, 'United Kingdom', 'United Kingdom']);
  const units = cites(b, 'decision').find(({ dataset }) => dataset.field === 'units');
  assert.deepEqual([units.classList.contains('bare'), units.querySelectorAll('svg').length], [false, 1], 'and what the sentence hasn’t named says what it is');
});

test('a tick turns in the answer too, and a thing that is deleted says so and opens nothing', async () => {
  const b = await sit();
  go(b, 'left');
  const task = () => cites(b, 'task').find(({ dataset }) => dataset.id === 'press');
  b.click(b.all('.tk1').find((one) => /press list/.test(one.textContent)));
  await b.rest();
  assert.equal(says(task()), 'Write to the press list Done was Open');
  go(b, 'unblock');
  const { pace } = b.desk; // nothing on the desk deletes a market, but it can be gone from the store
  for (const watcher of [...pace.watchers]) if (watcher.truth?.[0]?.type === 'market') pace.arrive(watcher, watcher.truth.filter(({ id }) => id !== 'GB'));
  await b.rest();
  assert.equal(says(stock(b)), 'United Kingdom gone was 6,200');
  b.click(stock(b));
  b.press('Enter');
  assert.equal(b.desk.windows.front().id, 'barkbot');
  assert.equal(b.desk.windows.list.some(({ id }) => id === 'markets'), false);
});

test('an answer comes a few words at a time in the conversation it was asked in, and what is half written stays where it was', async () => {
  const b = await sit();
  go(b, 'left');
  ask(b, 'Who has work left?');
  assert.deepEqual([b.all(`${WIN} .you`).map(says).at(-1), field(b).value], ['Who has work left?', '']);
  const early = last(b);
  assert.ok(early.length > 0 && early.length < 20, `the first words are there at once: “${early}”`);
  b.run(60);
  assert.ok(last(b).startsWith(early) && last(b).length > early.length);
  put(b, 'And what if');
  const count = b.talk.all().map(({ messages }) => messages.length);
  go(b, 'unblock');
  assert.deepEqual([field(b).value, answers(b).length], ['', 2]);
  put(b, 'Something else');
  await b.rest();
  assert.equal(answers(b).length, 2, 'nothing has come in here');
  assert.deepEqual(b.talk.all().map(({ messages }) => messages.length), count);
  b.click(`${WIN} [data-window-act="close"]`);
  b.desk.open('barkbot');
  await b.rest();
  assert.equal(field(b).value, 'Something else', 'also when the window has been closed');
  go(b, 'left');
  assert.match(last(b), /^These tasks are still open\. .*Nora: Write to the press list Open$/);
  assert.deepEqual([field(b).value, b.one(`${WIN} .barkbot`).getAttribute('aria-busy')], ['And what if', 'false']);
});

test('whatever else is asked gets an honest answer, letters are letters, and an empty field offers what can be answered', async () => {
  const b = await sit();
  const offers = () => b.all(`${WIN} .offers button`);
  assert.deepEqual(offers().map(says), ['What blocks the launch?', 'What if we move the 1,700 units?', 'Who has work left?']);
  assert.equal(b.light(offers()[0]), 1);
  put(b, 'x');
  assert.equal(b.light(offers()[0]), 0, 'they give way, and keep their room');
  for (const words of ['What blocks the sun?', 'What if we move the 1,700 units to Norway?', '<b>Who</b> has work left & <img src=x>?']) {
    ask(b, words);
    await b.rest();
    assert.equal(b.all(`${WIN} .you`).at(-1).textContent, words);
    assert.match(last(b), OFF);
  }
  assert.equal(b.all(`${WIN} .said-here b, ${WIN} .said-here img, ${WIN} .talks img`).length, 0);
  assert.match(b.one(`${WIN} .talks .one.on`).textContent, /<img src=x>/);
  b.click(offers()[1]);
  await b.rest();
  assert.match(last(b), /^The United Kingdom gets February batch 1,700 more\..* That is enough\./);
});

test('without a door the window says so: no conversations and no field, and ⌘K offers no question', async () => {
  const b = await open('#desk');
  b.click(b.all('.di').find((one) => one.dataset.app === 'barkbot'));
  assert.match(b.text(`${WIN} .app`), OFF);
  assert.deepEqual([b.has(`${WIN} textarea`), b.has(`${WIN} .talks`), b.has(`${WIN} .app button`)], [false, false, false]);
  b.ask('barkbot');
  assert.deepEqual(b.all('.o .nm').map(says), ['BarkBot']);
});

test('looking back, what is cited is as it was, the same conversation stands there, and nothing can be asked', async () => {
  const b = await sit();
  restock(b, 7000);
  await b.rest();
  go(b, 'left');
  go(b, 'unblock');
  ask(b, 'What blocks the launch?');
  await b.rest();
  const log = b.one(`${WIN} .log`);
  log.scrollTop = 120;
  const asked = b.talk.all();
  b.draw(24);
  const then = () => b.was('barkbot');
  assert.equal(says(stock(b, then())), 'United Kingdom 7,000');
  b.pull(48);
  assert.deepEqual(cites(b, 'market', then()).filter(({ dataset }) => dataset.id === 'GB' && dataset.field === 'stock').map(says), Array(3).fill('United Kingdom 6,200'), 'and nothing “was”: the last answer had not been given');
  assert.deepEqual(then().querySelectorAll('.you').map(says), b.all(`${WIN} .you`).filter((one) => !then().contains(one)).map(says));
  assert.equal(then().querySelector('.log').scrollTop, 120);
  assert.equal(then().querySelectorAll('textarea, .offers, .send').length, 0);
  assert.ok(b.talk.all() === asked, 'the door was left alone');
  b.letGo();
  assert.equal(says(stock(b)), 'United Kingdom 7,000 was 6,200');
});

test('with reduced motion the whole answer comes at once, whoever gives it', async () => {
  const b = await sit({ calm: true });
  ask(b, 'Who has work left?');
  assert.match(last(b), /^These tasks are still open\. .*Nora: Write to the press list Open$/);
  let listen;
  const message = (parts, isDone) => ({ id: 'one', title: 'One', messages: [{ id: 'm', by: 'barkbot', parts, isDone }] });
  const far = await sit({ calm: true, door: () => ({ all: () => [message([], false)], offers: () => [], ask() {}, follow: (_, tell) => ((listen = tell), tell(message(['Half ', 'an '], false)), () => {}) }) });
  assert.equal(last(far), '');
  listen(message(['Half ', 'an ', 'answer'], true));
  assert.equal(last(far), 'Half an answer');
});

test('whoever is at the end follows the answer, and whoever has gone back to read stays there', async () => {
  const b = await sit();
  const log = b.one(`${WIN} .log`);
  Object.defineProperties(log, { clientHeight: { value: 300 }, scrollHeight: { get: () => 400 + log.textContent.length } });
  const scroll = (top) => ((log.scrollTop = top), b.fire(log, 'scroll'));
  const isAtEnd = () => log.scrollTop >= log.scrollHeight - 300;
  scroll(log.scrollHeight - 300);
  ask(b, 'Who has work left?');
  b.run(200);
  assert.ok(isAtEnd());
  scroll(40);
  b.run(200);
  assert.equal(log.scrollTop, 40);
  await b.rest();
  assert.equal(log.scrollTop, 40);
  ask(b, 'What blocks the launch?');
  assert.ok(isAtEnd(), 'what you ask yourself is seen');
});

/** The conversation gets the room the field leaves, can't be rolled past its end, and tells of a roll in the next picture: as in a browser. */
function rolls(b) {
  const log = b.one(`${WIN} .log`);
  const room = () => 400 - 28 * b.all(`${WIN} .offers button`).length - 22 * field(b).value.split('\n').length;
  const end = () => 600 + log.textContent.length - room();
  let top = 0;
  Object.defineProperties(log, {
    clientHeight: { get: room },
    scrollHeight: { get: () => end() + room() },
    scrollTop: { get: () => (top = Math.min(top, end())), set: (to) => (top = Math.max(0, Math.min(to, end()))) },
  });
  return { log, picture: () => b.fire(log, 'scroll'), fromEnd: () => end() - log.scrollTop };
}

test('a conversation opens at its end, whatever the field under it takes of the room', async () => {
  let asks = [];
  const b = await sit({ door: (store, motion) => ({ ...talkHere(store, motion), offers: () => asks }) });
  const { fromEnd, picture } = rolls(b);
  asks = ['What blocks the launch?', 'What if we move the 1,700 units?', 'Who has work left?'];
  go(b, 'left');
  assert.equal(fromEnd(), 0, 'with what can be asked');
  picture();
  put(b, 'one\ntwo\nthree\nfour\nfive');
  go(b, 'unblock');
  picture();
  go(b, 'left');
  assert.equal(fromEnd(), 0, 'with five lines half written');
});

test('the field that grows while an answer comes takes nobody away from the end, and going back still does', async () => {
  const b = await sit();
  const { log, fromEnd, picture } = rolls(b);
  go(b, 'left');
  ask(b, 'Who has work left?');
  b.run(60);
  put(b, 'And\nthen\nwhat');
  picture(); // of the roll before the field grew
  b.run(60);
  assert.equal(fromEnd(), 0, 'the answer is followed');
  picture();
  log.scrollTop -= 30;
  picture();
  const { scrollTop } = log;
  await b.rest();
  assert.equal(log.scrollTop, scrollTop, 'whoever reads is left in peace');
  log.scrollTop += 10;
  picture();
  put(b, 'And');
  assert.ok(fromEnd() > 2);
  ask(b, 'What blocks the launch?');
  assert.equal(fromEnd(), 0);
});

test('Enter asks, Shift and Enter make a line, and a letter that is being put together is left alone', async () => {
  const b = await sit();
  const count = () => b.all(`${WIN} .you`).length;
  const before = count();
  field(b).focus();
  put(b, 'Who has work left?');
  assert.equal(Boolean(b.press('Enter', { shiftKey: true }).prevented), false);
  assert.equal(Boolean(b.press('Enter', { isComposing: true }).prevented), false);
  assert.equal(count(), before);
  assert.ok(b.press('Enter').prevented);
  b.press('Enter');
  assert.equal(count(), before + 1, 'and an empty field asks nothing');
  const changes = b.place.changes.size;
  restock(b, 7000);
  await b.rest();
  field(b).focus();
  b.press('z', { metaKey: true });
  await b.rest();
  assert.equal(b.place.changes.size, changes + 1, '⌘Z belongs to the field, and takes nothing back on the desk');
});

test('the keys are in the field when it is opened with a mouse, and not after a finger', async () => {
  const b = await sit({ isOpen: false });
  const icon = b.all('.di').find((one) => one.dataset.app === 'barkbot');
  b.click(icon);
  assert.ok(b.document.activeElement === field(b));
  b.click(`${WIN} [data-window-act="close"]`);
  b.fire(icon, 'pointerdown', { ...b.middle(icon), pointerType: 'touch' });
  b.fire(icon, 'pointerup', { ...b.middle(icon), pointerType: 'touch' });
  b.fire(icon, 'click', b.middle(icon));
  b.settle();
  assert.ok(b.has(WIN) && b.document.activeElement !== field(b));
});

test('⌘K asks a question for you, and in a narrow window the list leads back to the conversation', async () => {
  const b = await sit({ isOpen: false });
  b.ask('who has');
  b.key('Enter');
  await b.rest();
  assert.match(last(b), /^These tasks are still open\./);
  assert.ok(b.document.activeElement === field(b));
  const isListing = () => b.one(`${WIN} .bot`).classList.contains('listing');
  b.click(`${WIN} [data-act="list"]`);
  assert.deepEqual([isListing(), b.document.activeElement.dataset.talk], [true, 'unblock']);
  go(b, 'left');
  assert.equal(isListing(), false);
  b.desk.open('files');
  assert.equal(b.all('.win.files .tr .tx').map(says).includes('BarkBot'), false, 'and it is an app, not a file');
});
