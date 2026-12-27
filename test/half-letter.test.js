import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Refusal } from '../src/store/contract.js';
import { page, passage, two } from './help/pages.js';

/** A browser that joins two lines by itself, in the middle of a letter of several keys: it is one stroke, though the letter ends later. */

test('the browser joins two lines while she has an unfinished ´, and the first saves are refused: his words are always saved somewhere', async () => {
  const { place, nora, mateo, run } = await two([passage('a', 8001000, 'Note a is first.'), passage('b', 8002000, 'Note b is second.')]);
  const save = place.save.bind(place);
  let [refused, nowhere] = [0, 0];
  place.save = (sent) => {
    if (refused < 2 && JSON.stringify(sent.edits).includes('first.Note b')) {
      refused += 1;
      throw new Refusal('invalid', 'Not now.');
    }
    save(sent);
    nowhere += Number(![...place.docs.values()].some(({ type, text, gone }) => type === 'passage' && !gone && text.includes('Note b')));
  };
  const { pen } = nora;
  const [first, second] = [pen.para('Note a'), pen.para('Note b')];
  pen.at('Note a', 4).begins('´');
  const words = first.firstChild;
  words.replaceData(words.data.length, 0, second.firstChild.data); // at the end, so the caret stays under the ´
  second.remove();
  pen.told('deleteContentForward', null, true);
  pen.begins('é').ends();
  await run(17_000);
  assert.equal(refused, 2);
  assert.equal(nowhere, 0);
  for (const b of [nora, mateo]) assert.equal(page(b).at(-1), 'Noteé a is first.Note b is second.');
});
