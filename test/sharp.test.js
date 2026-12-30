import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { Gate } from '../src/gate/gate.js';
import { kelvin } from '../src/store/kelvin.js';
import { here } from '../src/store/lines.js';
import { MemoryStore } from '../src/store/memory.js';
import { Place } from '../src/store/place.js';
import { begin } from './stand-in/browser.js';
import { Element } from './stand-in/tree.js';

/** The large photograph: the desk doesn't wait for it, and when it comes, nobody sees more than finer grain. */

const LARGE = /desk-(dark|light)\.jpg$/;
/** The large photographs, each on its way until the test says so. @type {Map<string, { come: () => void, fail: () => void, picture: Promise<void> }>} */
let way;
beforeEach(() => (way = new Map()));
Element.prototype.decode = function () {
  const address = this.getAttribute('src');
  if (!LARGE.test(address)) return Promise.resolve();
  if (!way.has(address)) {
    const { promise, resolve, reject } = Promise.withResolvers();
    way.set(address, { picture: promise, come: resolve, fail: () => reject(new Error('it never came')) });
  }
  return way.get(address).picture;
};
const breath = () => new Promise((go) => setImmediate(go));
/** @param {'dark' | 'light'} theme */
const large = (theme) => [...way].find(([address]) => address.endsWith(`desk-${theme}.jpg`))?.[1];

const store = () => new MemoryStore({ line: here(new Place({ docs: kelvin() })), me: { id: 'you', name: 'You' } });
/** Pictures go by and small things come, but nothing large. */
async function lookAt(browser, pictures = 6) {
  for (let i = 0; i < pictures; i++) {
    browser.frame();
    await breath();
  }
}
async function visit(address, open = async () => ({ store: store() })) {
  const { browser } = begin({ address }, open);
  await lookAt(browser);
  return browser;
}
const isReady = (b) => b.document.documentElement.dataset.ready === '1';
const photo = (place, theme = 'dark') => {
  const photos = place.querySelectorAll(`.wall[data-theme="${theme}"] .photo`);
  assert.equal(photos.length, 1, 'one photograph on the wall, never none and never two');
  return photos[0].getAttribute('src').split('/').at(-1);
};

test('the desk is ready while the large photograph is on its way, and gets it when it comes', async () => {
  const b = await visit('?theme=dark#write');
  assert.ok(isReady(b), 'nobody waits for it');
  assert.equal(photo(b.element), 'desk-dark-1280.jpg');
  assert.equal(large('light'), undefined, 'the one that isn’t seen comes after the one that is');
  const before = b.one('.wall[data-theme="dark"] .photo');
  large('dark').come();
  await breath();
  assert.equal(photo(b.element), 'desk-dark.jpg');
  const after = b.one('.wall[data-theme="dark"] .photo');
  assert.equal(after.getAttribute('decoding'), 'sync', 'or its first picture may be a wall without a photograph');
  for (const name of ['class', 'data-small', 'alt']) assert.equal(after.getAttribute(name), before.getAttribute(name));
  assert.equal(photo(b.element, 'light'), 'desk-light-1280.jpg');
  large('light').come();
  await breath();
  assert.equal(photo(b.element, 'light'), 'desk-light.jpg');
});

test('if the large one never comes, the wall keeps the photograph it has', async () => {
  const b = await visit('?theme=light#write');
  large('light').fail();
  await breath();
  assert.equal(photo(b.element, 'light'), 'desk-light-1280.jpg');
  large('dark').come();
  await breath();
  assert.equal(photo(b.element), 'desk-dark.jpg', 'and the other one comes all the same');
});

test('it isn’t hung while something moves', async () => {
  const b = await visit('?theme=dark#write');
  b.tap(b.button(/Light or dark/));
  b.frame();
  assert.ok(b.desk.motion.busy);
  large('dark').come();
  await breath();
  assert.equal(photo(b.element), 'desk-dark-1280.jpg');
  await lookAt(b, 30);
  assert.ok(!b.desk.motion.busy);
  assert.equal(photo(b.element), 'desk-dark.jpg');
});

test('changed there and back before the large ones have come, there is a photograph in every picture', async () => {
  const b = await visit('?theme=dark#write');
  for (const theme of ['dark', 'light']) {
    b.tap(b.button(/Light or dark/));
    assert.equal(photo(b.element, theme === 'dark' ? 'light' : 'dark'), `desk-${theme === 'dark' ? 'light' : 'dark'}-1280.jpg`);
    const old = b.document.body.children[1];
    assert.equal(photo(old, theme), `desk-${theme}-1280.jpg`);
    assert.equal(old.querySelector('.photo').getAttribute('decoding'), 'sync', `${theme}: the browser may leave it out until it is decoded`);
    await lookAt(b, 30);
  }
});

test('changed before the desk is ready, each theme has its photograph', async () => {
  const typefaces = Promise.withResolvers();
  const { browser: b } = begin({ address: '?theme=dark#write' }, async () => ({ store: store() }));
  b.document.fonts.load = () => typefaces.promise;
  await lookAt(b);
  assert.ok(!isReady(b));
  b.tap(b.button(/Light or dark/));
  assert.equal(photo(b.element, 'light'), 'desk-light-1280.jpg', 'there in the picture of the press');
  assert.ok(!b.one('.wall[data-theme="light"]').classList.contains('rest'));
  await lookAt(b, 30);
  typefaces.resolve();
  await lookAt(b);
  assert.ok(isReady(b));
  for (const theme of ['light', 'dark']) {
    large(theme).come();
    await lookAt(b, 30);
    assert.equal(photo(b.element, theme), `desk-${theme}.jpg`);
  }
});

test('the camera waits until the large one hangs there', async () => {
  const b = await visit('?theme=light&camera=1#beside');
  assert.ok(!isReady(b));
  large('light').come();
  await lookAt(b);
  assert.ok(isReady(b));
  assert.equal(photo(b.element, 'light'), 'desk-light.jpg');
});

/** A desk behind a gate that opens when the test says so. */
async function atTheGate() {
  const open = Promise.withResolvers();
  let gate;
  const b = await visit('?theme=dark#desk', async ({ window, motion, theme }) => {
    gate = new Gate({ window, motion, theme, trial: null, now: () => 0 });
    await open.promise;
    return { store: store(), lift: () => gate.lift() };
  });
  return { b, wall: gate.element, open: open.resolve };
}
/** Until the gate begins to go. */
async function begins(b, wall) {
  for (let i = 0; !wall.style.opacity; i++) {
    assert.ok(i < 60, 'the gate never goes');
    await lookAt(b, 1);
  }
}

test('whoever signs in gets the large one too, and the wall is as sharp behind the gate when it goes', async () => {
  const { b, wall, open } = await atTheGate();
  assert.equal(photo(wall), 'desk-dark-1280.jpg');
  large('dark').come();
  await breath();
  assert.equal(photo(wall), 'desk-dark.jpg');
  open();
  await begins(b, wall);
  assert.equal(photo(b.element), 'desk-dark.jpg');
});

test('when the large one comes while the gate goes, the wall turns sharp once, and not before the gate is gone', async () => {
  const { b, wall, open } = await atTheGate();
  open();
  await begins(b, wall);
  large('dark').come();
  for (let i = 0; wall.parentNode; i++) {
    assert.ok(i < 60, 'it goes');
    assert.deepEqual([photo(wall), photo(b.element)], ['desk-dark-1280.jpg', 'desk-dark-1280.jpg'], `picture ${i}`);
    await lookAt(b, 1);
  }
  await lookAt(b, 30);
  assert.equal(photo(b.element), 'desk-dark.jpg');
});

test('whoever is let in at once doesn’t wait for the large one', async () => {
  const { b, wall, open } = await atTheGate();
  open();
  await lookAt(b, 30);
  assert.ok(isReady(b) && !wall.parentNode);
  assert.equal(photo(b.element), 'desk-dark-1280.jpg');
});

/** What a JPEG says of itself in its frame header. @param {Buffer} bytes */
function frame(bytes) {
  for (let at = 2; at < bytes.length; at += 2 + bytes.readUInt16BE(at + 2)) {
    const mark = bytes[at + 1];
    if (mark >= 0xc0 && mark <= 0xc2) return { passes: mark === 0xc2 ? 'many' : 'one', h: bytes.readUInt16BE(at + 5), w: bytes.readUInt16BE(at + 7) };
  }
  throw new Error('not a JPEG');
}

for (const [name, w, h] of /** @type {const} */ ([['desk-dark', 3200, 2000], ['desk-light', 3200, 2000], ['kelvin-two-dark', 2400, 1080], ['kelvin-two-light', 2400, 1080]]))
  test(`${name}.jpg is sharp on a large screen, light to fetch and quick to decode`, () => {
    const bytes = readFileSync(new URL(`../media/${name}.jpg`, import.meta.url));
    assert.deepEqual(frame(bytes), { passes: 'one', w, h }, 'one written in many passes takes about three times as long to decode');
    assert.ok(bytes.length / (w * h) < 0.075, `${bytes.length} bytes: how to make it lighter stands in docs/SHAPE.md`);
  });
