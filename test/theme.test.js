import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readStyles } from './stand-in/boxes.js';
import { open } from './stand-in/browser.js';

/** Light and dark. */

const button = (b) => b.button(/Light or dark/);
const isIn = (b, theme) => b.element.classList.contains(theme) && b.all('.wall').every((wall) => wall.classList.contains('rest') === (wall.dataset.theme !== theme));
/** The desk as it was, while it is seen. */
const old = (b) => b.document.body.children[1];
const lightOf = (b) => (old(b) ? Number(old(b).style.opacity || 1) : 0);
/** @returns {number[]} the old desk's light in each picture */
const run = (b, pictures) => Array.from({ length: pictures }, () => (b.frame(), lightOf(b)));
const isOver = (b) => b.document.body.children.length === 1 && !b.desk.look.old;

test('the old desk stays on top of the new one and lets go of its light, and all of it takes 240 ms', async () => {
  const b = await open('?theme=dark#write');
  await new Promise((go) => setImmediate(go));
  assert.match(b.one('.wall[data-theme="dark"] .photo').getAttribute('src'), /desk-dark\.jpg$/, 'the large photograph has come');
  const wall = b.one('.wall[data-theme="light"]');
  assert.ok(b.light(wall) <= 0.001, 'the other photograph hangs there already, unseen');
  b.tap(button(b));
  assert.equal(b.light(wall), 1);
  assert.ok(isIn(b, 'light') && old(b).classList.contains('dark') && !old(b).classList.contains('light'), 'dressed in the picture of the press');
  assert.match(b.window.location.search, /theme=light/);
  assert.match(old(b).querySelector('.photo').getAttribute('src'), /desk-dark-1280\.jpg$/, 'it has a photograph that is quick to read');
  assert.ok(b.all('img[data-dark]').every((image) => /-light\.(svg|jpg)$/.test(image.getAttribute('src'))));
  const light = run(b, 15);
  assert.ok(light.at(-1) === 0 && light.at(-3) > 0 && light.every((x, i) => !i || x <= light[i - 1]), String(light));
  assert.ok(light.filter((x) => x > 0.35 && x < 0.66).length <= 1, `too long in the grey, where nothing can be read: ${light}`);
  assert.ok(isOver(b) && isIn(b, 'light'));
});

test('it turns round from where it is, and ends as the last press said', async () => {
  const b = await open('?theme=dark#write');
  b.tap(button(b));
  run(b, 7);
  const there = lightOf(b);
  assert.ok(there > 0.05 && there < 0.95, String(there));
  b.tap(button(b));
  assert.ok(Math.abs(lightOf(b) - there) < 0.001);
  const back = run(b, 16);
  assert.ok(back.some((x) => x > there), String(back));
  assert.ok(isIn(b, 'dark') && b.desk.theme === 'dark' && isOver(b));
  for (let i = 0; i < 9; i++) {
    b.tap(button(b));
    assert.ok(b.document.body.children.length <= 2, 'never more than one old desk');
    run(b, i % 4);
  }
  run(b, 20);
  assert.ok(isIn(b, 'light') && b.desk.theme === 'light' && isOver(b));
});

test('pressed twice in one picture, it is as it was', async () => {
  const b = await open('?theme=dark#write');
  b.tap(button(b));
  b.tap(button(b));
  run(b, 16);
  assert.ok(isIn(b, 'dark') && b.desk.theme === 'dark' && isOver(b));
  assert.match(b.window.location.search, /theme=dark/);
});

test('what stands out of focus behind ⌘K is painted from small photographs, also after the first change of theme', async () => {
  const b = await open('?theme=dark#desk');
  const isRead = (name) => b.window.asked.some((address) => address.endsWith(name));
  assert.ok(isRead('desk-dark-480.jpg') && isRead('desk-light-480.jpg'), 'or the large one is decoded while everything waits');
  b.tap(b.all('.di').find((one) => one.dataset.app === 'pictures'));
  b.settle();
  await null;
  assert.ok(isRead('kelvin-two-dark-480.jpg'));
});

test('⌘K shows the desk out of focus as it is now: with the pictures of this theme, also when it turned back halfway', async () => {
  const b = await open('?theme=dark#desk');
  b.click(b.all('.di').find((one) => one.dataset.app === 'pictures'));
  await null;
  /** The photographs ⌘K paints behind itself. */
  const painted = async () => {
    await null; // the backdrop hears of what has changed
    const found = new Set();
    b.document.pen.drawImage = (image) => found.add([...b.desk.backdrop.small].find(([, copy]) => copy === image)?.[0].split('/').at(-1));
    b.command('k');
    b.settle();
    b.key('Escape');
    return [...found].filter((name) => name?.endsWith('.jpg')).sort();
  };
  const small = (theme) => [`desk-${theme}-480.jpg`, `kelvin-two-${theme}-480.jpg`];
  assert.deepEqual(await painted(), small('dark'));
  assert.ok(b.window.asked.some((address) => address.endsWith('kelvin-two-light-480.jpg')), 'read before the theme changes');
  b.click(button(b));
  assert.deepEqual(await painted(), small('light'));
  b.tap(button(b));
  run(b, 7);
  b.tap(button(b));
  b.settle();
  assert.deepEqual(await painted(), small('light'), 'turned back');
  b.click(button(b));
  assert.deepEqual(await painted(), small('dark'));
});

test('while somebody writes, nobody looks through the whole desk for pictures', async () => {
  const b = await open('?theme=dark#write');
  const { element } = b;
  const looked = [];
  const { querySelectorAll } = element;
  element.querySelectorAll = (selector) => (looked.push(selector), querySelectorAll.call(element, selector));
  b.one('.col p').append(b.document.createTextNode('and so on'), b.document.createElement('span'));
  await null;
  assert.deepEqual(looked.filter((selector) => /img/.test(selector)), []);
});

test('a picture in a window that was opened later is read in both themes before the theme changes', async () => {
  const b = await open('?theme=dark#desk');
  const isRead = (name) => b.window.asked.some((address) => address.endsWith(name));
  assert.ok(!isRead('kelvin-two-light.jpg'), 'nobody has asked for it yet');
  b.tap(b.all('.di').find((one) => one.dataset.app === 'pictures'));
  b.settle();
  await null;
  assert.ok(isRead('kelvin-two-light.jpg') && isRead('kelvin-two-dark.jpg'));
  assert.equal(new Set(b.window.asked).size, b.window.asked.length, 'and nothing is read twice');
});

test('a picture opened while the theme turns back is right when it turns once more, from the press and to the end', async () => {
  const b = await open('?theme=dark#desk');
  b.tap(button(b));
  run(b, 8);
  b.tap(button(b));
  run(b, 1);
  assert.ok(old(b) && !b.win('still'), 'on its way back, and the picture isn’t open yet');
  b.tap(b.all('.di').find((one) => one.dataset.app === 'pictures'));
  assert.ok(b.win('still').querySelector('img[data-dark]'));
  run(b, 1);
  assert.ok(old(b), 'it is still on its way');
  b.tap(button(b));
  const wrong = () => b.all('img[data-dark]').map((image) => image.getAttribute('src')).filter((address) => !/-light\.(svg|jpg)$/.test(address));
  assert.ok(old(b), 'the old desk is still seen');
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(wrong(), [], `picture ${i}`);
    b.frame();
  }
  assert.ok(isIn(b, 'light') && isOver(b));
});

test('the caret, what is written, an open menu and where things are scrolled stay, and keys and presses work all the time', async () => {
  const b = await open('?theme=dark#desk');
  const rows = b.all('[data-scrolls]')[0];
  rows.scrollTop = 40;
  b.desk.open('markets', { edit: 'GB' });
  b.document.writes('12');
  b.fire(b.button(/^File$/, '.mi'), 'pointerdown', b.middle(b.button(/^File$/, '.mi')));
  const { activeElement } = b.document;
  assert.equal(activeElement.value, '12');
  const [menu, windows] = [b.one('.menu'), b.all('.win')];
  b.desk.look.to('light');
  assert.equal(old(b).querySelectorAll('[data-scrolls]')[0].scrollTop, 40, 'the old desk, too');
  run(b, 5);
  assert.ok(b.one('.menu') === menu);
  assert.equal(rows.scrollTop, 40);
  assert.ok(b.document.activeElement === activeElement && activeElement.value === '12');
  assert.ok(b.all('.win').every((one, i) => one === windows[i]), 'they are the same windows');
  b.press('Escape');
  b.command('k');
  run(b, 2);
  assert.ok(b.has('.cmd input'), '⌘K comes while the theme changes');
  b.press('Escape');
  b.tap(b.all('.di').find((one) => one.dataset.app === 'document'));
  assert.ok(old(b), 'it is still on its way');
  assert.equal(b.desk.windows.front().app.id, 'document', 'and so does what is pressed in the Dock');
  assert.ok(old(b).inert && old(b).getAttribute('aria-hidden') === 'true', 'no key and no reader finds the old desk');
  assert.match(readStyles(), /\.desk\.old \{[^}]*pointer-events: none;/, 'every press goes through it');
  run(b, 20);
  assert.ok(isIn(b, 'light') && isOver(b));
});

test('scrolled down in Tasks, you see the same tasks while the theme changes and the window fills the desk', async () => {
  const b = await open('?theme=dark#write', { size: { w: 1093, h: 504 } });
  const list = b.win('tasks').querySelector('.list');
  list.scrollTop = 60;
  b.tap(button(b));
  assert.equal(old(b).querySelector('.list').scrollTop, 60);
  b.settle();
  b.tap(b.win('tasks').querySelector('[data-window-act="fill"]'));
  assert.equal(b.element.querySelector('.win.gone .list').scrollTop, 60);
});

test('the camera can hold it and step it', async () => {
  const b = await open('?camera=1&theme=dark#write');
  const camera = b.window.__motion;
  camera.pause();
  b.tap(button(b));
  run(b, 3);
  assert.equal(lightOf(b), 1);
  camera.seek(camera.now + 120);
  const there = lightOf(b);
  assert.ok(there < 1 && there > 0);
  run(b, 5);
  assert.equal(lightOf(b), there);
  camera.seek(camera.now + 125);
  assert.ok(isOver(b));
});

test('with reduced motion it is the same short fade', async () => {
  const b = await open('?theme=dark#write', { calm: true });
  b.tap(button(b));
  const light = run(b, 15);
  assert.ok(light.some((x) => x > 0 && x < 1) && light.at(-1) === 0 && isOver(b) && isIn(b, 'light'));
});
