import assert from 'node:assert/strict';
import { after } from 'node:test';
import { enter } from '../../src/gate/enter.js';
import { content } from '../../tools/barkpark/make-content.js';
import { browserNet } from '../store/browser-net.js';
import { FakeBarkpark } from '../store/fake-barkpark.js';
import { begin } from '../stand-in/browser.js';
import { Company } from './company.js';

/** Whole desks on a lent Barkpark, each with a net of its own that can go. The Barkpark is a stand-in, and the passwords are invented. */

const END = '2032-02-29T00:15:00+05:30';
const tempo = { patience: 150, pace: { again: 20, together: 150, echo: 60 } };
const places = [];
const desks = [];
after(() => desks.forEach(({ store }) => store?.close()));
after(() => Promise.all(places.map((place) => place.close())));

/** A Barkpark with Kelvin in it, where Nora and Mateo have accounts, and Aiko where a test asks for it. */
export async function lend({ empty = false, hasAiko = false } = {}) {
  const barkpark = await new FakeBarkpark({ floors: { osMarket: { stock: 0 } } }).open();
  places.push(barkpark);
  if (hasAiko) barkpark.people.set('aiko@kelvin.example', { id: crypto.randomUUID(), name: 'Aiko Mori', password: 'aiko-in-the-test' });
  const account = (id) => barkpark.people.get(`${id}@kelvin.example`)?.id ?? '';
  const docs = JSON.parse(content()).map((doc) => (doc._type === 'osPerson' ? { ...doc, user: account(doc._id) } : doc));
  const fill = () => barkpark.announce(barkpark.store.apply(docs.map((create) => ({ create }))).events);
  if (!empty) await fill();
  return Object.assign(barkpark, { fill, company: new Company(), units: (id = 'GB') => barkpark.store.read('osMarket', id).stock });
}

/** A browser that asks for the page. It has a net of its own, and what it kept from before a reload. */
export function visit(barkpark, how = {}) {
  const net = how.net ?? browserNet();
  const { end = END, now = () => Date.parse(END) - 60000 } = how;
  const { browser, opened } = begin(how, (room) =>
    enter({ ...room, site: barkpark.site, until: end, net: (...all) => net.fetch(...all), tempo: { ...tempo, faces: barkpark.company.join }, now }),
  );
  desks.push(browser);
  const gate = () => browser.document.body.querySelector('.gate');
  return Object.assign(browser, { net, opened, gate, field: (name) => gate().querySelector(`[name="${name}"]`), kept: browser.window.kept });
}

/** Lets both clocks go on until something is so. */
export async function until(b, so, what) {
  for (let i = 0; i < 400; i++) {
    if (so()) return;
    b.frame();
    await new Promise((go) => setTimeout(go, 3));
  }
  assert.fail(`it never happened: ${what}`);
}

export function signIn(b, email, password) {
  b.field('email').value = email;
  b.field('password').value = password;
  b.field('password').focus();
  b.press('Enter');
}

/** Through the gate, and to a desk at rest. */
export async function comeIn(barkpark, id, how) {
  const b = visit(barkpark, how);
  if (b.gate().querySelector('.card')) signIn(b, `${id}@kelvin.example`, `${id}-in-the-test`);
  await until(b, () => b.desk && !b.gate(), `${id} is at the desk`);
  b.settle();
  return b;
}

/** The same tab, loaded again. Nothing is told to the old page: it is simply gone, as when a browser crashes. */
export async function again(barkpark, b) {
  b.store.close();
  b.window.navigator.locks.goes();
  return comeIn(barkpark, null, { address: b.window.location.href, kept: b.kept, net: b.net });
}

/** Nothing more goes into this browser. @param {any} b @param {RegExp} what */
export function isFull(b, what) {
  const { local } = b.kept;
  const { setItem } = local;
  const put = (name, text) => {
    if (what.test(name)) throw new Error('There is no room');
    setItem.call(local, name, text);
  };
  Object.defineProperty(local, 'setItem', { value: put, configurable: true });
  return () => Object.defineProperty(local, 'setItem', { value: setItem, configurable: true });
}

/** The number in the table. */
export const stock = (b) => b.text('.tr[data-market="GB"] [data-stock-now]');
/** The 1,700 units, from ⌘K. */
export function move(b) {
  b.ask('uk');
  b.settle();
  b.press('Enter', { metaKey: true });
}
/** A number written in the table. */
export function set(b, id, number) {
  b.double(`.tr[data-market="${id}"] [data-stock]`);
  b.write('.rows input', String(number));
  b.key('Enter');
}
