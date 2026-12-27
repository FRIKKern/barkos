// The contract's World with Barkpark behind it: real calls over the net, to the stand-in or to a real one.

import { openBarkpark } from '../../src/store/barkpark/open.js';
import { signIn } from '../../src/store/barkpark/session.js';
import { browserNet } from './browser-net.js';
import { START } from './contract.js';
import { FakeBarkpark } from './fake-barkpark.js';
import { No } from './fake-documents.js';

export const TYPES = ['market', 'page'];
export const PACE = { again: 20, together: 150, echo: 60, quiet: 60, answer: 40 };
export const THERE = START.map(({ type, id, ...fields }) => ({ _type: `os${type[0].toUpperCase()}${type.slice(1)}`, _id: id, ...fields }));

/** What a browser keeps through a reload, as far as we use it. */
export function box() {
  const kept = {};
  const quiet = (value) => ({ value, enumerable: false });
  return Object.defineProperties(kept, {
    getItem: quiet((name) => kept[name] ?? null),
    setItem: quiet((name, text) => void (kept[name] = String(text))),
    removeItem: quiet((name) => void delete kept[name]),
  });
}

/**
 * Browsers with people in them, on one Barkpark.
 * @param {{ site: string, sessionOf(person: string): Promise<any>, netFor?: (net: any) => typeof fetch, pace?: typeof PACE, patience?: number }} options
 */
export function browsers({ site, sessionOf, netFor = (net) => net.fetch, pace = PACE, patience = 300 }) {
  const all = new Map();
  let count = 0;
  async function launch(browser) {
    const store = await openBarkpark({ place: { site, fetch: browser.fetch }, session: browser.session, types: TYPES, storage: browser.storage, tab: browser.tab, pace, patience });
    all.set(store, browser);
    return store;
  }
  return {
    browser: (store) => all.get(store),
    async open(person, storage = box()) {
      const net = browserNet();
      return launch({ session: await sessionOf(person), person, net, fetch: netFor(net), storage, tab: `tab ${(count += 1)}` });
    },
    async reopen(store) {
      store.close();
      return launch(all.get(store));
    },
    cut: (store) => all.get(store).net.pull(),
    mend: (store) => void (all.get(store).net.cut = false),
    loseAnswer: (store) => void (all.get(store).net.lose = true),
    async end() {
      for (const store of all.keys()) store.close();
    },
  };
}

export async function makeWorld({ start = THERE, floors = { osMarket: { stock: 0 } }, pace } = {}) {
  const barkpark = await new FakeBarkpark({ start, floors }).open();
  const { site } = barkpark;
  const world = browsers({ site, pace, sessionOf: (person) => signIn({ site }, `${person}@kelvin.example`, `${person}-in-the-test`) });
  return {
    ...world,
    barkpark,
    refuse: (store) => barkpark.instead.push((person) => (person.id === store.me.id ? new No(403, 'forbidden', 'token lacks required permission') : null)),
    async end() {
      await world.end();
      await barkpark.close();
    },
  };
}
