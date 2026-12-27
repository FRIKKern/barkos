import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRIAL } from '../src/desk/menubar.js';
import { draw, html } from '../src/html.js';
import { kelvin } from '../src/store/kelvin.js';
import { Place } from '../src/store/place.js';
import { open } from './stand-in/browser.js';

/**
 * Whatever somebody writes, in any field of anything, stays the letters it is. Every text is filled with markup, every
 * window, menu and answer is opened, and nothing on the screen may have come from it: no element, no attribute, no style.
 */

/** It closes a quote, a style and a tag, and opens each of them again. */
const EVIL = `"' data-evil="1" x='">;--evil:1;<b data-evil="2">&lt;b data-evil&gt;</b><img src="x" onerror="evil()">`;
/** As an id it may stand in a selector, a style and an attribute. */
const EVIL_ID = `"]);--evil:1;<b data-evil="3">`;

/** The program looks for these by name, so they are left as they are. */
const KNOWN = new Set(['kelvin', 'GB', 'markets', 'launch', 'still', 'tasks', 'february', 'you', 'scout', 'decide']);
/** What isn't a sentence, but one of a few words the program knows. */
const CHOSEN = new Set(['type', 'state', 'kind', 'rev', 'photo']);

function filled() {
  const passage = (id, place, from) => ({ type: 'passage', id, page: 'launch', place, kind: 'p', from, text: 'A note', gone: false });
  const docs = [...kelvin(), passage('note', 8001000, ''), passage('launch-what', 7000000, 'what'), passage('stranger', 8002000, 'from')];
  const ids = new Set(docs.map((doc) => doc.id).filter((id) => !KNOWN.has(id)));
  const spoil = (value, field) => {
    if (Array.isArray(value)) return value.map((one) => spoil(one, field));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, one]) => [name, spoil(one, name)]));
    if (typeof value !== 'string' || CHOSEN.has(field) || KNOWN.has(value)) return value;
    if (ids.has(value)) return value + EVIL_ID;
    return value + EVIL;
  };
  return docs.map((doc) => spoil(doc));
}

/** Everything on the screen that came from the content and should have been words. */
function escaped(b) {
  const found = [];
  const walk = (element) => {
    const names = [...element.attributes.keys()];
    const css = element.getAttribute('style') ?? '';
    if (names.some((name) => /evil|onerror|^x$/.test(name)) || /--evil/.test(css) || element.style['--evil']) found.push(element.html.slice(0, 120));
    element.children.forEach(walk);
  };
  walk(b.document.body);
  return found;
}

test('it would be seen if some of it came alive', async () => {
  const b = await open();
  for (const bad of ['<b data-evil="2"></b>', '<i style="color:red;--evil:1"></i>', '<img onerror="evil()">']) {
    const box = b.document.createElement('div');
    box.innerHTML = bad;
    b.element.append(box);
    assert.equal(escaped(b).length, 1, bad);
    box.remove();
  }
});

const trial = { until: EVIL, says: EVIL, more: EVIL };
for (const scene of ['#desk', '#write'])
  test(`no text in the content becomes markup, wherever it is shown (${scene})`, async () => {
    const place = new Place({ docs: filled() });
    const b = await open(scene, { place, person: { id: 'you', name: EVIL }, trial });
    const clean = (where) => assert.deepEqual(escaped(b), [], where);
    clean('at first');
    assert.ok(b.document.body.textContent.includes(EVIL), 'and the words are there, as they were written');

    for (const file of ['markets', 'launch', 'still', 'tasks']) b.desk.open(file);
    b.settle();
    clean('in the windows');
    for (const name of ['File', 'Edit', 'View', 'Window', TRIAL]) {
      b.desk.menus.show(name);
      b.settle();
      assert.ok(b.has('.menu'));
      clean(`in the menu ${name}`);
    }
    b.desk.menus.show(null);
    b.settle();

    const answers = new Set();
    const markets = b.desk.content.all('market').map((market) => market.title.split(' ')[0].replace(/\W.*/, ''));
    for (const words of ['', 'uk', 'scout', 'kelvin', 'view', 'share', 'theme', 'approve', ...markets, EVIL]) {
      b.ask(words);
      for (const [i] of b.all('.o').entries()) {
        b.desk.palette.choose(i);
        answers.add(b.text('.ans'));
        clean(`in the answer to “${words}”, line ${i}`);
      }
    }
    assert.ok(answers.size > 25, `only ${answers.size} answers were looked at`);
    b.key('Escape');
    b.desk.palette.share('markets');
    for (const [i] of b.all('.o').entries()) (b.desk.palette.choose(i), clean(`sharing, line ${i}`));
    b.key('Escape');
    b.settle();
  });

test('and none of it becomes markup as things are done', async () => {
  const place = new Place({ docs: filled() });
  const b = await open('#write', { place, person: { id: 'you', name: EVIL } });
  const clean = (where) => assert.deepEqual(escaped(b), [], where);
  const act = (where, run) => {
    run();
    for (let i = 0; i < 60; i++) (b.frame(), clean(where));
  };
  act('moving', () => b.tap(b.button(/^Move 1,700/, '.decide button')));
  act('undoing', () => b.command('z'));
  act('telling', () => b.tap(b.button(/^Tell customers/, '.decide button')));
  act('ticking', () => b.tap(b.all('.tk1').at(0)));
  act('reminding', () => b.tap(b.button(/^Remind/)));
  act('looking as somebody else', () => b.desk.viewAs(b.desk.workspace.viewAs[0]));
  act('opening the table', () => b.desk.open('markets'));
  const other = b.all('.tr').find((row) => row.dataset.market !== 'GB').dataset.market;
  act('choosing a row whose name is strange', () => b.desk.open('markets', { row: other }));
  assert.equal(b.one('.tr.on').dataset.market, other);
  act('writing in it', () => b.desk.open('markets', { edit: other }));
  act('changing it', () => (b.write('.rows input', '1'), b.press('Enter')));
  act('asking Scout', () => (b.ask('scout'), b.settle(), b.press('Enter')));
  act('changing the theme', () => b.desk.look.to());
});

test('what isn’t made by html`…` can’t become elements at all, so forgetting is seen', async () => {
  const { document } = await open();
  for (const piece of ['<b>no</b>', { text: '<b>no</b>' }, undefined, [html`<b>yes</b>`]]) assert.throws(() => draw(document, piece), /Only what html/);
  assert.equal(draw(document, html`<p title="${'"<i>'}">${['a', html`<b>${'<i>'}</b>`, false, undefined, 0]}</p>`).html, '<p title="&quot;&lt;i&gt;">a<b>&lt;i&gt;</b>0</p>');
});
