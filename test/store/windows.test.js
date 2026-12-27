// Several windows of one browser on the memory store, when the one that keeps the place goes away in the middle of something.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shared } from '../../src/store/lines.js';
import { MemoryStore } from '../../src/store/memory.js';
import { look, move, START, stock, until } from './looking.js';

/** One lock, as a browser gives it: to one window at a time, and to the next in line when that one closes. */
function lock() {
  const queue = [];
  let held = false;
  return {
    request(name, options, act = options) {
      if (options.ifAvailable) return act(held ? null : ((held = true), { name }));
      queue.push(act);
    },
    /** The window that holds it has gone. */
    pass: () => queue.shift()?.({}),
  };
}

test('a change on its way to a window that closes is asked of the next one, and counts once', async () => {
  const locks = lock();
  const name = `windows ${crypto.randomUUID()}`;
  const channels = [];
  const open = () => {
    const channel = new BroadcastChannel(name);
    channels.push(channel);
    return shared({ locks, channel, start: { docs: START } }, (line) => new MemoryStore({ line, me: { id: 'nora', name: 'Nora Lind' } }));
  };
  const [, second, third] = [await open(), await open(), await open()];
  const screens = [look(second), look(third)];
  await until(() => screens.every(({ value }) => value), 'the content in all three');

  channels[0].close();
  const commit = third.commit(move('DE', 'GB', 1700));
  assert.equal(third.state, 'saving');
  await new Promise((go) => setTimeout(go, 30));
  locks.pass();
  await until(() => third.state === 'live', 'an answer');
  await commit.done;
  await until(() => stock(screens[0], 'GB') === 7900, 'the move in the window that keeps the place now');
  assert.equal(stock(screens[1], 'GB'), 7900);
  for (const channel of channels) channel.close();
});
