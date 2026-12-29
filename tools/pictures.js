/**
 * Takes the pictures in README.md anew, of the desk as it lies in this folder:
 *
 *   npm run pictures            into docs/pictures/
 *   npm run pictures -- <folder>
 *
 * It opens the desk in the Chrome you have, and does with the mouse and the keys what a person would. A film is the same thing
 * photographed on the desk's own clock, 40 pictures a second, so what moves goes at the speed the desk has. The pace of the hand is ours,
 * and so is the pointer that is seen on its way to the number and to Undo: a photograph has none.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { begin, wait } from './pictures/browser.js';
import { NAMES, PLACES, SAID, SEEN } from './pictures/names.js';
import { film } from './pictures/webp.js';
import { serve } from './serve.js';

const HEAVIEST = 1_000_000; // bytes, as in check.js
const STEP = 25; // ms from one picture to the next while something moves
const MOVES = 700; // ms until everything has come to rest
const READ = 1600; // ms, so “Short” can be read before anything happens
const COMES = 600; // ms for the pointer to come to what it presses

/** The whole screen, wide for a page and narrow for a phone. The narrow one is as high as the table on the page needs to be seen whole. */
const SHAPES = [
  { name: '', size: { width: 1280, height: 840, sharp: 1.5 } },
  { name: '-narrow', size: { width: 480, height: 1072, sharp: 2 }, isPhone: true },
];

const ITALY = '.win.sheets [data-market="IT"]';
/** What must stand there. If a word is missing, the README would say what isn't so. */
const BEFORE = { '.win.document': ['Eleven of fourteen markets have the stock they need.', '3 not ready'], '.win.sheets': ['4,314', 'units missing in three markets'], [ITALY]: ['2,400', 'Short'] };
const AFTER = { '.win.document': ['Twelve of fourteen markets have the stock they need.', '2 not ready'], '.win.sheets': ['3,821', 'units missing in two markets'], [ITALY]: ['Ready'], '.note': ['Italy changed from 2,400 to 2,900', 'Undo'] };

/** @typedef {import('./pictures/browser.js').Hand} Hand */

/** @param {Hand} hand @param {Record<string, string[]>} words */
async function mustSay(hand, words) {
  for (const [selector, wanted] of Object.entries(words)) {
    const says = await hand.ask(`document.querySelector(${JSON.stringify(selector)})?.innerText.replace(/\\s+/g, ' ')`);
    for (const word of wanted) if (!says?.includes(word)) throw new Error(`“${word}” isn’t in ${selector}, which says: ${says}`);
  }
}

/** @param {Hand} hand @param {string} when */
async function mustBeClear(hand, when) {
  const wrong = (await hand.ask(NAMES)) || (await hand.ask(SAID)) || (await hand.ask(SEEN));
  if (wrong) throw new Error(`${when}: ${wrong}`);
}

/** Lets the desk's clock go on, until everything rests if nothing else is said. @param {Hand} hand @param {(ms: number) => Promise<void>} [see] @param {number} [long] ms */
async function rest(hand, see = async () => {}, long = MOVES) {
  for (let ms = 0; ms < long; ms += STEP) {
    await hand.ask(`void __motion.seek(__motion.now + ${STEP})`);
    await see(STEP);
  }
}

/**
 * The pointer goes from the free ground under the last market to what it will press, so nobody thinks it happens by itself. A finger
 * goes nowhere: it is put down there.
 * @param {Hand} hand @param {(ms: number) => Promise<void>} see @param {boolean} isFinger @param {string} selector
 * @returns {Promise<(light: number, size?: number) => Promise<void>>} draws it there from now on
 */
async function goTo(hand, see, isFinger, selector) {
  const to = await hand.middle(selector);
  const from = await hand.ask("(() => { const r = document.querySelector('.win.sheets').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.bottom - 60 }; })()");
  const draw = (place, light, size = 1) => hand.call('point', { ...place, light, size, isFinger });
  for (let ms = STEP; ms <= COMES && !isFinger; ms += STEP) {
    const part = ms / COMES;
    const way = part * part * (3 - 2 * part);
    const place = { x: from.x + (to.x - from.x) * way, y: from.y + (to.y - from.y) * way };
    await hand.move(place);
    await draw(place, Math.min(1, ms / 150));
    await see(STEP);
  }
  return (light, size) => draw(to, light, size);
}

/** Italy's stock is pressed twice, 2900 is written, and Enter saves it. Nothing in the table may move for it, not even while it is written. @param {Hand} hand @param {{ see: (ms: number) => Promise<void>, isFinger: boolean }} [film] `see` is called with how long what is there now is seen. Without a film nothing points */
async function change(hand, film) {
  const before = await hand.ask(PLACES);
  const mustStand = async (/** @type {string} */ when) => {
    const now = await hand.ask(PLACES);
    if (now !== before) throw new Error(`something moved ${when}. Before: ${before}. After: ${now}`);
  };
  const stock = `${ITALY} [data-stock]`;
  const { see, isFinger } = film ?? { see: async () => {}, isFinger: false };
  const point = film ? await goTo(hand, see, isFinger, stock) : async () => {};
  const twice = async (/** @type {'over' | 'down' | 'up'} */ on) => {
    if (on === 'over') return isFinger ? undefined : rest(hand, see, 300);
    await point(on === 'up' && isFinger ? 0 : 1, on === 'down' ? 0.9 : 1);
    await rest(hand, see, 100);
  };
  await hand.press(stock, film && twice, 2);
  await mustStand('when the number was opened');
  await see(400);
  for (const letter of '2900') {
    await hand.type(letter);
    await point(0); // as on a Mac, where it goes when you write
    await mustStand(`when ${letter} was written`);
    await see(130);
  }
  await see(300);
  await hand.enter();
  await rest(hand, see);
  await mustSay(hand, AFTER);
  await mustStand('when it was saved');
}

/** Undo is pressed. @param {Hand} hand @param {(ms: number) => Promise<void>} see @param {boolean} isFinger */
async function takeBack(hand, see, isFinger) {
  const point = await goTo(hand, see, isFinger, '.note button');
  await hand.press('.note button', async (on) => {
    if (on === 'over') return isFinger ? undefined : see(450);
    if (on === 'up') return;
    await point(1, 0.9);
    await rest(hand, see, 100);
    await see(isFinger ? 350 : 200);
  });
  // then it goes: a finger at once, and the pointer when the numbers are back
  const gone = isFinger ? 200 : 600;
  let ms = 0;
  await rest(hand, async (more) => {
    ms += more;
    await point(Math.max(0, Math.min(1, (gone - ms) / 200)));
    await see(more);
  });
}

/** @param {Hand} hand @param {Hand} cutter @param {boolean} isFinger @returns {Promise<Buffer>} */
async function takeFilm(hand, cutter, isFinger) {
  /** @type {{ png: string, ms: number }[]} */
  const seen = [];
  const see = async (ms) => void seen.push({ png: await hand.look({ format: 'png' }), ms });
  await see(READ);
  await change(hand, { see, isFinger });
  await mustBeClear(hand, 'after');
  await see(2400);
  const end = { png: seen.at(-1).png, ms: seen.reduce((sum, one) => sum + one.ms, 0) - 1000 };
  await takeBack(hand, see, isFinger);
  await mustSay(hand, BEFORE);
  await mustBeClear(hand, 'after the undo');

  const pictures = [];
  for (const { png, ms } of seen) {
    const { webp, ...place } = (await cutter.call('cut', png)) ?? {};
    if (webp) pictures.push({ ...place, bytes: Buffer.from(webp, 'base64'), ms });
    else pictures.at(-1).ms += ms;
  }
  const made = film(pictures[0], pictures);
  const { pictures: count, ms, off } = await cutter.call('watch', made.toString('base64'), end.ms, [end.png, seen[0].png]);
  const long = seen.reduce((sum, one) => sum + one.ms, 0);
  // near the end it must look like the end, and not like the beginning
  if (count !== pictures.length || ms !== long || !off || off[0] > 1 || off[0] * 2 > off[1]) throw new Error(`Chrome shows ${count} pictures in ${ms} ms, ${off} off, and not ${pictures.length} in ${long}`);
  return made;
}

const folder = resolve(process.argv[2] ?? join(import.meta.dirname, '../docs/pictures'));
mkdirSync(folder, { recursive: true });
/** @type {string[]} */
const heavy = [];
/** @param {string} name @param {Buffer} picture */
function keep(name, picture) {
  if (picture.length > HEAVIEST) heavy.push(`${name} weighs ${picture.length} bytes, and ${HEAVIEST} is the most`);
  writeFileSync(join(folder, name), picture);
  console.log(`${name}  ${Math.round(picture.length / 1000)} kB`);
}

const server = serve({ port: 0 });
await new Promise((yes) => server.listen(0, '127.0.0.1', () => yes(undefined)));
const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
const home = `http://127.0.0.1:${port}/`;
const chrome = await begin();
try {
  const runs = (/** @type {string} */ file) => `${readFileSync(join(import.meta.dirname, 'pictures', file), 'utf8')};void 0`;
  for (const { name, size, isPhone = false } of SHAPES)
    for (const theme of ['light', 'dark']) {
      const hand = await chrome.page(`${home}?theme=${theme}&camera=1#beside`, size);
      await hand.until("document.documentElement.dataset.ready === '1'", 'the desk is ready');
      await wait(600);
      await hand.press(`${ITALY} .co`);
      await hand.ask('void __motion.pause()');
      await rest(hand);
      await mustSay(hand, BEFORE);
      await mustBeClear(hand, 'before');

      const cutter = await chrome.page(`${home}cutting-room`); // an empty page of ours, with nothing in it
      await cutter.ask(runs('cutting.js'));
      await hand.ask(runs('pointer.js'));
      keep(`change${name}-${theme}.webp`, await takeFilm(hand, cutter, isPhone));
      await cutter.close();

      // For those who want nothing to move: the same change made, and still there
      await change(hand);
      await mustBeClear(hand, 'in the still picture');
      keep(`desk${name}-${theme}.jpg`, Buffer.from(await hand.look({ format: 'jpeg', quality: 90 }), 'base64'));
      await hand.close();
    }
} finally {
  server.closeAllConnections();
  server.close();
  await chrome.stop();
}
if (heavy.length) {
  console.error(heavy.join('\n'));
  process.exitCode = 1;
}
