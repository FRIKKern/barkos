/**
 * Lets the tests read some files as they were last committed. The check uses it for files another lane is in the middle of,
 * named in AS_COMMITTED: what they are about to become is not ours to judge, and must not stop us.
 */
import { spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const open = new Map(JSON.parse(process.env.AS_COMMITTED ?? '[]').map((file) => [pathToFileURL(join(root, file)).href, file]));

registerHooks({
  load(url, context, next) {
    const file = open.get(url);
    if (!file) return next(url, context);
    const { stdout } = spawnSync('git', ['-C', root, 'show', `HEAD:${file}`], { encoding: 'utf8' });
    return { format: 'module', source: stdout, shortCircuit: true };
  },
});
