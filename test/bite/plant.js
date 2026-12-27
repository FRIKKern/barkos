/**
 * Puts one fault into the desk as it is read, and nowhere on disk. Loaded before the tests by run.js, which says in PLANT
 * where the fault belongs.
 */
import fs from 'node:fs';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { file, find, put } = JSON.parse(process.env.PLANT);
const path = join(import.meta.dirname, '../..', file);
const address = pathToFileURL(path).href;
const spoil = (text) => text.replace(find, () => put);

registerHooks({
  load(url, context, next) {
    const read = next(url, context);
    return url === address ? { ...read, source: spoil(String(read.source)) } : read;
  },
});

// style sheets are read by the stand-in, not loaded as modules
const { readFileSync } = fs;
fs.readFileSync = (name, ...how) => {
  const text = readFileSync(name, ...how);
  return name === path && typeof text === 'string' ? spoil(text) : text;
};
syncBuiltinESMExports();
