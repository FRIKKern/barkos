import assert from 'node:assert/strict';
import { test } from 'node:test';
import { comeIn, lend, move, set, signIn, stock, until, visit } from './help/lent.js';
import { browserNet } from './store/browser-net.js';
import { No } from './store/fake-documents.js';
import { open } from './stand-in/browser.js';

/** The desk on a lent Barkpark: signing in, what is said about the trial, two people, and a net that goes. The Barkpark is a stand-in. */

const FACTS = [/This is a trial/, /Sign-in ends on 29 February 2032 at 00:15 \(UTC\+05:30\)/, /Don’t put private files here/];
/** BarkOS deletes nothing when the trial ends, and doesn’t know what whoever lends the server will do. */
const DELETED = /disappear|gone|delet|remov|eras|wipe|lost/i;

// ---------- the way in ----------

test('what the trial is stands there before anybody goes in, and a wrong password is said in plain words', async () => {
  const barkpark = await lend();
  const b = visit(barkpark);
  const card = b.gate().querySelector('.card');
  for (const fact of FACTS) assert.match(card.textContent, fact);
  assert.doesNotMatch(card.textContent, DELETED);
  assert.equal(b.document.activeElement, b.field('email'), 'it can be written in at once');
  b.press('Enter');
  assert.match(b.gate().querySelector('.why').textContent, /Write both your email and your password/);
  assert.equal(barkpark.asked.length, 0);

  signIn(b, 'nora@kelvin.example', 'not the one');
  assert.equal(b.field('password').value, '', 'the password is gone from the page before the answer comes');
  assert.match(b.gate().querySelector('.go').textContent, /Signing in/);
  await until(b, () => /do not go together/.test(b.gate().querySelector('.why').textContent), 'it says what is wrong');
  assert.equal(b.document.activeElement, b.field('password'));
  assert.match(b.gate().querySelector('.go').textContent, /Sign in/);
  assert.equal(b.kept.session.getItem('barkos sign-in'), null);
});

test('the right one opens the desk, the gate lets go of its light, and the password is kept nowhere', async () => {
  const b = visit(await lend());
  signIn(b, 'nora@kelvin.example', 'nora-in-the-test');
  await until(b, () => b.desk, 'the desk is there');
  const wall = (box) => box.querySelector('.wall .photo').getAttribute('src');
  assert.equal(wall(b.gate()), wall(b.element), 'the same photograph before and behind');
  assert.equal(b.all('.win').length, 2, 'everything stands there before the gate goes');
  b.frame();
  const light = [];
  while (b.gate()) {
    light.push(Number(b.gate().style.opacity));
    b.frame();
  }
  assert.ok(light.length > 8 && light.every((x, i) => !i || x <= light[i - 1]), String(light));
  const everything = JSON.stringify([b.kept.local, b.kept.session]) + b.document.body.html;
  assert.doesNotMatch(everything, /nora-in-the-test/);
  assert.equal(b.window.location.href, 'http://desk/#desk', 'nothing about it in the address');
});

test('undo in the password doesn’t take letters from the email, and never gives a sent password back', async () => {
  const b = visit(await lend());
  const [email, password] = [b.field('email'), b.field('password')];
  const undo = () => b.press('z', { metaKey: true });
  b.document.writes('nora@kelvin.example');
  password.focus();
  undo();
  b.document.writes('not the one');
  undo();
  undo();
  assert.deepEqual([email.value, password.value], ['nora@kelvin.example', '']);
  assert.ok(b.document.activeElement === password);
  for (const words of ['not ', 'the one']) b.document.writes(words);
  b.press('Enter');
  await until(b, () => /do not go together/.test(b.gate().querySelector('.why').textContent), 'it says what is wrong');
  undo();
  assert.deepEqual([email.value, password.value, b.field('password').value], ['nora@kelvin.example', '', '']);
});

test('a password can be seen while it is written, and is hidden again when it is sent', async () => {
  const b = visit(await lend());
  const button = b.gate().querySelector('.pair button');
  b.tap(button);
  assert.equal(b.field('password').type, 'text');
  assert.equal(button.textContent, 'Hide');
  signIn(b, 'nora@kelvin.example', 'wrong');
  assert.deepEqual([b.field('password').type, button.textContent], ['password', 'Show']);
  await until(b, () => /do not go together/.test(b.gate().textContent), 'the answer');
});

test('a reload doesn’t ask again; signing out does', async () => {
  const barkpark = await lend();
  const first = await comeIn(barkpark, 'nora');
  const b = visit(barkpark, { kept: first.kept });
  assert.equal(b.gate().querySelector('.card'), null);
  await until(b, () => b.desk && !b.gate(), 'it opens by itself');
  b.click('.lent');
  b.click(b.button(/^Sign Out$/, '.menu button'));
  await until(b, () => b.window.reloaded, 'the page is loaded again');
  assert.equal(barkpark.sessions.size, 0, 'the key is no good any more, also for somebody who has copied it');
  assert.ok(visit(barkpark, { kept: b.kept }).gate().querySelector('.card'));
});

test('signing out without a net says so at once, and doesn’t keep you waiting', async () => {
  const barkpark = await lend();
  const b = await comeIn(barkpark, 'nora');
  b.net.fetch = () => new Promise(() => {}); // the line is dead, and nothing says so
  b.click('.lent');
  b.click(b.button(/^Sign Out$/, '.menu button'));
  assert.match(b.text('.note'), /Signing out/);
  b.run(1900);
  await until(b, () => b.window.reloaded, 'the page is loaded again');
  assert.equal(b.kept.session.getItem('barkos sign-in'), null);
});

test('the dog at the gate is the one in the menu bar', async () => {
  const drawn = (box) => box.querySelector('.dog path').getAttribute('d');
  const barkpark = await lend();
  const atGate = drawn(visit(barkpark).gate());
  assert.match(atGate, /^M[\d. ]+C/);
  assert.equal(drawn((await comeIn(barkpark, 'nora')).element), atGate);
});

// ---------- the trial, on the desk ----------

test('on the desk it says so in the menu bar, and the whole sentence is one press away', async () => {
  const b = await comeIn(await lend(), 'nora');
  assert.equal(b.text('.lent'), 'Sign-in ends29 Feb 2032 00:15 UTC+05:30');
  assert.equal(b.light(b.one('.lent')), 1);
  b.click('.lent');
  for (const fact of FACTS) assert.match(b.text('.menu'), fact);
  assert.doesNotMatch(b.text('.menu'), DELETED);
  assert.match(b.text('.menu'), /people and the numbers are invented\. Only those who sign in are really here/);
  assert.match(b.text('.menu'), /signed in as Nora Lind/);
  assert.equal(b.has('.menu .ic'), false, '“Sign Out” stands on the line of the words above it, with no room kept for an icon');
  b.key('Escape');
  assert.equal(b.has('.menu'), false);
});

test('a desk on its own memory never speaks of a trial', async () => {
  const b = await open('#write');
  assert.equal(b.has('.lent'), false);
  assert.doesNotMatch(b.document.body.textContent, /trial|sign-in ends|Offline/i);
});

test('on your own Barkpark there is no end, even if the address names one', async () => {
  const b = visit(await lend(), { end: null, now: () => Date.UTC(2050, 0), address: '?until=2000-01-01T00:00:00Z#desk' });
  const warning = /trial|gone|ended|\bends\b|private files/i;
  assert.doesNotMatch(b.gate().textContent, warning);
  assert.equal(b.gate().querySelector('.lease'), null);
  signIn(b, 'nora@kelvin.example', 'nora-in-the-test');
  await until(b, () => b.desk && !b.gate(), 'Nora is in');
  assert.equal(b.has('.lent'), false);
  assert.doesNotMatch(b.text('.menubar'), warning);
  for (const title of b.all('.menubar .mi')) {
    b.click(title);
    assert.doesNotMatch(b.text('.menu'), warning);
    if (title.dataset.menu === 'BarkOS') assert.match(b.text('.menu'), /Sign Out/);
    b.key('Escape');
  }
});

const end = Date.parse('2032-02-28T18:45:00Z'); // a quarter past midnight at +05:30
const over = /Sign-in ended on 29 February 2032 at 00:15 \(UTC\+05:30\)\./;

test('from the very instant the trial ends, nobody is asked for a password', async () => {
  const barkpark = await lend();
  const before = visit(barkpark, { now: () => end - 1 });
  assert.ok(before.field('password'));
  for (const now of [end, end + 1]) {
    const b = visit(barkpark, { now: () => now, address: '?until=2099-01-01T00:00:00Z' });
    assert.match(b.gate().textContent, over);
    assert.doesNotMatch(b.gate().textContent, DELETED);
    assert.equal(b.gate().querySelector('.card'), null);
    assert.equal(b.field('password'), null);
  }
  assert.equal(barkpark.asked.length, 0);
});

test('even a sign-in left open stops asking when the trial ends', async () => {
  let now = end - 1;
  const b = visit(await lend(), { now: () => now });
  assert.ok(b.field('password'));
  now = end;
  b.frame();
  assert.equal(b.field('password'), null);
  assert.match(b.gate().textContent, over);
});

test('if the clock has passed the end before the timer rings, a password goes nowhere', async () => {
  const barkpark = await lend();
  let now = end - 1;
  const b = visit(barkpark, { now: () => now });
  now = end;
  signIn(b, 'nora@kelvin.example', 'nora-in-the-test');
  assert.match(b.gate().textContent, over);
  assert.equal(b.field('password'), null);
  assert.equal(barkpark.asked.length, 0);
});

for (const [password, what] of [['nora-in-the-test', 'the right'], ['wrong', 'a wrong']])
  test(`if the trial ends while ${what} password is on its way, nobody is let in, and nothing more is asked`, async () => {
    const barkpark = await lend();
    let now = end - 1;
    const b = visit(barkpark, { now: () => now });
    signIn(b, 'nora@kelvin.example', password);
    now = end; // it has been sent, and no answer can have come yet
    await until(b, () => over.test(b.gate().textContent), 'it says so');
    for (let i = 0; i < 40; i++) {
      b.frame();
      await new Promise((go) => setTimeout(go, 5)); // long enough for the answer
    }
    assert.ok(barkpark.asked.length > 0, 'the password was sent');
    assert.match(b.gate().textContent, over, 'and it says the same afterwards');
    assert.equal(b.window.sessionStorage.getItem('barkos sign-in'), null, 'nobody is signed in');
    assert.equal(b.field('password'), null);
  });

test('the words follow the time that was given, also in another month and offset', async () => {
  const b = visit(await lend(), { end: '2035-07-03T18:10:30-04:00' });
  assert.match(b.gate().textContent, /Sign-in ends on 3 July 2035 at 18:10:30 \(UTC-04:00\)/);
});

// ---------- two people ----------

test('two people on one Barkpark: each is “you” to themselves and a name to the other, and nobody meets themselves', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora');
  const mateo = await comeIn(barkpark, 'mateo');
  const discs = (b) => b.all('.menubar .p').map((one) => one.getAttribute('title'));
  await until(nora, () => discs(nora).join() === 'Mateo Cruz', 'Nora sees Mateo, and nobody the content only speaks of');
  await until(mateo, () => discs(mateo).join() === 'Nora Lind', 'Mateo sees Nora');
  nora.desk.palette.share('markets');
  assert.match(nora.text('.res'), /Priya Nair/);
  assert.doesNotMatch(nora.text('.res'), /Nora|You/, 'nor is she asked whether to share with herself');
  nora.key('Escape');

  await move(nora);
  nora.settle();
  await until(mateo, () => stock(mateo) === '7,900', 'Mateo sees it');
  mateo.settle();
  await until(nora, () => nora.store.state === 'live', 'it is saved');
  nora.settle();
  assert.match(nora.text('.decide'), /Decided by you, 14:20/);
  assert.match(mateo.text('.decide'), /Decided by Nora, 14:20/);
  mateo.command('z');
  mateo.settle();
  assert.equal(stock(mateo), '7,900', '⌘Z takes back what you did, not what somebody else did');
});

test('the same on Barkpark: units are moved once, and a number somebody else changed is shown beside yours', async () => {
  const barkpark = await lend();
  const nora = await comeIn(barkpark, 'nora');
  const mateo = await comeIn(barkpark, 'mateo');
  const units = () => barkpark.store.read('osMarket', 'GB').stock;
  const isLive = (b) => b.store.state === 'live';
  await Promise.all([move(nora), move(mateo)]);
  await until(nora, () => isLive(nora) && isLive(mateo) && (nora.has('.note.asks') || (mateo.frame(), mateo.has('.note.asks'))), 'one of them is told');
  assert.equal(units(), 7900);

  const [first, second] = [nora, mateo];
  for (const b of [first, second]) {
    b.settle();
    if (b.has('.note.asks')) b.click('.note.asks button');
    b.double('.tr[data-market="IT"] [data-stock]');
  }
  first.write('.rows input', '2500');
  first.key('Enter');
  await until(second, () => barkpark.store.read('osMarket', 'IT').stock === 2500 && second.desk.content.one('market', 'IT').stock === 2500, 'the first has saved');
  second.write('.rows input', '2600');
  second.key('Enter');
  await until(second, () => second.has('.note.asks'), 'the second is asked');
  assert.equal(second.text('.note.asks span'), 'Nora changed Italy to 2,500 while you wrote 2,600.');
  assert.equal(barkpark.store.read('osMarket', 'IT').stock, 2500);
});

// ---------- when something is in the way ----------

test('without a net the menu bar says so and what waits, and it goes on when the net is back', async () => {
  const barkpark = await lend();
  const b = await comeIn(barkpark, 'nora');
  b.net.pull();
  await until(b, () => b.store.state === 'offline', 'the store knows');
  b.run(300);
  assert.equal(b.has('.net'), false, 'a short break is nobody’s business');
  b.run(600);
  assert.equal(b.text('.net'), 'Offlinewhat you do is kept');
  await move(b);
  b.settle();
  assert.equal(stock(b), '7,900', 'nothing is stopped');
  assert.equal(b.text('.net'), 'Offline1 change waits');
  b.net.cut = false;
  await until(b, () => b.store.state === 'live' && !b.has('.net'), 'it is back');
  assert.equal(barkpark.store.read('osMarket', 'GB').stock, 7900);
});

test('a change that is refused goes back, says why, and is never said to have been done', async () => {
  const barkpark = await lend();
  const b = await comeIn(barkpark, 'nora');
  barkpark.instead.push(() => new No(403, 'forbidden', 'token lacks required permission'));
  await move(b);
  const said = new Set();
  await until(b, () => {
    if (b.has('.note')) said.add(b.text('.note'));
    return stock(b) === '6,200' && b.store.state === 'live' && said.size;
  }, 'it is back where it was');
  for (let i = 0; i < 60; i++) b.frame();
  said.add(b.text('.note'));
  assert.deepEqual([...said], ['You can see this, but not change it.']);
  assert.match(b.text('.decide'), /^Move 1,700 units/);
});

test('a sign-in that ends says so, keeps what was done, and it is sent when the same person is back', async () => {
  const barkpark = await lend();
  const b = await comeIn(barkpark, 'nora');
  for (const session of barkpark.sessions.values()) barkpark.signOut(session);
  await until(b, () => b.has('.net'), 'the menu bar says so');
  assert.match(b.text('.net'), /Signed outSign in again/);
  assert.match(b.text('.note'), /Your sign-in has ended\. What you have done is kept\./);
  await move(b);
  b.settle();
  b.click('.net');
  await until(b, () => b.window.reloaded, 'the page is loaded again');
  const again = await comeIn(barkpark, 'nora', { kept: b.kept });
  await until(again, () => barkpark.store.read('osMarket', 'GB').stock === 7900, 'what waited has been sent');
  assert.equal(stock(again), '7,900');
});

/** Nora writes numbers without a net, Mateo writes in the same places, and Nora loads the page again before the net is back. */
async function meanwhile(numbers) {
  const barkpark = await lend();
  const mateo = await comeIn(barkpark, 'mateo');
  const nora = await comeIn(barkpark, 'nora');
  nora.net.pull();
  await until(nora, () => nora.store.state === 'offline', 'Nora has no net');
  for (const [id, hers] of numbers) set(nora, id, hers);
  for (const [id, , his] of numbers) set(mateo, id, his);
  await until(mateo, () => numbers.every(([id, , his]) => barkpark.store.read('osMarket', id).stock === his), 'Mateo has saved');
  nora.store.close();
  const again = async (kept) => {
    const b = await comeIn(barkpark, 'nora', { kept });
    await until(b, () => b.store.state === 'live', 'the net is back');
    return b;
  };
  return { barkpark, nora: await again(nora.kept), mateo, again };
}

test('what waited through a reload and was refused is shown beside what stands there, until you have chosen', async () => {
  const { barkpark, nora, mateo, again } = await meanwhile([['GB', 6300, 7500]]);
  const question = (b) => b.text('.note.asks span');
  await until(nora, () => nora.has('.note.asks'), 'she is told');
  assert.equal(question(nora), 'Mateo changed the United Kingdom to 7,500 while you wrote 6,300.');
  nora.store.close();
  const b = await again(nora.kept);
  await until(b, () => b.has('.note.asks'), 'also after one more reload, since she hasn’t answered');
  set(mateo, 'GB', 7600);
  await until(b, () => /7,600/.test(question(b)), 'it follows what stands there now');
  b.click(b.button(/^Use 6,300$/, '.note.asks button'));
  await until(b, () => barkpark.store.read('osMarket', 'GB').stock === 6300, 'she chose hers');
  b.settle();
  assert.equal(b.has('.note.asks'), false);
  b.store.close();
  const last = await again(b.kept);
  last.run(500);
  assert.equal(last.has('.note.asks'), false, 'answered once is answered');
});

test('several that were refused after a reload come one at a time, and one you put away is not said again', async () => {
  const { barkpark, nora, again } = await meanwhile([['GB', 6300, 7500], ['IT', 2500, 2600], ['CH', 100, 200]]);
  await until(nora, () => /2 more/.test(nora.has('.note.asks') ? nora.text('.note.asks') : ''), 'the first, and two more');
  assert.equal(nora.all('.note.asks').length, 1);
  nora.click(nora.button(/^Keep 7,500$/, '.note.asks button'));
  nora.store.close();
  const b = await again(nora.kept);
  await until(b, () => /1 more/.test(b.has('.note.asks') ? b.text('.note.asks') : ''), 'the other two are still there');
  b.click(b.button(/^Use 2,500$/, '.note.asks button'));
  b.click(b.button(/^Keep 200$/, '.note.asks button'));
  await until(b, () => barkpark.store.read('osMarket', 'IT').stock === 2500, 'what she chose is saved');
  assert.deepEqual(['GB', 'CH'].map((id) => barkpark.store.read('osMarket', id).stock), [7500, 200]);
  assert.equal(b.has('.note.asks'), false);
});

test('while Barkpark doesn’t answer the wall is calm, a word says why, and the desk opens by itself', async () => {
  const barkpark = await lend();
  const { kept } = await comeIn(barkpark, 'nora');
  const net = browserNet();
  net.cut = true;
  const b = visit(barkpark, { kept, net });
  assert.equal(b.gate().textContent.trim(), '');
  assert.ok(b.gate().querySelector('.wall .photo'), 'the photograph is there from the first picture');
  await until(b, () => /doesn’t answer yet/.test(b.gate().textContent), 'it says so');
  assert.ok(!b.desk);
  net.cut = false;
  await until(b, () => b.desk && !b.gate(), 'it opens');
});

test('an old sign-in from before is asked for again, with a word about why', async () => {
  const barkpark = await lend();
  const { kept } = await comeIn(barkpark, 'nora');
  barkpark.sessions.clear();
  const b = visit(barkpark, { kept });
  await until(b, () => b.gate().querySelector('.card'), 'it asks');
  assert.match(b.gate().querySelector('.why').textContent, /Your sign-in has ended/);
});
