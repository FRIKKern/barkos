// The contract against a real Barkpark, through the tunnel:
//
//   node --test-reporter=spec test/store/real.js http://127.0.0.1:18400 <Nora's password file> <Mateo's password file>
//
// Kelvin's own content is not touched. The tests make markets of their own and delete them, and what stood there before
// is compared with what stands there after. A desk that is open meanwhile sees them come and go. It asks about half of
// what Barkpark lets one person ask in a minute, so wait a minute between two runs.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { Doors } from '../../src/store/barkpark/doors.js';
import { PACE } from '../../src/store/barkpark/line.js';
import { signIn } from '../../src/store/barkpark/session.js';
import { typeThere } from '../../src/store/barkpark/shape.js';
import { kelvin } from '../../src/store/kelvin.js';
import { Apart } from './apart.js';
import { browsers, THERE } from './barkpark-world.js';
import { contract } from './contract.js';

const [site, ...files] = process.argv.slice(2);
const stop = (why) => { console.error(why); process.exit(2); };
// There are Barkparks with real people in them. This may only ever meet the one at the end of our own tunnel.
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(site ?? '') || files.length !== 2) stop('real.js http://127.0.0.1:<port> <password file of Nora> <password file of Mateo>');
for (const file of files) if (statSync(file).mode & 0o077) stop(`${file} can be read by others. First: chmod 600 ${file}`);

const people = ['nora', 'mateo'];
const sessions = new Map();
for (const [i, person] of people.entries()) sessions.set(person, await signIn({ site }, `${person}@kelvin.example`, readFileSync(files[i], 'utf8').trim()).catch((no) => stop(`${person}: ${no.say}`)));

const doors = new Doors({ site, token: sessions.get('nora').token });
const types = [...new Set([...kelvin().map(({ type }) => type), 'change'])].map(typeThere);
/** What stands there, as name and version. */
const everything = async () => (await Promise.all(types.map((type) => doors.list(type)))).flat().map((doc) => `${doc._type} ${doc._id} ${doc._rev}`).sort();

async function makeWorld() {
  const apart = new Apart();
  await doors.save(apart.out({ mutations: THERE.map((create) => ({ create })) }).mutations, crypto.randomUUID());
  const world = browsers({ site, pace: PACE, patience: 400, sessionOf: async (person) => sessions.get(person), netFor: (net) => apart.through(net.fetch) });
  return {
    ...world,
    /** A real no from Barkpark: the change also asks for something that isn't there. */
    refuse(store) {
      world.browser(store).net.bend = ({ mutations }) => ({ mutations: [...mutations, { patch: { type: 'osMarket', id: `${apart.mark}nobody`, inc: { stock: 1 } } }] });
    },
    async end() {
      await world.end();
      await doors.save([...apart.made.values()].map((one) => ({ delete: { ...one, ifExists: true } })), crypto.randomUUID());
    },
  };
}

describe(`Barkpark at ${site}`, () => {
  let stood;
  before(async () => { stood = await everything(); });
  contract('real Barkpark', makeWorld);
  it("leaves Kelvin's content as it found it", async () => assert.deepEqual(await everything(), stood));
  after(async () => { for (const session of sessions.values()) await new Doors({ site, token: session.token }).signOut(); });
});
