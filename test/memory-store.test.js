import assert from 'node:assert/strict';
import { test } from 'node:test';
import { here, shared } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Place } from '../src/store/place.js';
import { Refusal } from '../src/store/contract.js';
import { contract, START, until } from './store/contract.js';

const PEOPLE = { nora: { id: 'nora', name: 'Nora Lind' }, mateo: { id: 'mateo', name: 'Mateo Cruz' } };

/** A line that can be cut, and a place that can be made to say no. */
function testLine(place, open = true) {
  const line = here(place);
  let ear;
  let refusing = false;
  let losing = false;
  return {
    open,
    listen(listener) {
      ear = listener;
      line.listen({ ...ear, everything: (told) => this.open && ear.everything(told), news: (told) => this.open && ear.news(told) });
    },
    async save(sent) {
      if (!this.open) throw new Error('no net');
      if (refusing) {
        refusing = false;
        throw new Refusal('no_access', 'You may not change this one.');
      }
      await line.save(sent);
      if (losing) {
        losing = false;
        throw new Error('the answer was lost');
      }
    },
    close: () => line.close(),
    cut() {
      this.open = false;
      ear.changed();
    },
    mend() {
      this.open = true;
      ear.everything(place.everything());
      ear.changed();
    },
    refuse() {
      refusing = true;
    },
    loseAnswer() {
      losing = true;
    },
  };
}

contract('memory', async () => {
  const place = new Place({ docs: START });
  const browsers = new Map();
  const open = (me, kept = [], hasNet = true) => {
    let waiting = kept;
    const line = testLine(place, hasNet);
    const store = new MemoryStore({ line, me, keep: { read: () => structuredClone(waiting), write: (now) => (waiting = structuredClone(now)) } });
    browsers.set(store, { line, me, kept: () => waiting });
    return store;
  };
  const of = (store) => browsers.get(store).line;
  return {
    open: async (person) => open(PEOPLE[person]),
    async reopen(store) {
      const { me, kept, line } = browsers.get(store);
      store.close();
      return open(me, kept(), line.open);
    },
    cut: (store) => of(store).cut(),
    mend: (store) => of(store).mend(),
    refuse: (store) => of(store).refuse(),
    loseAnswer: (store) => of(store).loseAnswer(),
    end: () => browsers.forEach((_, store) => store.close()),
  };
});

/** A change on its way to the place, as a store sends it. */
const sent = (edits, more = {}) => ({ id: 'one', label: 'Move', by: 'nora', edits, knows: [], undoes: null, ...more });
const stockAt = (place, id) => place.everything().docs.find((doc) => doc.id === id).stock;

test('the place counts a change once, however often it is sent', () => {
  const place = new Place({ docs: START });
  const change = sent([{ type: 'market', id: 'GB', add: { stock: 1700 } }]);
  for (let i = 0; i < 3; i++) place.save(change);
  assert.equal(stockAt(place, 'GB'), 7900);
});

test('the place takes a change whole or not at all, and says no to it every time it comes', () => {
  const place = new Place({ docs: START });
  const change = sent([{ type: 'market', id: 'GB', add: { stock: 1700 } }, { type: 'market', id: 'ES', add: { stock: -9999 } }]);
  for (let i = 0; i < 2; i++) assert.throws(() => place.save(change), /not that many units/);
  assert.deepEqual([stockAt(place, 'GB'), stockAt(place, 'ES')], [6200, 2300]);
});

test('what is done is taken back once, also from two windows, and one thing after the other', () => {
  const place = new Place({ docs: START });
  const set = (id, stock, rev) => sent([{ type: 'market', id: 'GB', rev, set: { stock } }], { id });
  const undo = (id, undoes) => sent([], { id, undoes });
  place.save(set('a', 7000, '1'));
  place.save(set('b', 7100, '2'));
  place.save(undo('undo b', 'b'));
  place.save(undo('undo b again', 'b'));
  assert.equal(stockAt(place, 'GB'), 7000);
  place.save(undo('undo a', 'a'));
  assert.equal(stockAt(place, 'GB'), 6200);
  place.save(sent([{ type: 'market', id: 'GB', add: { stock: 1700 } }], { id: 'c' }));
  for (const id of ['undo c', 'undo c again']) place.save(undo(id, 'c'));
  assert.equal(stockAt(place, 'GB'), 6200);
});

test('a value written on top of an older version than somebody’s counting is refused', () => {
  const place = new Place({ docs: START });
  place.save(sent([{ type: 'market', id: 'GB', add: { stock: 1700 } }], { by: 'mateo' }));
  assert.throws(() => place.save(sent([{ type: 'market', id: 'GB', rev: '1', set: { stock: 6300 } }], { id: 'two' })), /Somebody else has changed this/);
  assert.equal(stockAt(place, 'GB'), 7900);
});

test('units are never counted twice while a change waits for its answer', async () => {
  const store = new MemoryStore({ line: here(new Place({ docs: START })), me: PEOPLE.nora });
  const seen = [];
  store.watch({ type: 'market', id: 'GB' }, ({ value }) => seen.push(value.stock));
  await store.commit({ label: 'Move', edits: [{ type: 'market', id: 'GB', add: { stock: 1700 } }] }).done;
  assert.deepEqual([...new Set(seen)], [6200, 7900]);
});

/** Locks as a browser gives them to its windows. */
function windows() {
  const queue = [];
  let holder = null;
  const next = () => {
    holder = queue.shift() ?? null;
    if (holder) holder.run();
  };
  return {
    lock(window) {
      return {
        request(name, options, act = options) {
          if (options.ifAvailable) return holder ? void act(null) : ((holder = { window }), void act({ name }));
          queue.push({ window, run: () => act({ name }) });
          if (!holder) next();
        },
      };
    },
    close(window) {
      queue.splice(0, queue.length, ...queue.filter((one) => one.window !== window));
      if (holder?.window === window) next();
    },
  };
}

test('the windows of one browser follow each other, also when the first one closes', async () => {
  const browser = windows();
  const channels = [];
  const open = async (window) => {
    const channel = new BroadcastChannel('test');
    channels.push(channel);
    return shared({ locks: browser.lock(window), channel, start: { docs: START } }, (line) => new MemoryStore({ line, me: PEOPLE.nora }));
  };
  const stock = (store) => {
    let now;
    store.watch({ type: 'market', id: 'GB' }, ({ value }) => (now = value?.stock));
    return () => now;
  };
  const add = (units) => ({ label: 'Move', edits: [{ type: 'market', id: 'GB', add: { stock: units } }] });

  const first = await open('first');
  const second = await open('second');
  const seen = [stock(first), stock(second)];
  await until(() => seen[1]() === 6200, 'the content in the second window');
  await second.commit(add(1700)).done;
  await until(() => seen[0]() === 7900 && seen[1]() === 7900, 'the move in both windows');

  first.close();
  channels[0].close();
  browser.close('first');
  const third = await open('third');
  const late = stock(third);
  await until(() => late() === 7900, 'what was done, in a window opened after the first had gone');
  await third.commit(add(100)).done;
  await until(() => seen[1]() === 8000, 'the second window keeps the place now');
  for (const channel of channels.slice(1)) channel.close();
});

test('without Promise.withResolvers the writer still hears both yes and no', async (t) => {
  const place = new Place({ docs: START });
  const line = testLine(place);
  const store = new MemoryStore({ line, me: PEOPLE.nora });
  const before = Promise.withResolvers;
  t.after(() => (Promise.withResolvers = before));
  Promise.withResolvers = undefined;
  const add = () => store.commit({ label: 'Move', edits: [{ type: 'market', id: 'GB', add: { stock: 100 } }] }).done;
  await add();
  line.refuse();
  await assert.rejects(add(), Refusal);
  assert.equal(stockAt(place, 'GB'), 6300);
});
