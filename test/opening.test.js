import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measures } from '../src/desk/density.js';
import { draw, html } from '../src/html.js';
import { layOut } from '../src/scenes.js';
import { bring } from '../src/start.js';
import { comesTo, numbers, says } from './help/widths.js';
import { open } from './stand-in/browser.js';

/** What is seen of each window when BarkOS opens, and how far a page is scrolled for it. */

/** The page as its style sheets lay it, line by line. How wide its letters are is added up and not measured: a picture in Chrome has the last word. */
function lay(win, { w, h }, place, density) {
  const { pt, lm, hm, lv, lr } = measures(density);
  const [page, column] = [win.querySelector('.page'), win.querySelector('.col')];
  const wide = Math.min(600, comesTo(says('.col', 'max-width', place.w), place.w));
  const lines = (one, letter) => Math.ceil((one.textContent.length * letter) / wide);
  const [first, second] = win.querySelectorAll('.decide button').map(({ textContent }) => textContent.length * 6.6 + 22);
  const above = { lead: lm, H2: hm, P: 8, more: 16, block: lv };
  let [y, before] = [pt, ''];
  for (const one of column.children.filter(({ classList }) => !classList.contains('others'))) {
    const kind = one.classList.contains('lead') ? 'lead' : one.classList.contains('live') || one.classList.contains('decide') ? 'block' : one.tag.toUpperCase();
    const high = one.classList.contains('live') ? 9 + lr * (1 + one.querySelectorAll('.lr').length) : one.classList.contains('decide') ? (first + 8 + second > wide ? 64 : 28) : kind === 'H1' ? 40 * lines(one, 15) : kind === 'lead' ? 26 * lines(one, 9) : 24 * lines(one, 7.5);
    const top = (y += kind === 'P' && before === 'P' ? above.more : (above[kind] ?? 0));
    one.getBoundingClientRect = () => ({ top: place.y + 48 + top - page.scrollTop, bottom: place.y + 48 + top + high - page.scrollTop });
    [y, before] = [y + high, kind];
  }
  page.getBoundingClientRect = () => ({ top: place.y + 48, bottom: place.y + place.h });
  Object.assign(page, { scrollTop: 0, scrollHeight: Math.max(y + 64, place.h - 48), clientHeight: place.h - 48 });
}

for (const [w, h, isWhole] of [[1280, 720, true], [1280, 800, true], [1440, 900, true], [1920, 1200, true], [1280, 640, false], [1280, 570, false], [390, 844, false], [430, 932, false], [390, 664, false], [375, 667, false], [768, 1024, false], [375, 553, false], [390, 480, false], [320, 568, false], [320, 497, false], [320, 454, false]])
  test(`opened at ${w} × ${h} the white button is seen without scrolling${isWhole ? ', and so is all of the page above it' : ''}`, async () => {
    const b = await open('', { size: { w, h } });
    const [win, { place, density, shows }] = [b.win('launch'), layOut('', { w, h }).at(-1)];
    const [page, button] = [win.querySelector('.page'), win.querySelector('.decide')];
    assert.match(button.textContent, /^Move 1,700 units/);
    lay(win, { w, h }, place, density);
    bring(win, shows);
    page.scrollTop = Math.min(page.scrollTop, page.scrollHeight + numbers(page.style['--more'] || '0px')[0] - page.clientHeight); // no browser goes further
    const [edge, box] = [page, button].map((one) => one.getBoundingClientRect());
    assert.ok(box.top >= edge.top && box.bottom <= edge.bottom, `it stands from ${box.top} to ${box.bottom}, and the page is seen from ${edge.top} to ${edge.bottom}`);
    assert.equal(page.scrollTop === 0, isWhole);
    if (isWhole) return;
    const cut = win.querySelector('.col').children.filter((one) => !one.classList.contains('others')).filter((one) => { const { top, bottom } = one.getBoundingClientRect(); return top < edge.top && bottom > edge.top && !(one.dataset.para === 'launch-why' && (edge.top - top) % 24 === 0); });
    assert.deepEqual(cut.map(({ textContent }) => textContent), [], 'no line is cut at the top');
    const why = win.querySelector('[data-para="launch-why"]').getBoundingClientRect();
    assert.ok(why.bottom - edge.top >= 24, 'nobody has to press a button without a word about what it costs');
  });

/** Whoever writes takes paragraphs away and puts others in, and the next time BarkOS opens the page is another. */
const para = (win, name) => win.querySelector(`[data-para="${name}"]`);
for (const [what, change] of [
  ['both paragraphs under it are gone', (win) => ['launch-what', 'launch-why'].forEach((name) => para(win, name).remove())],
  ['there is a paragraph of your own over the buttons', (win) => para(win, 'launch-why').after(draw(win.ownerDocument, html`<p>${'We ship on Monday. '.repeat(4)}</p>`))],
  ['there is a heading of your own over the buttons', (win) => para(win, 'launch-why').after(draw(win.ownerDocument, html`<h2>On Monday</h2>`))],
])
  test(`where ${what}, no line is cut at the top either`, async () => {
    for (let seen = 70; seen <= 260; seen += 3) { // px of the page: lower than any phone shows, so what is your own is reached too
      const size = { w: 375, h: 480 };
      const b = await open('', { size });
      const [win, { place: { y }, density, shows }] = [b.win('launch'), layOut('', size).at(-1)];
      const place = { y, h: 48 + seen, w: 359 };
      const [page, button] = [win.querySelector('.page'), win.querySelector('.decide')];
      change(win);
      lay(win, size, place, density);
      bring(win, shows);
      const [edge, box] = [page, button].map((one) => one.getBoundingClientRect());
      assert.ok(box.top >= edge.top && box.bottom <= edge.bottom, `with ${seen} px the buttons stand from ${box.top} to ${box.bottom}`);
      for (const one of win.querySelector('.col').children.filter(({ classList }) => !classList.contains('others'))) {
        const { top, bottom } = one.getBoundingClientRect();
        const isCut = top < edge.top && bottom > edge.top && !(one.matches('p:not(.lead)') && (edge.top - top) % 24 === 0);
        assert.ok(!isCut, `with ${seen} px “${one.textContent.slice(0, 30)}” is cut`);
      }
    }
  });

/** The stand-in is only roughly right about heights, so this phone is lower than any. That the button is seen is measured in Chrome. */
test('on a low phone both windows are scrolled to what the scene is about, and on a large screen neither is', async () => {
  const down = async (size) => {
    const b = await open('', { size });
    return [b.win('launch').querySelector('.page'), b.win('markets').querySelector('.rows')].map((box) => box.scrollTop > 0);
  };
  assert.deepEqual(await down({ w: 375, h: 560 }), [true, true]);
  assert.deepEqual(await down({ w: 1600, h: 1000 }), [false, false]);
});
