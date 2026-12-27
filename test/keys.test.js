import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Refusal } from '../src/store/contract.js';
import { readStyles } from './stand-in/boxes.js';
import { open } from './stand-in/browser.js';
import { Pen } from './stand-in/pen.js';
import { until } from './store/looking.js';

/** Each browser has its own keyboard, even with two desks open side by side. */
const ctrl = { ctrlKey: true };
const meta = { metaKey: true };
const altGr = { ...ctrl, altKey: true };
const stock = (b, id = 'IT') => b.desk.content.one('market', id).stock;
const cell = (b, value) => {
  b.desk.open('markets', { edit: 'IT' });
  b.document.writes(value);
  return b.one('.cell input');
};

async function on(platform, scene = '#desk', options = {}) {
  const b = await open(scene, options);
  b.window.navigator.platform = platform;
  return b;
}

for (const [platform, held] of [['MacIntel', meta], ['iPhone', meta], ['iPad', meta], ['Win32', ctrl], ['Linux x86_64', ctrl], [undefined, meta]]) {
  test(`${platform ?? 'No platform'} opens search with O, even from a field, and holding it opens only once`, async () => {
    const b = await on(platform);
    const field = cell(b, '6500');
    assert.ok(b.press('o', held).prevented);
    assert.ok(b.desk.palette.isOpen);
    assert.ok(b.press('o', { ...held, repeat: true }).prevented);
    assert.ok(b.document.activeElement === b.one('.cmd input'));
    assert.ok(b.press('k', held).prevented);
    assert.ok(!b.desk.palette.isOpen && b.document.activeElement === field);
    assert.equal(stock(b), 2400);
  });

  test(`${platform ?? 'No platform'} saves the number without moving the caret or counting the change twice`, async () => {
    const b = await on(platform);
    const field = cell(b, '6500');
    [field.selectionStart, field.selectionEnd] = [2, 3];
    assert.ok(b.press('s', held).prevented);
    assert.equal(stock(b), 6500);
    b.settle();
    assert.ok(b.document.activeElement === field);
    assert.deepEqual([field.selectionStart, field.selectionEnd], [2, 3]);
    assert.ok(b.press('s', held).prevented);
    assert.equal(b.desk.mine().length, 1);
    b.document.writes('7');
    b.press('Enter');
    assert.equal(stock(b), 6570);
    b.press('z', held);
    assert.equal(stock(b), 6500);
    b.press('z', held);
    assert.equal(stock(b), 2400);
  });

  test(`${platform ?? 'No platform'} saves the page before the hand rests and leaves the caret in the words`, async () => {
    const b = await on(platform, '#write');
    const pen = new Pen(b);
    pen.at('Kelvin Two ships', 7).type('new ');
    const where = pen.where;
    const lead = () => b.desk.content.one('page', 'launch').lead;
    assert.doesNotMatch(lead(), /Kelvin new/);
    assert.ok(b.press('s', held).prevented);
    assert.match(lead(), /Kelvin new Two/);
    assert.ok(b.document.activeElement === pen.box);
    assert.equal(pen.where, where);
  });

  test(`${platform ?? 'No platform'} leaves Select All to the browser only in words`, async () => {
    const b = await on(platform, '#write');
    new Pen(b).at('Kelvin Two ships');
    assert.ok(!b.press('a', held).prevented);
    cell(b, '12');
    assert.ok(!b.press('a', held).prevented);
    b.desk.open('files');
    assert.ok(b.press('a', held).prevented);
    assert.ok(!b.has('.win.files .tr.on'));
    b.desk.palette.open('uk');
    assert.ok(!b.press('a', held).prevented);
    b.press('Tab');
    assert.ok(b.press('a', held).prevented);
  });
}

test('a refused number can be saved again without leaving the cell', async () => {
  const b = await on('Win32');
  const field = cell(b, '3100');
  const save = b.place.save.bind(b.place);
  b.place.save = () => { throw new Refusal('invalid', 'Try again later.'); };
  assert.ok(b.press('s', ctrl).prevented);
  await until(() => stock(b) === 2400 && b.text('.notes').includes('Try again later.'), 'the refusal');
  assert.ok(b.document.activeElement === field && field.value === '3100');
  b.place.save = save;
  b.press('s', ctrl);
  assert.equal(stock(b), 3100);
});

test('Control in a Mac field is left to the browser, even with the Edit menu open', async () => {
  const b = await on('MacIntel');
  const field = cell(b, '6500');
  for (const key of ['a', 'k', 'o', 's']) assert.ok(!b.press(key, ctrl).prevented, key);
  b.desk.menus.show('Edit');
  for (const key of ['a', 'k', 'o', 's', 'z']) {
    assert.ok(!b.press(key, ctrl).prevented, key);
    assert.equal(b.desk.menus.open, 'Edit');
    assert.ok(!b.desk.palette.isOpen && b.document.activeElement === field);
  }
  assert.ok(b.press('o', meta).prevented);
  assert.equal(b.desk.menus.open, null);
});

test('Control on a Mac cannot undo on the page or take the keys from an empty field', async () => {
  const b = await on('MacIntel', '#write');
  const pen = new Pen(b);
  pen.at('Where we stand').type(' here');
  assert.ok(!b.press('z', ctrl).prevented);
  assert.equal(pen.where, 'Where we stand here|');
  b.desk.palette.open();
  assert.ok(!b.press('z', ctrl).prevented);
  assert.ok(b.press('z', meta).prevented);
});

test('Ctrl+Y and Ctrl+Shift+Z both redo on the desk, and Ctrl+Y in a field belongs to the browser', async () => {
  const b = await on('Win32');
  cell(b, '2900');
  b.press('Enter');
  for (const [key, how] of [['y', ctrl], ['Z', { ...ctrl, shiftKey: true }]]) {
    assert.ok(b.press('z', ctrl).prevented);
    assert.equal(stock(b), 2400);
    assert.ok(!b.press('Y', { ...ctrl, shiftKey: true }).prevented);
    assert.ok(b.press(key, how).prevented);
    assert.equal(stock(b), 2900);
  }
  b.press('z', ctrl);
  const field = cell(b, '15');
  b.document.turns('undo');
  assert.ok(!b.press('y', ctrl).prevented);
  assert.equal(stock(b), 2400);
  b.document.turns('redo');
  assert.equal(field.value, '15');
});

test('Ctrl+Y puts back the words taken from the page, and never changes the number', async () => {
  const b = await on('Linux x86_64');
  cell(b, '2900');
  b.press('Enter');
  b.press('z', ctrl);
  b.desk.open('launch');
  const pen = new Pen(b);
  pen.at('Where we stand').type(' here');
  assert.ok(b.press('z', ctrl).prevented);
  assert.equal(pen.where, 'Where we stand|');
  assert.ok(!b.press('y', altGr).prevented);
  assert.ok(b.press('y', ctrl).prevented);
  assert.equal(pen.where, 'Where we stand here|');
  assert.equal(stock(b), 2400);
});

for (const [name, how] of [['AltGr', altGr], ['the Windows key', meta], ['a letter in progress', { ...ctrl, isComposing: true }], ['the last key of a composition', { ...ctrl, keyCode: 229 }]]) {
  test(`${name} neither opens search nor saves, closes or changes a window`, async () => {
    const b = await on('Win32', '#desk', { installed: true });
    const field = cell(b, '65');
    for (const key of ['k', 'o', 's', 'a', 'w', 'y']) assert.ok(!b.press(key, how).prevented, key);
    assert.ok(!b.desk.palette.isOpen && b.document.activeElement === field);
    assert.equal(stock(b), 2400);
  });
}

test('Undo cannot reach the browser or undo a change while a letter is being put together', async () => {
  const b = await on('MacIntel');
  cell(b, '2900');
  b.press('Enter');
  assert.ok(b.press('z', { ...meta, isComposing: true }).prevented);
  assert.equal(stock(b), 2900);
  b.desk.open('launch');
  const pen = new Pen(b);
  pen.at('Where we stand').begins('に');
  assert.ok(b.press('z', { ...meta, isComposing: true }).prevented);
  pen.begins('日本').ends();
  assert.equal(pen.where, 'Where we stand日本|');
});

test('in Files Ctrl+Down opens on a PC and AltGr and composition leave the chosen file alone', async () => {
  const b = await on('Win32');
  b.desk.open('files');
  b.click('.win.files [data-opens="tasks"]');
  for (const how of [altGr, meta, { ...ctrl, isComposing: true }]) {
    assert.ok(!b.press('ArrowDown', how).prevented);
    assert.ok(!b.press('Enter', how).prevented);
  }
  assert.ok(b.has('.win.files .tr.on[data-opens="tasks"]'));
  assert.ok(b.press('ArrowDown', ctrl).prevented);
  assert.equal(b.desk.windows.front().id, 'tasks');
});

test('only the command key with Enter presses the answer, on each computer', async () => {
  for (const [platform, held, other] of [['MacIntel', meta, ctrl], ['Win32', ctrl, meta]]) {
    const b = await on(platform);
    b.desk.palette.open('uk');
    for (const how of [other, altGr, { ...held, isComposing: true }]) {
      assert.ok(!b.press('Enter', how).prevented);
      assert.ok(b.desk.palette.isOpen);
      assert.equal(stock(b, 'GB'), 6200);
    }
    assert.ok(b.press('Enter', held).prevented);
    assert.equal(stock(b, 'GB'), 7900);
  }
});

test('a menu, a note, an answer and a refused paste name the keys of this computer', async () => {
  const desks = await Promise.all(['Win32', 'MacIntel', 'Linux x86_64'].map((name) => on(name, '#desk', { installed: true, size: { w: 360, h: 640 } })));
  for (const [i, b] of desks.entries()) {
    const mac = i === 1;
    const prefix = mac ? '' : 'Ctrl+';
    const keys = (name) => {
      b.desk.menus.show(name);
      const menu = b.desk.menus.element();
      const hints = menu.querySelectorAll('.k');
      assert.equal(menu.querySelectorAll('.k svg').length, mac ? hints.length : 0);
      return hints.map((hint) => hint.textContent);
    };
    assert.deepEqual(keys('File'), [prefix + 'K', prefix + 'W']);
    assert.deepEqual(keys('Edit'), [prefix + 'Z', mac ? '⇧Z' : 'Ctrl+Shift+Z', ...['X', 'C', 'V', 'A'].map((key) => prefix + key)]);
    b.desk.menus.show(null);
    cell(b, '2900');
    b.press('Enter');
    assert.equal(b.text('.note .k'), prefix + 'Z');
    assert.equal(b.has('.note .k svg'), mac);
    b.desk.palette.open('uk');
    for (const query of ['uk', 'tasks']) {
      b.write('.cmd input', query);
      assert.equal(b.text('.go .k'), prefix);
      assert.equal(b.all('.go .k svg').length, mac ? 2 : 1);
    }
    b.document.mayPaste = false;
    await b.desk.editing.paste();
    assert.ok(b.text('.note').endsWith(`${mac ? '⌘' : prefix}V does it`));
  }
});

test('a long answer can wrap beside the keys, and a key combination stays on one line', () => {
  const css = readStyles();
  assert.match(css, /\.ans \.go > :first-child \{[^}]*white-space: normal;[^}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.menu \.k, \.go \.k \{[^}]*flex: none;[^}]*white-space: nowrap;/);
});

test('with Shift, O, S and A are left to the browser', async () => {
  for (const [platform, held] of [['MacIntel', meta], ['Win32', ctrl]]) {
    const b = await on(platform);
    for (const key of ['O', 'S', 'A']) assert.ok(!b.press(key, { ...held, shiftKey: true }).prevented, key);
    assert.ok(!b.desk.palette.isOpen);
  }
});

test('a key without a name, as when the browser fills in a field, stops nothing', async () => {
  const b = await on('MacIntel');
  assert.ok(!b.press(undefined).prevented);
});
