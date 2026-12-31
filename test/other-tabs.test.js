import assert from 'node:assert/strict';
import { test } from 'node:test';
import { again, comeIn, isFull, lend, set, until, visit } from './help/lent.js';
import { TASKS, write } from './help/new-task.js';
import { writes } from './help/table.js';
import { Pen } from './stand-in/pen.js';
import { No } from './store/fake-documents.js';

/** Signing out in one tab, and the other tabs of the same browser: somebody else’s, and one that can’t hear of it. */

const CARD = '.leaves';
const NO_ROOM = /^This browser has no room to keep what you write\. Until it is saved, it is only on this screen\./;
const come = async (park, id, how) => {
  const b = await comeIn(park, id, { address: '#write', ...how });
  return Object.assign(b, { pen: new Pen(b) });
};
const besides = (b) => ({ kept: { ...b.kept, session: undefined } });
const signsOut = (b) => {
  b.click('.lent');
  b.click(b.button(/^Sign Out$/, '.menu button'));
};
const isOut = (b) => until(b, () => b.window.reloaded, 'the tab is signed out');
const goes = (b) => b.window.listeners.get('pagehide').forEach((tell) => tell({}));
const breath = (ms = 60) => new Promise((go) => setTimeout(go, ms));

test('Mateo in another tab of the same browser is left alone', async () => {
  const park = await lend();
  const nora = await come(park, 'nora');
  const mateo = await come(park, 'mateo', { kept: { ...nora.kept, session: undefined } });
  mateo.desk.open('markets');
  writes(mateo, 'GB', '4300');
  signsOut(nora);
  await isOut(nora);
  assert.equal(nora.has(CARD), false, 'and what he hasn’t saved is nothing to ask her about');
  await breath();
  assert.equal(mateo.window.reloaded, false);
  assert.equal(mateo.one('.rows input').value, '4300');
  const later = await again(park, mateo);
  later.desk.open('markets');
  assert.equal(later.one('.rows input').value, '4300');
});

test('a tab that came in while the browser was full can’t hear of a sign-out, so it leaves nothing there, and still saves', async () => {
  const park = await lend({ hasAiko: true });
  const nora = await come(park, 'nora');
  const makeRoom = isFull(nora, /./);
  const deaf = await come(park, 'aiko', besides(nora));
  makeRoom();
  const other = await come(park, 'aiko', besides(nora));
  const { me } = JSON.parse(other.kept.session['barkos sign-in']);
  const hers = () => Object.entries(nora.kept.local).filter(([name]) => name.includes(me.id));
  const before = hers();
  assert.ok(before.some(([name]) => name === `barkos signed in ${me.id}`), 'the second one had room for its mark');

  other.document.hidden = true; // or it writes down that she has heard the news, as it may
  deaf.document.hidden = true;
  nora.click(nora.button(/^Remind Aiko/));
  await until(deaf, () => deaf.desk.told.news().length > 0, 'there is news for her');
  deaf.document.hidden = false;
  deaf.pen.at('Nora recommends').type(' It is saved.');
  await until(deaf, () => park.store.list('osPassage').some(({ text }) => text.includes('It is saved.')), 'what she writes is saved');
  park.instead.push(...Array.from({ length: 500 }, () => () => new No(503, 'unavailable', 'later'))); // from now on it waits
  deaf.desk.open('markets');
  set(deaf, 'NO', 4100);
  deaf.desk.open('tasks');
  write(deaf, 'Call the port');
  deaf.key('Escape');
  deaf.desk.open('markets');
  writes(deaf, 'GB', '4300');
  assert.ok(deaf.all('.note').some((note) => NO_ROOM.test(note.textContent)), 'she hears it');
  deaf.document.hidden = true;
  deaf.document.listeners.get('visibilitychange').forEach((tell) => tell({}));
  assert.deepEqual(hers(), before, 'and nothing of it lies in the browser');

  other.document.hidden = false;
  signsOut(other);
  await isOut(other);
  deaf.document.hidden = false;
  deaf.document.listeners.get('visibilitychange').forEach((tell) => tell({}));
  deaf.pen.at('Nora recommends').type(' And this is written afterwards.');
  goes(deaf);
  await breath();
  assert.deepEqual(hers(), [], 'also after she has signed out in the other one');
});

test('and in that tab nothing on the screen says that it is kept', async () => {
  const park = await lend();
  const mateo = await come(park, 'mateo');
  isFull(mateo, /./);
  const nora = await come(park, 'nora', besides(mateo));
  nora.desk.open('tasks');
  write(nora, 'C');
  assert.match(nora.text('.note'), NO_ROOM, 'she hears it at the first letter');
  nora.net.pull();
  await until(nora, () => nora.has('.net'), 'the net is gone');
  assert.match(nora.text('.net'), /what you do is only on this screen/);
  nora.desk.open('markets');
  set(nora, 'NO', 4100);
  await until(nora, () => /2 changes are only on this screen/.test(nora.text('.net')), 'and so are the number and the task she has just made');
  nora.pen.at('Nora recommends').type(' Hold on.');
  await until(nora, () => /^Only on this screen/.test(nora.text('.win.document .sub')), 'the page says it too');
  nora.net.cut = false;
  park.sessions.clear();
  await until(nora, () => /^Your sign-in has ended\./.test(nora.text('.note')), 'the sign-in ends');
  assert.match(nora.text('.note'), /only on this screen, and goes when you sign in again/);
  const later = visit(park, { kept: nora.kept }); // she loads the page again instead
  await until(later, () => later.gate().querySelector('.card'), 'she is asked for her password');
  assert.match(later.gate().textContent, /Your sign-in has ended\. This browser had no room to keep what wasn’t saved, so it is gone\./);
});

test('and Sign Out in that tab asks about what it couldn’t keep', async () => {
  const park = await lend();
  const mateo = await come(park, 'mateo');
  const makeRoom = isFull(mateo, /./);
  const nora = await come(park, 'nora', besides(mateo));
  makeRoom();
  nora.desk.open('markets');
  writes(nora, 'GB', '4300');
  signsOut(nora);
  await until(nora, () => nora.has(CARD), 'she is asked');
});
