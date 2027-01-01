import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, lend, set, until, visit } from './help/lent.js';
import { TASKS, write } from './help/new-task.js';
import { writes } from './help/table.js';
import { Pen } from './stand-in/pen.js';
import { browserNet } from './store/browser-net.js';
import { No } from './store/fake-documents.js';

/**
 * Whoever signs out leaves nothing of theirs in the browser, in any tab, and is asked first when something isn't saved. A sign-in that
 * ends by itself takes nothing.
 */

const ASKS = /^Some of your changes are not saved\. Stay and save them, or sign out and delete them\./;
const CARD = '.leaves';
const come = async (park, id, how) => {
  const b = await comeIn(park, id, { address: '#write', ...how });
  return Object.assign(b, { pen: new Pen(b) });
};
/** The same person in the same browser, who has signed in once more in another tab. */
const besides = (park, b, how) => come(park, 'nora', { kept: { ...b.kept, session: undefined }, ...how });
const signsOut = (b) => {
  b.click('.lent');
  b.click(b.button(/^Sign Out$/, '.menu button'));
};
const asked = (b) => until(b, () => b.has(CARD), 'she is asked');
const isOut = (b) => until(b, () => b.window.reloaded, 'the tab is signed out');
const yes = (b) => b.click(b.button(/^Sign out and delete$/, `${CARD} button`));
/** Everything the browser has, whoever wrote it. */
const lies = (b) => [...Object.keys(b.kept.local), ...Object.keys(b.kept.session)];
/** The page goes, as a browser tells it, and has the time to do one last thing. */
const goes = (b) => b.window.listeners.get('pagehide').forEach((tell) => tell({}));
const saved = (park, words) => park.store.list('osPassage').some(({ text }) => text.includes(words));
const breath = (ms = 60) => new Promise((go) => setTimeout(go, ms));

test('with everything saved she is out at once, in every tab, and nothing lies in the browser', async () => {
  const park = await lend();
  const one = await come(park, 'nora');
  const two = await besides(park, one);
  one.pen.at('Nora recommends').type(' The last word.');
  signsOut(one);
  await isOut(one);
  assert.equal(one.has(CARD), false, 'what was on its way got through, so there was nothing to ask about');
  assert.ok(saved(park, 'The last word.'));
  await isOut(two);
  await until(two, () => park.sessions.size === 0, 'neither key is any good');
  for (const b of [one, two]) goes(b);
  assert.deepEqual([...lies(one), ...lies(two)], []);
});

test('something isn’t saved in another tab: she is asked, and Stay leaves everything as it is in both', async () => {
  const park = await lend();
  const one = await come(park, 'nora');
  const two = await besides(park, one);
  one.desk.open('markets');
  two.desk.open('markets');
  writes(two, 'GB', '4300');
  const before = lies(two);
  signsOut(one);
  await asked(one);
  assert.match(one.text(CARD), ASKS);
  assert.equal(one.document.activeElement.textContent, 'Stay');
  one.key('Enter');
  assert.equal(one.has(CARD), false);
  await breath();
  assert.deepEqual([one.window.reloaded, two.window.reloaded], [false, false]);
  assert.deepEqual(lies(two), before);
  assert.equal(two.one('.rows input').value, '4300');
  two.key('Enter');
  await until(two, () => park.units() === 4300, 'and she can save it');
  signsOut(one);
  await isOut(one);
});

test('she signs out and deletes: both tabs are out, and nothing comes back when their pages go', async () => {
  const park = await lend();
  const one = await come(park, 'nora');
  const two = await besides(park, one);
  const units = park.units();
  two.desk.open('markets');
  writes(two, 'GB', '4300');
  two.net.pull();
  two.pen.at('Nora recommends').type(' Not for the next one.');
  one.net.pull();
  await until(one, () => one.store.state === 'offline' && two.store.state === 'offline', 'the net is gone');
  one.desk.open('markets');
  set(one, 'DE', 9000);
  signsOut(one);
  await asked(one);
  yes(one);
  await isOut(one);
  await isOut(two);
  two.desk.saveAll();
  for (const b of [one, two]) goes(b);
  assert.deepEqual([...lies(one), ...lies(two)], []);
  one.net.cut = two.net.cut = false;
  await breath(200);
  assert.deepEqual([park.units(), park.units('DE') === 9000, saved(park, 'Not for the next one.')], [units, false, false], 'and nothing is sent when the net is back');
  const later = await come(park, 'nora', { kept: one.kept });
  later.desk.open('markets');
  assert.equal(later.has('.rows input'), false);
  assert.ok(!later.all('.col [data-para]').some((para) => /Not for the next one/.test(para.textContent)));
});

test('without a net she is asked at once, and nobody else finds her words afterwards', async () => {
  const park = await lend();
  const nora = await come(park, 'nora');
  nora.net.pull();
  nora.pen.at('Nora recommends').type(' Mine.');
  await until(nora, () => nora.store.state === 'offline', 'offline');
  signsOut(nora);
  assert.ok(nora.has(CARD));
  yes(nora);
  await isOut(nora);
  goes(nora);
  nora.store.close();
  nora.window.navigator.locks.goes();
  nora.net.cut = false;
  assert.deepEqual(lies(nora), []);
  const mateo = await come(park, 'mateo', { kept: nora.kept });
  assert.ok(!mateo.document.body.textContent.includes('Mine.'));
});

/** The sign-in ends by itself while a number is half written and words wait. She presses `where`, and signs in again. */
const endsAndIsBack = async (where) => {
  const park = await lend();
  const nora = await come(park, 'nora');
  nora.desk.open('markets');
  writes(nora, 'GB', '4300');
  park.sessions.clear();
  nora.pen.at('Nora recommends').type(' And after.');
  await until(nora, () => nora.store.state === 'stuck', 'it has ended');
  const before = lies(nora).filter((name) => /draft|waiting/.test(name)).length;
  assert.ok(before >= 2);
  nora.click(nora.button(/Sign in again/, where));
  assert.equal(nora.has(CARD), false, 'nobody is asked whether to delete anything');
  await isOut(nora);
  goes(nora);
  nora.store.close();
  nora.window.navigator.locks.goes();
  const later = await come(park, 'nora', { kept: nora.kept });
  later.desk.open('markets');
  await until(later, () => saved(park, 'And after.'), 'her words are saved');
  return { park, later };
};

test('the sign-in ends by itself: she has everything when she has signed in again, and the number is still half written', async () => {
  const { park, later } = await endsAndIsBack('.note button');
  assert.equal(later.one('.rows input').value, '4300');
  assert.notEqual(park.units(), 4300);
});

test('one press in the menu bar is enough to sign in again, also when the same press saves the number she was writing', async () => {
  const { park, later } = await endsAndIsBack('.net');
  await until(later, () => park.units() === 4300, 'the number is saved');
  assert.equal(later.has('.rows input'), false);
});

test('Sign Out in the menu after the sign-in has ended is still Sign Out: she is asked, and then nothing is left', async () => {
  const park = await lend();
  const nora = await come(park, 'nora');
  park.sessions.clear();
  nora.pen.at('Nora recommends').type(' And after.');
  await until(nora, () => nora.store.state === 'stuck', 'it has ended');
  signsOut(nora);
  await asked(nora);
  yes(nora);
  await isOut(nora);
  goes(nora);
  assert.deepEqual(lies(nora), []);
});

test('every kind is asked about: a number, a task that waits on its line, and a change that waits for the net', async () => {
  const kinds = {
    'a number': (b) => (b.desk.open('markets'), writes(b, 'GB', '4300')),
    'a task': (b) => (b.desk.open('tasks'), write(b, 'Call the pri'), b.key('Escape'), assert.match(b.text(`${TASKS} .tkn`), /Call the pri/)),
    'a change': (b) => (b.desk.open('markets'), b.net.pull(), set(b, 'GB', 4300)),
  };
  for (const [what, does] of Object.entries(kinds)) {
    const park = await lend();
    const b = await come(park, 'nora');
    does(b);
    signsOut(b);
    await until(b, () => b.has(CARD) || b.window.reloaded, what);
    assert.ok(b.has(CARD), what);
    yes(b);
    await isOut(b);
    goes(b);
    assert.deepEqual(lies(b), [], what);
  }
});

test('a number she is in the middle of stays in the field while the menu is open and she is asked', async () => {
  const park = await lend();
  const b = await come(park, 'nora');
  const units = park.units();
  b.desk.open('markets');
  writes(b, 'GB', '4300');
  signsOut(b);
  await asked(b);
  b.key('Escape');
  assert.equal(b.one('.rows input').value, '4300');
  assert.equal(b.document.activeElement, b.one('.rows input'), 'and she goes on where she was');
  assert.equal(park.units(), units);
});

test('the question has the keys: Tab goes between its two answers, and a press beside it is Stay', async () => {
  const park = await lend();
  const b = await come(park, 'nora');
  b.desk.open('markets');
  writes(b, 'GB', '4300');
  signsOut(b);
  await asked(b);
  const at = () => b.document.activeElement.textContent;
  b.key('Tab');
  assert.equal(at(), 'Sign out and delete');
  b.key('Tab');
  assert.equal(at(), 'Stay');
  b.command('k');
  assert.equal(b.has('.cmd input') && b.desk.palette.isOpen, false, 'search doesn’t open over it');
  b.click('.around');
  assert.equal(b.has(CARD), false);
  assert.equal(b.one('.rows input').value, '4300');
  assert.equal(b.window.reloaded, false);
});

test('the key she answers with is held down: Stay still leaves the number in its field, and the next press is hers', async () => {
  for (const key of ['Enter', 'Escape']) {
    const park = await lend();
    const b = await come(park, 'nora');
    const units = park.units();
    b.desk.open('markets');
    writes(b, 'GB', '4300');
    signsOut(b);
    await asked(b);
    b.key(key);
    assert.equal(b.has(CARD), false);
    for (let i = 0; i < 3; i++) b.key(key, { repeat: true });
    await breath();
    assert.equal(b.one('.rows input').value, '4300', key);
    assert.equal(park.units(), units);
    b.key('Enter');
    await until(b, () => park.units() === 4300, 'and then she saves it');
  }
});

test('a mouse on either answer saves nothing: Stay leaves the number in its field, and the other one deletes it', async () => {
  for (const way of ['mouse', 'touch']) {
    const park = await lend();
    const b = await come(park, 'nora');
    const units = park.units();
    b.desk.open('markets');
    writes(b, 'GB', '4300');
    signsOut(b);
    await asked(b);
    b.click(b.button(/^Stay$/, `${CARD} button`), { pointerType: way });
    assert.equal(b.has(CARD), false);
    assert.equal(b.one('.rows input').value, '4300', way);
    signsOut(b);
    await asked(b);
    b.click(b.button(/^Sign out and delete$/, `${CARD} button`), { pointerType: way });
    await isOut(b);
    goes(b);
    await breath(200);
    assert.equal(park.units(), units, 'what she deleted is in nobody’s table');
    assert.deepEqual(lies(b), []);
  }
});

test('a finger that chooses Sign Out is over when it lets go: the click a browser makes of it afterwards lies on the room, and answers nothing', async () => {
  const b = await come(await lend(), 'nora');
  b.desk.open('markets');
  writes(b, 'GB', '4300');
  b.click('.lent');
  const line = b.button(/^Sign Out$/, '.menu button');
  for (const type of ['pointerdown', 'pointerup']) b.fire(line, type, { ...b.middle(line), pointerType: 'touch' });
  await asked(b);
  b.fire(b.one('.around'), 'click', { pointerType: 'touch' });
  assert.ok(b.has(CARD), 'she is still asked');
  b.click('.around', { pointerType: 'touch' });
  assert.deepEqual([b.has(CARD), b.one('.rows input').value], [false, '4300'], 'a new press there is Stay');
});

test('a tab that still waits for Barkpark hears that she has signed out, and sends nothing when it answers', async () => {
  const park = await lend();
  const one = await come(park, 'nora');
  const before = await besides(park, one);
  before.store.close();
  before.window.navigator.locks.goes();
  const units = park.units();
  one.net.pull();
  one.desk.open('markets');
  set(one, 'GB', 4300);
  await until(one, () => one.store.state === 'offline', 'the net is gone');
  const net = browserNet();
  net.cut = true;
  const two = visit(park, { kept: before.kept, net });
  await until(two, () => /doesn’t answer yet/.test(two.gate().textContent), 'it waits');
  signsOut(one);
  await asked(one);
  yes(one);
  await isOut(one);
  await until(two, () => two.gate().querySelector('.card'), 'she is asked for her password');
  net.cut = false;
  await breath(200);
  assert.equal(park.units(), units);
  assert.deepEqual([...lies(one), ...lies(two)], []);
});

test('a tab that sleeps through it all sends nothing when it wakes', async () => {
  const park = await lend();
  const one = await come(park, 'nora');
  const two = await besides(park, one);
  const units = park.units();
  two.net.pull();
  two.desk.open('markets');
  set(two, 'GB', 4300);
  await until(two, () => two.store.state === 'offline', 'the net is gone');
  two.window.listeners.delete('storage'); // it hears nothing yet
  signsOut(one);
  await asked(one);
  yes(one);
  await isOut(one);
  two.net.cut = false;
  await until(two, () => two.store.state !== 'offline', 'the net is back');
  await breath(200);
  assert.equal(park.units(), units);
});

/** Which kinds of things lie in the browser: `draft`, once for each, `waiting`, `told` and `signed in`. */
const kinds = (b) => Object.keys(b.kept.local).map((name) => name.match(/^barkos (draft|waiting|told|signed in) /)?.[1] ?? name).sort();

for (const wakes of [true, false])
  test(`a tab that slept while she signed out in another writes nothing back when it ${wakes ? 'wakes' : 'is closed asleep'}`, async () => {
    const park = await lend({ hasAiko: true });
    const nora = await come(park, 'nora');
    const one = await come(park, 'aiko');
    const two = await come(park, 'aiko', { kept: { ...one.kept, session: undefined } });
    two.document.hidden = true;
    nora.click(nora.button(/^Remind Aiko/));
    await until(two, () => two.desk.told.news().length > 0, 'there is news for Aiko');
    park.instead.push(...Array.from({ length: 500 }, () => () => new No(503, 'unavailable', 'later'))); // what she changes waits, and the net is there
    two.desk.open('markets');
    set(two, 'NO', 4100);
    two.desk.open('tasks');
    write(two, 'Call the port');
    two.key('Escape'); // or it is a task as soon as she writes somewhere else
    two.desk.services.writing.half('question').write({ questions: [['left', 'Who has']], id: 'left' }); // as BarkBot’s field does, which a Barkpark has none of yet
    two.desk.open('markets');
    writes(two, 'GB', '4300');
    two.pen.at('Nora recommends').type(' Nobody else has read this.'); // it falls asleep before they are sent, and would send them as it goes
    assert.deepEqual([...new Set(kinds(two))], ['draft', 'signed in', 'told', 'waiting']);
    assert.deepEqual(Object.keys(two.kept.local).filter((name) => /draft/.test(name)).map((name) => name.split(' ').slice(3, -1).join(' ')).sort(), ['half-written number', 'half-written question', 'half-written task', 'launch']);
    two.window.listeners.delete('storage'); // it hears nothing
    signsOut(one);
    await asked(one);
    yes(one);
    await isOut(one);
    assert.deepEqual(kinds(two), [], 'nothing is left when she has signed out');
    if (wakes) {
      two.document.hidden = false;
      two.document.listeners.get('visibilitychange').forEach((tell) => tell({}));
      await isOut(two);
      assert.deepEqual(lies(two), [], 'as it wakes');
    }
    goes(two);
    await breath();
    assert.deepEqual(kinds(two), [], 'as it goes');
    assert.ok(!saved(park, 'Nobody else has read this'));
  });

test('it is saved while she reads the question: then it says so, and promises to delete nothing', async () => {
  const park = await lend();
  const b = await come(park, 'nora');
  park.instead.push(...Array.from({ length: 12 }, () => () => new No(503, 'unavailable', 'later')));
  b.desk.open('markets');
  set(b, 'GB', 4300);
  signsOut(b);
  await asked(b);
  park.instead.length = 0;
  await until(b, () => /^Everything is saved now\. Stay, or sign out\./.test(b.text(CARD)), 'it says so');
  assert.equal(park.units(), 4300);
  b.click(b.button(/^Sign out$/, `${CARD} button`));
  await isOut(b);
});

test('a tab that slept while she signed out in another is out when it is loaded again, and its key is no good', async () => {
  const park = await lend();
  const one = await come(park, 'nora');
  const two = await besides(park, one);
  two.store.close();
  two.window.navigator.locks.goes(); // it hears nothing
  signsOut(one);
  await isOut(one);
  await until(one, () => park.sessions.size === 1, 'the key of the other one is still there');
  const later = visit(park, { kept: two.kept });
  assert.ok(later.gate().querySelector('.card'), 'she is asked for her password');
  await until(later, () => park.sessions.size === 0, 'its key is taken back');
});
