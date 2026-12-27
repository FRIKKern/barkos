import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { again, comeIn, lend, until } from './help/lent.js';
import { open } from './stand-in/browser.js';

/** What somebody does that is meant for you reaches you, once, on your own desk. */

const opened = [];
after(() => opened.forEach((one) => one.close()));
const barkpark = async () => {
  const one = await lend({ hasAiko: true });
  opened.push(one);
  return one;
};

const said = (b) => (b.has('.note.asks') ? b.text('.note.asks span') : '');
const answer = (b, name) => (b.click(b.button(name, '.note.asks button')), b.settle());
const saved = (b) => until(b, () => b.store.state === 'live' && b.desk.mine().every(({ at }) => at), 'it is saved');
/** As from the menu of the window in front. */
async function share(b, file, id) {
  b.desk.palette.share(file);
  b.settle();
  const { title } = b.desk.person(id);
  b.click(b.all('.cmd .line, .cmd [data-at]').find((one) => one.textContent.includes(title)));
  b.settle();
  b.key('Enter');
  b.settle();
  await saved(b);
}
async function remind(b) {
  b.click(b.button(/^Remind Aiko/));
  b.settle();
  await saved(b);
}
/** Lets what the others did come, and nothing is said of it. */
async function quiet(b, why) {
  for (let i = 0; i < 40; i++) {
    b.frame();
    await new Promise((go) => setTimeout(go, 2));
  }
  assert.equal(said(b), '', why);
}

test('Aiko is reminded at once, by name, opens the still from the note, and isn’t told again', async () => {
  const place = await barkpark();
  const [nora, aiko] = [await comeIn(place, 'nora', { address: '#write' }), await comeIn(place, 'aiko', { address: '#desk' })];
  assert.match(nora.text('.under'), /Remind Aiko/);
  await remind(nora);
  assert.match(nora.text('.under'), /Reminded 14:20/);
  await until(aiko, () => said(aiko), 'Aiko is told');
  assert.equal(said(aiko), 'Nora reminded you: Front page still is waiting for your yes');
  await quiet(nora, 'not about what you did yourself');
  const later = await again(place, aiko);
  await quiet(later, 'it has been said, and it was not answered before the page was loaded again');
  const { store } = later;
  const file = later.desk.content.one('file', 'markets');
  store.commit({ label: 'Share it with myself', edits: [{ type: 'file', id: file.id, rev: file.rev, set: { people: [...file.people, 'aiko'] } }] });
  await saved(later);
  await quiet(later, 'by whatever way you did it yourself');
});

test('the note opens what it is about, and goes', async () => {
  const place = await barkpark();
  const [mateo, nora] = [await comeIn(place, 'mateo', { address: '#write' }), await comeIn(place, 'nora', { address: '#desk' })];
  await share(mateo, 'markets', 'nora');
  await until(nora, () => said(nora), 'Nora is told');
  assert.equal(said(nora), 'Mateo shared Launch markets with you');
  answer(nora, /^Open$/);
  assert.equal(nora.desk.windows.front().id, 'markets');
  assert.equal(said(nora), '');
});

test('whoever was away is told when they next open the desk, two one by one, and more than two in one note', async () => {
  const place = await barkpark();
  const mateo = await comeIn(place, 'mateo', { address: '#write' });
  await remind(mateo);
  await share(mateo, 'markets', 'aiko');
  const aiko = await comeIn(place, 'aiko', { address: '#desk' });
  assert.match(said(aiko), /^Mateo reminded you/);
  assert.equal(aiko.one('.note.asks').dataset.at, 'right', 'it was there before the windows, and lies over none of them');
  answer(aiko, /^Fine$/);
  assert.equal(said(aiko), 'Mateo shared Launch markets with you');
  await share(mateo, 'tasks', 'aiko');
  await share(mateo, 'still', 'aiko');
  await until(aiko, () => /want/.test(said(aiko)), 'they become one');
  assert.equal(said(aiko), 'Mateo wants you to see Launch markets, Tasks and Front page still');
  assert.equal(aiko.all('.note.asks').length, 1);
  answer(aiko, /^Open them$/);
  for (const file of ['markets', 'tasks', 'still']) assert.ok(aiko.desk.windows.get(file), file);
  await quiet(await again(place, aiko), 'all of it has been said');
});

test('what is taken back, or done already, is not said', async () => {
  const place = await barkpark();
  const nora = await comeIn(place, 'nora', { address: '#write' });
  await remind(nora);
  nora.command('z');
  await saved(nora);
  const aiko = await comeIn(place, 'aiko', { address: '#write' });
  await quiet(aiko, 'Nora took it back');
  await remind(nora);
  await until(aiko, () => said(aiko), 'Aiko is told');
  aiko.click(aiko.button(/^Approve/, '.under button'));
  aiko.settle();
  await until(aiko, () => !said(aiko), 'the note goes when it is approved');
});

test('behind another tab nothing is said before you come back to it, and what that tab has said isn’t said again', async () => {
  const place = await barkpark();
  const [nora, aiko] = [await comeIn(place, 'nora', { address: '#write' }), await comeIn(place, 'aiko', { address: '#desk' })];
  aiko.document.hidden = true;
  await remind(nora);
  await quiet(aiko, 'nobody would see it');
  const turnTo = () => ((aiko.document.hidden = false), aiko.document.listeners.get('visibilitychange').forEach((tell) => tell({})));
  const { localStorage: storage } = aiko.window;
  const mine = `barkos told ${aiko.store.me.id}`;
  storage.setItem(mine, JSON.stringify([aiko.desk.content.all('change')[0].id]));
  turnTo();
  await quiet(aiko, 'the other tab has said it');
  storage.setItem(mine, '[]');
  turnTo();
  await until(aiko, () => said(aiko), 'Aiko is told');
});

test('a browser that keeps nothing tells what has come since you last did something, and works', async () => {
  const place = await barkpark();
  const nora = await comeIn(place, 'nora', { address: '#write' });
  await remind(nora);
  const closed = (b) => {
    for (const name of ['getItem', 'setItem', 'removeItem']) {
      const real = b.window.localStorage[name];
      Object.defineProperty(b.window.localStorage, name, { configurable: true, value: (key, ...more) => { if (/told/.test(key)) throw new Error('SecurityError'); return real(key, ...more); } });
    }
    return b;
  };
  let aiko = closed(await comeIn(place, 'aiko', { address: '#desk' }));
  assert.match(said(aiko), /^Nora reminded you/);
  answer(aiko, /^Fine$/);
  aiko.desk.openApp('tasks');
  aiko.click(aiko.button(/^Write to the press list/, '.tk1'));
  await saved(aiko);
  aiko = await again(place, aiko);
  await quiet(aiko, 'Aiko has been here since, and heard it');
  await share(nora, 'markets', 'aiko');
  await until(aiko, () => said(aiko), 'and is told of what is new');
});

test('where nobody else can be, Remind and Share say that nobody is told', async () => {
  const b = await open('#write');
  b.click(b.button(/^Remind Aiko/));
  b.settle();
  assert.match(b.text('.under'), /Reminder noted 14:20/);
  assert.match(b.text('.notes'), /^Noted\. Aiko isn’t told/);
  b.ask('share markets');
  assert.match(b.text('.ans'), /Nobody is told: nobody else can be on this desk/);
  b.key('Enter');
  b.settle();
  assert.match(b.text('.ans'), /on the list of Launch markets\. \S+ isn’t told/);
  assert.doesNotMatch(b.text('.cmd'), /only|nothing else|can open|sees/i);
});

test('whoever has no account can’t be told either, and that is said before and after', async () => {
  const one = await lend();
  opened.push(one);
  const b = await comeIn(one, 'nora', { address: '#write' });
  b.ask('still');
  assert.match(b.text('.ans'), /This is only noted: Aiko has no account here/);
  b.key('Escape');
  b.settle();
  await remind(b);
  assert.match(b.text('.under'), /Reminder noted 14:20/);
  assert.match(b.text('.notes'), /Aiko isn’t told: Aiko has no account here/);
});
