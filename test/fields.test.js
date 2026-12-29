import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { comeIn, lend, signIn, until, visit } from './help/lent.js';
import { page, sit } from './help/pages.js';
import { Pen } from './stand-in/pen.js';

/** What is taken back in a field is only what was written there. The browser has one list for the whole page, and would go on. */

const lines = (b, name) => {
  b.desk.menus.show(null);
  b.desk.menus.show(name);
  return b.all('.menu:not(.leaving) button');
};
const lineOf = (b, text, isAgain = false) => lines(b, 'Edit').find((one) => one.textContent.startsWith(text) && one.textContent.includes('⇧') === isAgain);
const isGrey = (b, text) => {
  const { disabled } = lineOf(b, text, text === 'Redo');
  b.desk.menus.show(null);
  return disabled;
};

/** @param {any} b @param {any} line a grey one can't be pressed, and the menu goes */
const chooses = (b, line) => (line.disabled ? b.desk.menus.show(null) : b.fire(line, 'click', { detail: 0 }));

/** All ways ask the same of the browser, and each must stop by itself. */
const ways = {
  menu: {
    undo: (b) => chooses(b, lineOf(b, 'Undo')),
    redo: (b) => chooses(b, lineOf(b, 'Redo', true)),
  },
  keys: {
    undo: (b) => b.press('z', { metaKey: true }),
    redo: (b) => b.press('Z', { metaKey: true, shiftKey: true }),
  },
  'the browser’s own menu': {
    undo: (b) => b.document.turns('undo'),
    redo: (b) => b.document.turns('redo'),
  },
};
const fields = {
  'a cell': (b) => {
    b.desk.open('markets', { edit: 'GB' });
    return b.one('.cell input');
  },
  '⌘K': (b) => {
    b.command('k');
    return b.one('.cmd input');
  },
  'the names in Share': (b) => {
    b.desk.palette.share('launch');
    return b.one('.cmd input');
  },
};

/** Nora has written on the page, and goes from there to a field. */
async function onThePage() {
  const b = await sit(new Place({ docs: kelvin() }), 'nora', 'Nora Lind');
  b.pen.at('Nora recommends').type(' Page.');
  const told = () => page(b).some((text) => / Page\./.test(text));
  assert.ok(told());
  return { b, told };
}

for (const [where, go] of Object.entries(fields))
  for (const [how, { undo, redo }] of Object.entries(ways))
    test(`${where}, by ${how}: undo stops where the field was, and the words on the page stand`, async () => {
      const { b, told } = await onThePage();
      const field = go(b);
      const was = field.value;
      const stands = (value) => {
        assert.equal(field.value, value);
        assert.ok(b.document.activeElement === field, 'the caret stays in the field');
        assert.ok(told(), 'the page is as it was');
      };
      assert.ok(isGrey(b, 'Undo') && isGrey(b, 'Redo'), 'nothing is written here yet');
      undo(b);
      stands(was);

      b.document.writes('12');
      const is = field.value;
      assert.notEqual(is, was);
      assert.ok(!isGrey(b, 'Undo') && isGrey(b, 'Redo'));
      for (let i = 0; i < 2; i++) {
        undo(b);
        stands(was);
        assert.ok(isGrey(b, 'Undo'), 'back to what it was');
        undo(b);
        stands(was);
        redo(b);
        stands(is);
        assert.ok(isGrey(b, 'Redo'));
        redo(b);
        stands(is);
      }
      undo(b);
      b.document.writes('3');
      assert.ok(isGrey(b, 'Redo'), 'something new is written');
    });

/** She takes away what stands there and writes what it held at first, or nothing if that was nothing. */
function writesBack(b, field, was) {
  field.select();
  if (was) b.document.writes(was);
  else b.document.execCommand('cut');
  assert.equal(field.value, was);
}

for (const [where, go] of Object.entries(fields))
  for (const [how, { undo, redo }] of Object.entries(ways))
    test(`${where}, by ${how}: what she wrote and took away herself comes back, and then it stops all the same`, async () => {
      const { b, told } = await onThePage();
      const field = go(b);
      const was = field.value;
      const turns = (turn, value) => {
        turn(b);
        assert.equal(field.value, value);
        assert.ok(b.document.activeElement === field && told(), 'the caret and the page are where they were');
      };
      field.select();
      b.document.writes('7450');
      writesBack(b, field, was);
      assert.ok(!isGrey(b, 'Undo'), 'there is something to have back');
      turns(undo, '7450');
      turns(redo, was);
      assert.ok(!isGrey(b, 'Undo'), 'also when it is taken away once more');
      turns(undo, '7450');
      turns(undo, was);
      assert.ok(isGrey(b, 'Undo'));
      for (let i = 0; i < 3; i++) turns(undo, was);
      turns(redo, '7450');
    });

for (const [how, { undo }] of Object.entries(ways))
  test(`by ${how}: the same number written once more over itself is one thing to take back, and not two`, async () => {
    const { b, told } = await onThePage();
    const field = fields['a cell'](b);
    const was = field.value;
    writesBack(b, field, was);
    for (let i = 0; i < 3; i++) undo(b);
    assert.ok(field.value === was && told());
  });

for (const [how, { undo }] of Object.entries(ways)) {
  test(`by ${how}: what a helper in the browser writes for her begins where she came in`, async () => {
    const { b, told } = await onThePage();
    const field = fields['⌘K'](b);
    b.document.execCommand('insertText', false, 'uk'); // it doesn’t ask first
    for (let i = 0; i < 3; i++) undo(b);
    assert.ok(told(), 'the page is as it was');
    assert.equal(field.value, '');
  });

  test(`by ${how}: back in a field after writing on the page, undo doesn’t take that`, async () => {
    const { b } = await onThePage();
    const field = fields['⌘K'](b);
    b.document.writes('uk');
    b.pen.at(' Page.').type(' More.');
    field.focus();
    for (let i = 0; i < 3; i++) undo(b);
    assert.ok(page(b).some((text) => text.includes(' Page. More.')));
    assert.ok(field.value === 'uk' && b.document.activeElement === field);
  });
}

test('from the email to the password and back, ⌘Z in the email takes no letters from the password', async () => {
  const b = visit(await lend());
  const [email, password] = [b.field('email'), b.field('password')];
  b.document.writes('nora@kelvin.example');
  password.focus();
  b.document.writes('half of it');
  email.focus();
  for (let i = 0; i < 3; i++) b.press('z', { metaKey: true });
  assert.deepEqual([email.value, password.value], ['nora@kelvin.example', 'half of it']);
  assert.ok(b.document.activeElement === email);
});

test('several things written in a field are taken back one by one, and ⌘K finds what stands there', async () => {
  const { b, told } = await onThePage();
  b.command('k');
  const field = b.one('.cmd input');
  b.document.writes('u');
  b.document.writes('k');
  const found = b.text('.lst');
  b.command('z');
  assert.equal(field.value, 'u');
  b.press('Z', { metaKey: true, shiftKey: true });
  assert.equal(field.value, 'uk');
  assert.equal(b.text('.lst'), found);
  for (let i = 0; i < 4; i++) b.command('z');
  assert.equal(field.value, '');
  assert.ok(told());
});

test('what the browser has undone on the page is not done again from a field', async () => {
  const { b, told } = await onThePage();
  b.document.activeElement.blur();
  b.document.turns('undo'); // from the browser’s own menu, when nobody is writing
  assert.ok(!told());
  assert.ok(b.document.activeElement === b.pen.box, 'the browser goes to where the words were; so if the caret stays in a field, nothing was taken elsewhere');
  const field = fields['⌘K'](b);
  assert.ok(b.document.queryCommandEnabled('redo') && isGrey(b, 'Redo'));
  for (const { redo } of Object.values(ways)) redo(b);
  assert.ok(!told() && field.value === '');
});

test('a number that is half written when the table is drawn anew begins there, and the page still stands', async () => {
  const barkpark = await lend();
  const b = await comeIn(barkpark, 'nora', { address: '#write' });
  b.pen = new Pen(b);
  b.pen.at('Nora recommends').type(' Page.');
  const old = fields['a cell'](b);
  b.document.writes('12');
  await barkpark.announce(barkpark.store.apply([{ delete: { type: 'osMarket', id: 'DE' } }]).events);
  await until(b, () => !b.has('.tr[data-market="DE"]'), 'another market is gone');
  b.settle();
  const field = b.one('.cell input');
  assert.ok(field !== old && field.value === '12');
  assert.ok(isGrey(b, 'Undo'));
  for (const { undo } of [...Object.values(ways), ...Object.values(ways)]) undo(b);
  assert.ok(page(b).some((text) => / Page\./.test(text)));
  assert.ok(b.document.activeElement === field);
});

test('what is put into a field by the browser or by us can’t be taken back into the page', async () => {
  const { b, told } = await onThePage();
  const field = fields['⌘K'](b);
  b.document.writes('u');
  field.value = 'filled in';
  b.fire(field, 'input'); // no word of how, as when a browser fills in
  assert.ok(isGrey(b, 'Undo'));
  for (const { undo } of Object.values(ways)) undo(b);
  assert.equal(field.value, 'filled in');
  assert.ok(told());
});

test('with nobody in a field, no key for undo changes what is in one', async () => {
  const b = visit(await lend());
  const [email, password] = [b.field('email'), b.field('password')];
  const places = { 'beside the fields': () => b.document.activeElement.blur(), 'on a button': () => b.gate().querySelector('.pair button').focus() };
  const stands = (when) => {
    for (const [where, go] of Object.entries(places)) {
      for (const again of [false, false, true]) {
        go();
        b.press(again ? 'Z' : 'z', { metaKey: true, shiftKey: again });
        assert.deepEqual([email.value, password.value, b.field('password').value], ['nora@kelvin.example', '', ''], `${where}, ${when}`);
      }
    }
  };
  b.document.writes('nora@kelvin.example');
  password.focus();
  for (const words of ['not ', 'the one']) b.document.writes(words);
  b.press('Enter');
  stands('before the answer');
  await until(b, () => /do not go together/.test(b.gate().querySelector('.why').textContent), 'the answer');
  stands('after the answer');
});

test('nor do the keys of Windows', async () => {
  const b = visit(await lend());
  b.window.navigator.platform = 'Win32';
  signIn(b, 'nora@kelvin.example', 'not the one');
  b.document.activeElement.blur();
  for (const [key, shiftKey] of [['z', false], ['Z', true], ['y', false]]) assert.ok(b.press(key, { ctrlKey: true, shiftKey }).prevented, key);
});

/** Somebody on Windows who has written in both fields and is in neither. */
async function besideTheFields() {
  const b = visit(await lend());
  b.window.navigator.platform = 'Win32';
  signIn(b, 'nora@kelvin.example', 'not the one');
  b.document.activeElement.blur();
  return b;
}

test('nor does the key for undo where the letters are Russian', async () => {
  const b = await besideTheFields();
  for (const [key, shiftKey] of [['я', false], ['Я', true]]) assert.ok(b.press(key, { ctrlKey: true, shiftKey, keyCode: 90 }).prevented, key);
  assert.ok(!b.press('q', { ctrlKey: true, keyCode: 90 }).prevented, 'a Latin letter is the one it says');
  b.window.navigator.platform = 'MacIntel';
  assert.ok(b.press('я', { metaKey: true, keyCode: 90 }).prevented);
});

test('nor does the key for redo there', async () => {
  const b = await besideTheFields();
  assert.ok(b.press('н', { ctrlKey: true, keyCode: 89 }).prevented);
  assert.ok(!b.press('к', { ctrlKey: true, keyCode: 82 }).prevented, 'any other key is the browser’s');
});

test('nor does Alt+Backspace on Windows, and in a field and on a Mac it is left alone', async () => {
  const b = await besideTheFields();
  const old = (shiftKey = false) => b.press('Backspace', { altKey: true, shiftKey }).prevented;
  assert.ok(old() && old(true));
  assert.ok(!b.press('Backspace').prevented);
  b.field('email').focus();
  assert.ok(!old());
  b.document.activeElement.blur();
  b.window.navigator.platform = 'MacIntel';
  assert.ok(!old());
});

test('while a letter is put together, ⌘Z is not for the page', async () => {
  const { b, told } = await onThePage();
  fields['⌘K'](b);
  b.document.writes('´');
  assert.ok(b.press('z', { metaKey: true, isComposing: true }).prevented);
  assert.ok(told());
});

test('when the password is sent a new and empty field takes its place, and stays empty', async () => {
  const b = visit(await lend());
  const leaves = () => b.document.activeElement.blur();
  b.document.writes('nora@kelvin.example');
  const written = b.field('password');
  written.focus();
  for (const words of ['not ', 'the one']) b.document.writes(words);
  b.press('Enter');
  leaves();
  b.document.turns('undo');
  assert.equal(b.field('password').value, '', 'while the answer is on its way');
  await until(b, () => /do not go together/.test(b.gate().querySelector('.why').textContent), 'it says what is wrong');
  assert.equal(b.document.activeElement, b.field('password'), 'and it can be written again at once');
  leaves();
  b.document.turns('redo');
  assert.equal(b.field('password').value, '', 'after a refusal');
  signIn(b, 'nora@kelvin.example', 'nora-in-the-test');
  await until(b, () => b.desk, 'the field that came instead lets her in');
});

test('nobody is in a field once the password is sent, and the new one is empty then too', async () => {
  const b = visit(await lend());
  b.document.writes('nora@kelvin.example');
  b.field('password').focus();
  for (const words of ['not ', 'the one']) b.document.writes(words);
  b.press('Enter');
  assert.equal(b.document.activeElement, b.document.body, 'the gate lets go of the fields by itself');
  b.document.turns('undo');
  assert.equal(b.field('password').value, '', 'while the answer is on its way');
  await until(b, () => /do not go together/.test(b.gate().querySelector('.why').textContent), 'it says what is wrong');
  assert.equal(b.field('password').value, '', 'and when it has come');
});
