/**
 * Is it whole? `npm run check` before every commit.
 *
 * Several lanes work in this folder at once. A file somebody else is in the middle of must not stop you, so of the other
 * lanes' files only what is committed and untouched since is checked, and the rest is named at the end. Tests that lean on
 * such a file get it as it was last committed (see as-committed.js).
 *
 *   npm run check              for the desk
 *   npm run check -- store     for whoever works there: store, look or lead
 *   npm run check -- all       everything as it lies here, whoever is in the middle of it
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const LINES = 400;
const WEIGHT = 1_000_000;

/** What belongs to whom. Everything else is the desk's. The desk stands on the first files of the store too. See AGENTS.md. */
const LANES = {
  store: /^src\/store\/(barkpark\/|memory\.js|contract\.js|faces\.js)|^test\/store\/|^tools\/barkpark\/|^docs\/BARKPARK/,
  look: /^(src|tools)\/icons\//,
  lead: /^docs\/(?!SHAPE|BARKPARK)|^(AGENTS|README)\.md$/,
};
const laneOf = (file) => Object.keys(LANES).find((lane) => LANES[lane].test(file)) ?? 'desk';
const mine = process.argv[2] ?? 'desk';
if (!['desk', 'all', ...Object.keys(LANES)].includes(mine)) throw new Error(`There is no lane called ${mine}`);

const HOMES = /^(src|styles|media|fonts|test|tools|docs)\/|^\.github\/workflows\/[^/]+\.yml$|^(index\.html|package\.json|README\.md|AGENTS\.md|LICENSE|\.gitignore)$/;
const KINDS = new Set(['.js', '.css', '.html', '.md', '.json', '.jpg', '.png', '.webp', '.svg', '.woff2', '.txt', '']);
const CODE = new Set(['.js', '.css', '.html']);

/** Names as they are: without -z, git writes a name with an å in it in a way of its own. */
const git = (command, ...args) => spawnSync('git', ['-C', root, command, '-z', ...args], { encoding: 'utf8' }).stdout.split('\0').filter(Boolean);
const faults = [];
const fault = (file, what) => faults.push(`${file}: ${what}`);

const strangers = git('ls-files', '--others', '--exclude-standard');
const changed = git('diff', '--name-only', 'HEAD');
const unfinished = new Set([...strangers, ...changed]);
const left = [];
const files = [...new Set([...git('ls-files'), ...unfinished])].filter((file) => {
  if (!existsSync(join(root, file))) return false;
  if (!unfinished.has(file) || mine === 'all' || laneOf(file) === mine) return true;
  left.push(file);
  return false;
});

/** Everything a file asks for must be here, and nothing may come from outside. */
function asksFor(file, text) {
  if (!/^(src|styles|index\.html)/.test(file)) return;
  for (const [, address] of text.matchAll(/\b(https?:\/\/[^\s"'`)]+)/g)) if (!address.startsWith('http://www.w3.org/')) fault(file, `reaches outside: ${address}`);
  const wanted = [...text.matchAll(/(?:from|import)\s*\(?'(\.[^']+)'/g), ...text.matchAll(/url\("?([^")]+)"?\)/g), ...text.matchAll(/<(?:link|script)[^>]+(?:href|src)="([^"]+)"/g)];
  for (const [, path] of wanted) if (!path.startsWith('data:') && !existsSync(join(root, normalize(join(dirname(file), path))))) fault(file, `asks for ${path}, which isn't there`);
  for (const [, name] of text.matchAll(/from '([^.'][^']*)'/g)) if (!name.startsWith('node:')) fault(file, `needs ${name} installed`);
}

/** Text becomes elements in one place, where everything is escaped. A second place would be a door for somebody else's script. */
function makesMarkup(file, text) {
  if (!file.startsWith('src/') || file === 'src/html.js') return;
  const [found] = /\.(inner|outer)HTML\s*=(?!=)|insertAdjacentHTML|createContextualFragment|setHTMLUnsafe|document\.write/.exec(text) ?? [];
  if (found) fault(file, `makes markup by itself (${found}); that is for src/html.js`);
}

for (const file of files) {
  if (!HOMES.test(file)) fault(file, 'has no home');
  if (!/^(tools|\.github)\//.test(file) && !KINDS.has(extname(file))) fault(file, 'is of a kind we do not keep');
  if (statSync(join(root, file)).size > WEIGHT) fault(file, 'weighs more than 1 MB');
  if (!CODE.has(extname(file))) continue;
  const text = readFileSync(join(root, file), 'utf8');
  const lines = text.split('\n').length - 1;
  if (lines > LINES) fault(file, `has ${lines} lines, and ${LINES} is the most`);
  asksFor(file, text);
  makesMarkup(file, text);
}

const tests = files.filter((file) => file.endsWith('.test.js'));
if (!tests.length) fault('test/', 'has nothing to run');
if (tests.length) {
  const how = ['--import', './tools/as-committed.js', '--test', '--test-reporter=tap', '--test-timeout=120000'];
  const env = { ...process.env, AS_COMMITTED: JSON.stringify(left.filter((file) => file.endsWith('.js'))) };
  const { status, stdout, stderr } = spawnSync(process.execPath, [...how, ...tests], { cwd: root, env, encoding: 'utf8', timeout: 600_000, maxBuffer: 1 << 26 });
  if (status !== 0) {
    const failed = [...stdout.matchAll(/^\s*not ok \d+ - (.*)\n[^]*?error: (?:\|-\n\s+)?(.*)/gm)].map(([, name, why]) => `  ${name}\n    ${why}`);
    fault('test/', `failed\n${failed.join('\n') || stderr || 'and did not finish'}`);
  }
}

if (left.length) console.log(`Left out, because another lane is working on them: ${left.join(', ')}`);
// It is this folder that is whole. What is committed can be broken all the same, and the reason is one of these
const isHere = (file) => existsSync(join(root, file));
const says = (what, which) => which.length && console.log(`${what}: ${which.join(', ')}`);
says('Not in git yet, so whoever fetches this goes without', strangers.filter((file) => files.includes(file)));
says('Changed and not committed, so whoever fetches this has it as it was', changed.filter((file) => isHere(file) && files.includes(file)));
says('Deleted here and not in git, so nobody has checked it', changed.filter((file) => !isHere(file)));
if (faults.length) {
  console.error(faults.join('\n'));
  process.exit(1);
}
console.log(`Whole: ${files.length} files, ${tests.length} files of tests.`);
