// What seed.sh puts into Barkpark is what the desk knows.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { docHere, typeHere } from '../../src/store/barkpark/shape.js';
import { kelvin } from '../../src/store/kelvin.js';
import { FILES } from '../../tools/barkpark/make-content.js';

const TOOLS = new URL('../../tools/barkpark/', import.meta.url);
const read = (name) => readFileSync(new URL(name, TOOLS), 'utf8');
const docs = JSON.parse(read('content.json'));
const types = JSON.parse(read('types.json'));

for (const [name, make] of Object.entries(FILES))
  test(`${name} is made from src/store/kelvin.js as it is now`, () => {
    assert.ok(read(name) === make(), `${name} is old. Run: node tools/barkpark/make-content.js`);
  });

test('the desk gets back exactly what it knows', () => {
  assert.deepEqual(docs.map(docHere).map(({ rev, ...doc }) => doc), kelvin().map(({ rev, ...doc }) => doc));
});

test('every document has a type with a place for each of its fields', () => {
  const fields = new Map(types.map((type) => [type.name, type.fields.map((field) => field.name)]));
  for (const { _type, _id, ...doc } of docs) {
    assert.ok(typeHere(_type), `${_type} is not one of our names`);
    assert.deepEqual(Object.keys(doc).filter((field) => !fields.get(_type)?.includes(field)), [], `${_type} ${_id}`);
  }
});

test('no field has a name that means something else to Barkpark', () => {
  const theirs = ['status', 'type', 'doc_id', 'dataset', 'content', 'id', 'owner_id'];
  for (const { name, fields } of types) assert.deepEqual(fields.filter((field) => theirs.includes(field.name) || field.name.startsWith('_')), [], name);
});

test('stock and units can not go below zero', () => {
  const floors = types.flatMap(({ name, fields }) => fields.filter((field) => field.validation?.min === 0).map((field) => `${name}.${field.name} ${field.type}`));
  assert.deepEqual(floors, ['osMarket.stock number', 'osDecision.units number']);
});

test('the types that begin empty have the fields the desk was promised', () => {
  const shape = (wanted) => Object.fromEntries(types.find(({ name }) => name === wanted).fields.map(({ name, type }) => [name, type]));
  assert.deepEqual(shape('osPassage'), { page: 'string', place: 'number', kind: 'string', from: 'string', text: 'text', gone: 'boolean' });
  assert.deepEqual(shape('osDrawing'), { order: 'number', title: 'string' });
  assert.deepEqual(shape('osStroke'), { drawing: 'string', place: 'number', by: 'string', ink: 'string', width: 'number', points: 'text', gone: 'boolean' });
  assert.equal(new Set(types.map(({ name }) => name)).size, types.length, 'no type is there twice');
});
