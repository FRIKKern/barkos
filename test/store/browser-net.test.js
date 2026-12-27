// The net the tests use must be as strict as a browser, and no stricter: a question nobody answered is asked again, a no stands.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { signIn } from '../../src/store/barkpark/session.js';
import { browserNet } from './browser-net.js';
import { FakeBarkpark } from './fake-barkpark.js';

let barkpark, session;
before(async () => {
  barkpark = await new FakeBarkpark().open();
  session = await signIn({ site: barkpark.site }, 'nora@kelvin.example', 'nora-in-the-test');
});
after(() => barkpark.close());

const save = (net, id, more = {}) =>
  net.fetch(`${barkpark.site}/w/kelvin/p/default/v1/data/mutate/production`, {
    method: 'POST',
    headers: { authorization: `Bearer ${session.token}`, 'content-type': 'application/json', 'idempotency-key': id, ...more },
    body: JSON.stringify({ mutations: [{ create: { _type: 'osTask', _id: id, title: id } }] }),
  });

test('cut in the middle of the question before the first save, the net asks again when it is back', async () => {
  const net = browserNet();
  const first = save(net, 'one');
  net.pull();
  await assert.rejects(first);
  net.cut = false;
  assert.equal((await save(net, 'two')).status, 200);
});

test('a call the page was never meant to make is stopped every time', async () => {
  const net = browserNet();
  for (let i = 0; i < 2; i++) await assert.rejects(save(net, `three-${i}`, { 'x-of-our-own': '1' }), /A browser would stop this POST/);
});
