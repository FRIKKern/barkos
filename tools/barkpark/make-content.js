/**
 * Makes content.json and types.json, what seed.sh puts into Barkpark, from the desk's own content in src/store/kelvin.js.
 * One source, so the desk finds the same things whichever store it stands in front of. After a change there:
 *   node tools/barkpark/make-content.js
 * test/store/content.test.js fails until that is done. A Barkpark that runs already gets new types with types.sh.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fieldsThere, typeThere } from '../../src/store/barkpark/shape.js';
import { kelvin } from '../../src/store/kelvin.js';

/** Barkpark refuses a save that takes these below zero, also when two people take at the same time. */
const NEVER_BELOW_ZERO = ['stock', 'units'];

/** What was done is a document too. See changeThere in src/store/barkpark/shape.js. */
const CHANGE = {
  name: typeThere('change'),
  title: 'Change',
  fields: ['title', 'by', 'undoes', 'edits'].map((name) => ({ name, title: name, type: name === 'edits' ? 'text' : 'string' })),
};

/** Types that begin empty, so there is nothing in kelvin.js to see their fields from. */
const EMPTY = {
  passage: { page: 'string', place: 'number', kind: 'string', from: 'string', text: 'text', gone: 'boolean' },
  drawing: { order: 'number', title: 'string' },
  stroke: { drawing: 'string', place: 'number', by: 'string', ink: 'string', width: 'number', points: 'text', gone: 'boolean' },
};

const heading = (type) => type[0].toUpperCase() + type.slice(1);

const lines = (all) => `[\n${all.map((one) => `  ${JSON.stringify(one)}`).join(',\n')}\n]\n`;

export const content = () => lines(kelvin().map(({ type, id, ...fields }) => ({ _type: typeThere(type), _id: id, ...fieldsThere(fields) })));

/** A field holds what all its values are. Lists, things, and what is empty so far may hold anything. */
function kind(values) {
  const kinds = new Set(values.map((value) => (value === null || typeof value === 'object' ? 'json' : typeof value)));
  return kinds.size === 1 ? [...kinds][0] : 'json';
}

export function types() {
  const all = Map.groupBy(kelvin(), ({ type }) => type);
  const ours = [...all].filter(([type]) => !EMPTY[type]).map(([type, docs]) => {
    const there = docs.map(({ type: _, id, ...fields }) => fieldsThere(fields));
    const names = [...new Set(there.flatMap(Object.keys))];
    const fields = names.map((name) => ({
      name,
      title: name,
      type: kind(there.filter((doc) => name in doc).map((doc) => doc[name])),
      ...(NEVER_BELOW_ZERO.includes(name) && { validation: { min: 0 } }),
    }));
    if (type === 'person') fields.push({ name: 'user', title: 'user', type: 'string' }); // seed.sh says which account is which person
    return { name: typeThere(type), title: heading(type), fields };
  });
  const empty = Object.entries(EMPTY).map(([type, fields]) => ({
    name: typeThere(type),
    title: heading(type),
    fields: Object.entries(fields).map(([name, kind]) => ({ name, title: name, type: kind })),
  }));
  return lines([...ours, CHANGE, ...empty]);
}

export const FILES = { 'content.json': content, 'types.json': types };

if (process.argv[1] === import.meta.filename) for (const [name, make] of Object.entries(FILES)) writeFileSync(join(import.meta.dirname, name), make());
