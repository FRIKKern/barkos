import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barkbot } from '../src/apps/barkbot/index.js';
import { measures } from '../src/desk/density.js';
import { headline } from '../src/launch/markets.js';
import { onTopOf } from '../src/store/edits.js';
import { kelvin } from '../src/store/kelvin.js';
import { offers } from '../src/talk/known.js';
import { WIN, ask, go, put, rolls, sit, stock } from './help/barkbot.js';
import { comesTo, numbers, says } from './help/widths.js';
import { readStyles } from './stand-in/boxes.js';

/**
 * The room the conversation has beside the field under it. The stand-in lays nothing out, so this adds up what the style sheets
 * ask for. How low the window is, is counted in the narrowest one, where each question has a line of its own.
 */

const LINES = 4; // of an answer, under the question it answers

const css = readStyles();
const wide = barkbot.least.w;
const px = (selector, name) => numbers(says(selector, name, wide));

/** What one block of rules says of something. @param {string} rules */
const saidIn = (rules) => (selector, name) => {
  const found = [...rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)].findLast(([, who, body]) => who.split(',').some((one) => one.trim() === selector) && new RegExp(`(?:^|[;\\s])${name}:`).test(body));
  return found && new RegExp(`(?:^|[;\\s])${name}:\\s*([^;]+)`).exec(found[2])[1].trim();
};
const [, touch] = /@media \(pointer: coarse\) \{((?=\s*\.bot \{)(?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css) ?? [];
const [, slim, signs] = /@container bot \(max-width: (\d+)px\) \{((?=\s*\.head \{)(?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css) ?? [];
const finger = saidIn(touch);
const narrow = saidIn(signs);

test('however low the window is, there is room for a question and four lines of the answer', () => {
  assert.equal(says('.bot', 'container', wide), 'bot / size', 'BarkBot knows how high it is');
  const [, low, lowFoot] = /@container bot \(max-height: (\d+)px\) \{ \.offers \{ display: none; \} \.field \{ padding-bottom: (\d+)px; \} \}/.exec(css) ?? [0, 0, 0];
  const docs = kelvin();
  const one = (type, id) => docs.find((doc) => doc.type === type && doc.id === id);
  const count = offers({ one, all: (type) => docs.filter((doc) => doc.type === type) }).length;
  assert.ok(count > 1, 'there are questions to offer');
  const [bar, button] = [['.tb', 'height'], ['.bt', 'height']].map(([part, name]) => px(part, name)[0]);
  assert.equal(finger('.head', 'height'), 'var(--strip)');
  const head = Math.max(px('.head', 'height')[0], numbers(finger('.bot', '--strip'))[0]); // it is higher under a finger
  const [, , wideFoot] = px('.field', 'padding');
  const [above, , below] = px('.field .box', 'padding');
  const box = above + px('.field textarea', 'min-height')[0] + below;
  const asked = count * button + (count - 1) * px('.offers', 'gap')[0] + px('.offers', 'padding-bottom')[0];
  const line = px('.said-here', 'line-height')[0];
  const [round] = px('.said-here .you', 'padding');
  const needs = 2 * round + line + px('.said-here .you', 'margin-bottom')[0] + LINES * line + px('.said-here .barkbot', 'margin-bottom')[0];
  const shown = new Set();
  for (let high = barkbot.least.h; high <= 1200; high++) {
    const isOffered = high - bar > Number(low);
    const foot = isOffered ? wideFoot : Number(lowFoot);
    const room = high - bar - head - foot - box - (isOffered ? asked : 0);
    assert.ok(room >= needs, `in a window ${high} px high the conversation has ${room} px, and needs ${needs}`);
    shown.add(isOffered);
  }
  assert.deepEqual([...shown], [false, true], 'the questions are there when there is room for both');
  assert.ok(barkbot.size(true)[1] - bar > Number(low), 'and in the window as it opens');
});

test('however low the window is, the market an answer led to is seen whole over what stands under the table', async () => {
  const [, low, tight] = /@container bot \(max-height: (\d+)px\) \{((?=\s*\.pane \.sum \{)(?:[^{}]*\{[^{}]*\})*)\s*\}/.exec(css) ?? [0, 0, ''];
  const given = saidIn(tight);
  const [line, days] = [px('.rest', 'line-height')[0], px('.sp', 'height')[0]]; // the first of the two lines has the fourteen days in it
  const lines = (selector) => 2 * px(selector, 'padding')[0] + 1 + Math.max(line, days) + line + px(`${selector} p + p`, 'margin-top')[0];
  const under = lines('.rest');
  const head = px('.thead', 'height')[0] + px('.hr', 'height')[0];
  const [above] = px('.rows', 'padding');
  const bar = px('.tb', 'height')[0];
  const b = await sit({ address: '#beside', isOpen: false });
  const edge = b.win('markets').querySelector('[data-edge="s"]');
  b.fire(edge, 'pointerdown', { clientX: 900, clientY: 800 });
  b.fire(edge, 'pointermove', { clientX: 900, clientY: 0 });
  b.fire(edge, 'pointerup', { clientX: 900, clientY: 0 });
  const lowest = b.win('markets').getBoundingClientRect().height;
  const seen = new Set();
  for (const density of /** @type {const} */ ([36, 32, 28])) {
    const { rh, sum } = measures(density);
    const needs = above + rh + 6; // and a little air under it: see sheet.js
    for (let high = barkbot.least.h; high <= 640; high++)
      for (const strip of [px('.strip', 'height').at(-1), numbers(finger('.bot', '--strip'))[0]]) {
        const isTight = high - bar <= Number(low);
        const room = high - bar - strip - px('.tools', 'height')[0] - (isTight ? numbers(given('.pane .sum', '--sum'))[0] : sum) - head - under;
        assert.ok(room >= needs, `in BarkBot, ${high} px high with rows of ${rh}, the markets have ${room} px, and one needs ${needs}`);
        seen.add(isTight);
      }
    const own = lowest - bar - sum - head - under;
    assert.ok(own >= needs, `in the lowest window of its own, with rows of ${rh}, they have ${own} px`);
  }
  assert.deepEqual([...seen], [true, false]);
  assert.ok(barkbot.size(true)[1] - bar > Number(low), 'the window as it opens has the sum as it is');
  // the sum on its one line, or its words on two small ones beside the figure
  const [height, figure, words] = [['.pane .sum', '--sum'], ['.pane .sum', '--fl'], ['.pane .sum .say', 'line-height']].map(([part, name]) => numbers(given(part, name))[0]);
  assert.ok(height >= Math.max(figure, 2 * words));
  assert.deepEqual([given('.pane .sum', 'align-items'), given('.pane .sum', 'padding-top')], ['center', '0']);
  const room = wide - 2 * numbers(says('.sum', 'padding', wide).replace('var(--sumt)', ''))[0] - '12,345'.length * 13 - numbers(says('.say', 'margin-left', wide))[0];
  const late = kelvin().filter(({ type }) => type === 'market');
  for (const markets of [late, late.map((one) => ({ ...one, stock: one.orders, customs: false }))]) assert.ok(headline(markets).length * 6.4 <= 2 * 0.85 * room, headline(markets));
});

test('the conversation and the field under it stand right over each other, also where a scroll bar always takes its room', () => {
  assert.deepEqual([says('.field', 'overflow', 840), says('.field', 'scrollbar-gutter', 840), says('.log', 'scrollbar-gutter', 840)], ['hidden', 'stable', 'stable']);
  for (let width = barkbot.least.w; width <= 1920; width++)
    for (const bar of [0, 15, 17]) {
      const talk = (width > 619 ? width - numbers(says('.talks', 'width', width))[0] : width) - bar;
      const [said, field, most, inside] = [['.said-here', 'padding'], ['.field', 'padding'], ['.said-here', 'max-width'], ['.field > *', 'max-width']].map(([part, name]) => numbers(says(part, name, width) ?? '0'));
      const words = Math.min(most[0], talk) - 2 * said[1];
      assert.equal(Math.min(inside[0], talk - 2 * field[1]), words, `at ${width} px with a bar of ${bar}`);
    }
});

test('whoever rolls back just as more of the answer comes is not pulled down again', async () => {
  const b = await sit();
  const { log, picture } = rolls(b);
  go(b, 'left');
  ask(b, 'Who has work left?');
  b.run(60);
  picture();
  log.scrollTop -= 30;
  const { scrollTop } = log;
  b.run(200); // more of it, and the browser has not told of the roll yet
  assert.equal(log.scrollTop, scrollTop);
  picture();
  await b.rest();
  assert.equal(log.scrollTop, scrollTop);
});

test('whoever reads a little over the end follows the answer when the end comes into sight', async () => {
  const b = await sit();
  const { log, fromEnd, picture } = rolls(b);
  go(b, 'left');
  ask(b, 'Who has work left?');
  put(b, 'And\nthen');
  b.run(60);
  picture();
  log.scrollTop -= 20;
  picture();
  put(b, 'And'); // the field is a line lower, and nothing was rolled
  await b.rest();
  assert.equal(fromEnd(), 0);
});

test('what can be asked follows the desk, and the button you are on is still there', async () => {
  const b = await sit();
  const buttons = () => b.all(`${WIN} .offers button`);
  const asks = () => buttons().map((one) => one.textContent);
  const button = buttons()[1];
  assert.equal(button.textContent, 'What if we move the 1,700 units?');
  button.focus();
  b.desk.commit({ label: 'Change units', edits: [onTopOf(b.desk.content.one('decision', 'february'), { units: 1900 })] });
  await b.rest();
  assert.deepEqual(asks(), ['What blocks the launch?', 'What if we move the 1,900 units?', 'Who has work left?']);
  assert.ok(b.document.activeElement === button && buttons()[1] === button);
  const said = b.all(`${WIN} .barkbot`).length;
  b.click(button);
  await b.rest();
  assert.equal(b.all(`${WIN} .barkbot`).length, said + 1);
  assert.match(b.all(`${WIN} .barkbot`).at(-1).textContent, /^The United Kingdom has .* would get .*1,900 more/, 'and it is answered');
});

test('beside a file the conversation has 440 px and the file 520, at every width that has room for both', () => {
  const wides = [...css.matchAll(/@container bot \(min-width: (\d+)px\) \{[^@]*?\.bot\.with \.pane \{[^}]*?width: (clamp\(.*?\)); \}/g)].map(([, from, width]) => ({ from: Number(from), width }));
  assert.deepEqual(wides.map(({ from }) => from), [960, 1184]);
  assert.match(css, /@container bot \(min-width: 960px\) and \(max-width: 1183px\) \{[^@]*\.bot\.with:not\(\.listing\) \.talks, \.bot\.with\.listing \.talk \{ display: none; \}/, 'the list folds away in between');
  assert.match(css, /@container bot \(max-width: 959px\) \{[^@]*\.bot\.reading \.talks, \.bot\.reading \.talk \{ display: none; \}/, 'and under that the file covers both');
  assert.match(css, /\.place > \.app \{ container-type: inline-size; \}/, 'an app asks how wide its tab is, not the window');
  for (let wide = 960; wide <= 2560; wide++)
    for (const chosen of ['56%', '100px', '520px', '3000px']) {
      const file = comesTo(wides.findLast(({ from }) => from <= wide).width.replace('var(--file)', chosen), wide);
      const talk = wide - file - (wide >= 1184 ? numbers(says('.talks', 'width', wide))[0] : 0);
      assert.ok(file >= 520 && talk >= 440, `at ${wide} px with ${chosen} the file has ${file} and the conversation ${talk}`);
    }
});

test('under a finger every button over a file is 44 px each way, looks as large as for a mouse, and none lies over another', () => {
  const round = (selector) => numbers(finger(selector, 'border-width') ?? finger(selector, 'border'))[0];
  const least = 320 - 16; // the window on the narrowest phone
  const SMALL = '.tab button[data-act]';
  for (const one of [SMALL, '.strip .add']) assert.deepEqual([finger(one, 'width'), finger(one, 'height')], ['44px', '44px'], one);
  for (const [one, seen] of [[SMALL, px(SMALL, 'height')[0]], ['.strip .add', px('.strip .add', 'height')[0]], ['.tab', px('.tab', 'height')[0]], ['.tab button', px('.tab button', 'height')[0]], ['.strip .back', px('.bt', 'height')[0]], ['.head .bt', px('.bt', 'height')[0]]]) {
    assert.equal(finger(one, 'height'), '44px', one);
    assert.equal(44 - 2 * round(one), seen, `${one} looks as large as it did`);
  }
  assert.equal(finger('.tab', 'background-clip'), 'padding-box');
  assert.deepEqual([says('.tab.on', 'background', least), says('.tab.on', 'background-color', least)], [undefined, 'var(--on)'], 'and the colour of the one in front leaves that as it is');
  for (const one of ['.head .bt', '.strip .back']) assert.equal(finger(one, 'min-width'), '44px', one);
  assert.equal(finger('.head .follow', 'height'), '44px');
  assert.doesNotMatch(touch, /margin|inset|position|transform/, 'nothing is laid over what stands beside it');
  assert.ok(numbers(finger('.bot', '--strip'))[0] >= 44 + 1, 'and they have room in the strip');
  assert.equal(says('.strip', 'height', least), 'var(--strip, 40px)');
  assert.match(css, /@container bot \(min-width: 960px\) \{[^@]*\.bot\.with \.head \{ height: var\(--strip, 40px\); \}/, 'side by side, the line under it and the one over the conversation are one');
  // there the tab in front, with its pin and its cross, is seen whole
  const [, side] = px('.strip', 'padding');
  const [, inside] = numbers(finger('.tabs', 'padding'));
  const room = least - 2 * side - 2 * 44 - 3 * px('.strip', 'gap')[0] - px('.strip .sub', 'padding-left')[0] - 2 * inside;
  const tab = comesTo(finger('.tab', 'max-width'), least);
  assert.ok(tab <= room && tab - 2 * 44 >= 80, `the tab has ${tab} px of ${room}`);
});

test('in the narrowest window the conversation says what it is called, and the whole tab in front is seen, also with a mouse', () => {
  const LETTER = 7; // px, a wide one of 13
  const words = (text) => text.length * LETTER;
  const [, side] = px('.head', 'padding');
  const [sign] = numbers(narrow('.head .bt', 'width'));
  assert.deepEqual([narrow('.head .bt span', 'display'), narrow('.strip .back span', 'display'), narrow('.head .bt', 'padding'), narrow('.strip .back', 'width')], ['none', 'none', '0', `${sign}px`]);
  const follow = 2 * px('.follow', 'padding')[1] + px('.follow i', 'width')[0] + px('.follow', 'gap')[0] + words('Follow chat');
  const title = (window, button) => window - 2 * side - 2 * button - follow - 4 * numbers(narrow('.head', 'gap'))[0];
  assert.ok(title(wide, sign) >= words('Unblock t'), `with a mouse it has ${title(wide, sign)} px`);
  assert.ok(title(wide - 16, 44) >= words('Unblo'), `under a finger it has ${title(wide - 16, 44)} px`);
  // where the words of the buttons come back, there is room for them
  const full = Number(slim) + 1 - 2 * side - 2 * (px('.head .bt', 'padding')[1] + numbers(says('.head .bt', 'padding', wide))[2] + 16 + 4) - words('ConversationsFile') - follow - 4 * px('.head', 'gap')[0];
  assert.ok(full >= words('Unblock t'), `at ${Number(slim) + 1} px it has ${full} px`);
  for (let window = wide; window <= Number(slim); window++) {
    const room = window - 2 * px('.strip', 'padding')[1] - sign - px('.strip .add', 'width')[0] - 3 * px('.strip', 'gap')[0] - px('.strip .sub', 'padding-left')[0] - 2 * px('.tabs', 'padding')[0];
    const tab = comesTo(narrow('.tab', 'max-width'), window);
    assert.ok(tab <= room && tab >= Math.min(room, 240), `at ${window} px the tab has ${tab} px of ${room}`);
  }
});

test('the line between them goes with the hand and with the arrows, never too far, and a double-click puts it back', async () => {
  const b = await sit({ address: '#desk' });
  b.desk.windows.close('markets');
  b.settle();
  b.click(stock(b));
  const [root, split, talk, pane] = ['.bot', '.split', '.talk', '.pane'].map((name) => b.one(`${WIN} ${name}`));
  const file = () => Number(/--file:(\d+)px/.exec(root.style.cssText.replaceAll(' ', ''))?.[1] ?? 600);
  Object.defineProperty(pane, 'offsetWidth', { get: file });
  Object.defineProperty(talk, 'offsetWidth', { get: () => 1120 - file() });
  split.focus();
  b.press('ArrowLeft');
  assert.equal(file(), 608);
  b.press('ArrowRight');
  b.press('ArrowRight');
  assert.equal(file(), 592);
  b.fire(split, 'pointerdown', { clientX: 500 });
  b.fire(split, 'pointermove', { clientX: 470 });
  assert.equal(file(), 622);
  b.fire(split, 'pointermove', { clientX: 0 });
  assert.equal(file(), 680, 'the conversation keeps 440');
  b.fire(split, 'pointermove', { clientX: 1100 });
  b.fire(split, 'pointerup', { clientX: 1100 });
  assert.equal(file(), 520);
  b.fire(split, 'pointermove', { clientX: 470 });
  assert.equal(file(), 520, 'it has been let go');
  b.fire(split, 'dblclick');
  assert.equal(root.style['--file'], '56%');
});
