/**
 * Serves the desk to a browser on this machine.
 *
 *   npm start          on its own memory. PORT=8971 npm start for another port
 *   npm run trial      on Barkpark, behind its sign-in
 *
 * Which of the two it is comes from here and is written in the page, so nobody has to know an address by heart.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, posix } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { trialUntil } from '../src/gate/trial.js';

const root = join(import.meta.dirname, '..');
const TEXT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
/** The only .json we serve says what BarkOS is as an app of its own, so Chrome can install it. */
const OTHER = { '.json': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const OURS = /^\/(index\.html|(src|styles|media|fonts)\/[^.\\][^\\]*)$/;

/** BarkOS and Barkpark are set up for each other, so neither address can be changed here alone. See docs/BARKPARK.md. */
export const TRIAL = { port: 18960, barkpark: 'http://127.0.0.1:18400' };

/** Words are sent small; pictures and typefaces are small already. Brotli's last two steps save a tenth more and take thirty times as long. */
const SMALLER = {
  br: (body) => promisify(brotliCompress)(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
  gzip: promisify(gzip),
};

/** The smallest way the browser can read, or none. @param {string} [reads] what it says it reads, as in "gzip, br;q=0.5" */
function wayFor(reads = '') {
  const can = reads.toLowerCase().split(',').map((one) => one.trim().split(/\s*;\s*q=/)).filter(([, liking = 1]) => Number(liking) > 0);
  return ['br', 'gzip'].find((way) => can.some(([name]) => name === way));
}

/**
 * Makes each file small once, and again only when it says something else. Two who ask at the same time wait for the same work.
 * It goes by what the file says and not by when it was written, so nothing old is ever sent.
 */
function smallOnce() {
  /** @type {Map<string, { print: string, small: Promise<Buffer> }>} */
  const kept = new Map();
  return (path, print, way, body) => {
    const name = `${way} ${path.toLowerCase()}`; // a disk that doesn't tell A from a has one file for both
    if (kept.get(name)?.print !== print) kept.set(name, { print, small: SMALLER[way](body) });
    return kept.get(name).small;
  };
}

/** The file an address asks for, or null if it isn't an address at all. @param {string} address */
function pathOf(address) {
  try {
    return posix.normalize(decodeURIComponent(new URL(address, 'http://desk').pathname)).replace(/\/$/, '/index.html');
  } catch {
    return null;
  }
}

/**
 * Any web page the person visits can send a question here, so no question may stop the server. A file is read whole before
 * the first word of the answer: if it can't be, for whatever reason, it isn't here.
 * @param {{ port: number, barkpark?: string, read?: (file: string) => Promise<Buffer> }} options
 * @param {{ UNTIL?: string }} [env]
 */
export function serve({ port, barkpark, read = readFile }, env = {}) {
  const until = barkpark ? env.UNTIL : undefined;
  const end = trialUntil(until) ? `<meta name="until" content="${until}">\n` : '';
  const mark = barkpark ? `<meta name="barkpark" content="${barkpark}">\n${end}</head>` : '</head>';
  const smaller = smallOnce();
  return createServer(async (ask, answer) => {
    const say = (status, body, more) => answer.writeHead(status, more).end(body);
    const path = pathOf(ask.url);
    if (path === null) return say(400, 'That is no address');
    // "localhost" is another address than 127.0.0.1 to a browser, and Barkpark is set up for the one
    if (barkpark && ask.headers.host !== `127.0.0.1:${port}`) return say(302, '', { location: `http://127.0.0.1:${port}/${ask.url.replace(/^\/+/, '')}` });
    const ending = extname(path);
    const kind = TEXT[ending] ? `${TEXT[ending]}; charset=utf-8` : OTHER[ending];
    const found = kind && OURS.test(path) ? await read(join(root, path)).catch(() => null) : null;
    if (!found) return say(404, 'Not here');
    const body = path === '/index.html' ? Buffer.from(found.toString().replace('</head>', mark)) : found;
    const way = TEXT[ending] && wayFor(String(ask.headers['accept-encoding'] ?? ''));
    const print = createHash('sha256').update(body).digest('base64url').slice(0, 22);
    const tag = `"${print}${way ? `-${way}` : ''}"`;
    // the browser keeps the file and asks each time whether it is still the same
    const about = { etag: tag, 'cache-control': 'no-cache', vary: 'accept-encoding' };
    if (String(ask.headers['if-none-match'] ?? '').includes(tag)) return say(304, undefined, about);
    const sent = way ? await smaller(path, print, way, body) : body;
    say(200, sent, { ...about, ...(way && { 'content-encoding': way }), 'content-type': kind, 'content-length': sent.length });
  });
}

if (process.argv[1] === import.meta.filename) {
  const trial = process.argv[2] === 'trial';
  const how = trial ? TRIAL : { port: Number(process.env.PORT ?? 8970) };
  let server;
  try {
    server = serve(how, process.env);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
  server.on('error', (/** @type {NodeJS.ErrnoException} */ error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    console.error(`Something else already answers on ${how.port}.${trial ? ' BarkOS on Barkpark can only be opened there, so that has to stop first.' : ` Try PORT=${how.port + 1} npm start`}`);
    process.exitCode = 1;
  });
  server.listen(how.port, '127.0.0.1', () => console.log(`BarkOS is on http://127.0.0.1:${how.port}/${trial ? ', on Barkpark' : ''}`));
}
