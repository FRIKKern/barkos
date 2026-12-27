// One browser's way to the net, as strict as a browser is with a page from another address. It can be cut.

import { ORIGIN } from './fake-barkpark.js';

/** What a page may send without asking first. */
const SIMPLE = ['accept', 'content-type'];
/** A call the page was never meant to make. */
class Stopped extends TypeError {}
/** Browsers don't tell the page why. */
const failed = () => new TypeError('Failed to fetch');
/** Bytes that may be on their way together and outlive the page. What goes beyond is refused at once. */
const MAY_OUTLIVE = 64 * 1024;

export function browserNet() {
  const asked = new Map();
  const net = {
    cut: false,
    lose: false,
    /** Nothing gets through, and nothing says so: what is open stays open, and a question is never answered. */
    dead: false,
    /** Changes the next save on its way out: the body, before and after. @type {((body: any) => any) | null} */
    bend: null,
    /** What is on its way, and whether it was asked to outlive the page. @type {Map<AbortController, boolean>} */
    running: new Map(),
    outliving: 0,

    async fetch(address, options = {}) {
      const { signal, headers = {}, method = 'GET', keepalive = false } = options;
      if (net.cut) throw failed();
      if (net.dead) return new Promise((_, no) => signal.addEventListener('abort', () => no(failed())));
      const bytes = keepalive ? new TextEncoder().encode(options.body ?? '').length : 0;
      if (net.outliving + bytes > MAY_OUTLIVE) throw failed();
      net.outliving += bytes;
      const line = new AbortController();
      net.running.set(line, keepalive);
      return through(address, options, line, { signal, headers, method }).finally(() => (net.outliving -= bytes));
    },

    pull() {
      net.cut = true;
      for (const line of net.running.keys()) line.abort();
      net.running.clear();
    },

    /** The page is gone, and with it whatever wasn't asked to outlive it. */
    goes() {
      net.cut = true;
      for (const [line, outlives] of net.running) if (!outlives) line.abort();
      net.running.clear();
    },
  };

  /** One call, there and back. */
  async function through(address, options, line, { signal, headers, method }) {
    signal?.addEventListener('abort', () => line.abort(signal.reason));
    if (signal?.aborted) line.abort(signal.reason);
    const rest = { headers: { ...headers, origin: ORIGIN }, signal: line.signal };
    await mayI(address, method, headers, rest.signal);
    const save = method === 'POST' && address.includes('/data/mutate/');
    const body = save && net.bend ? JSON.stringify(net.bend(JSON.parse(options.body))) : options.body;
    if (save) net.bend = null;
    const answer = await fetch(address, { ...options, ...rest, body });
    if (answer.headers.get('access-control-allow-origin') !== ORIGIN) throw failed();
    if (net.lose && save) {
      net.lose = false;
      await answer.text();
      throw failed();
    }
    return answer;
  }

  /** The question a browser asks first, once for each kind of call. */
  function mayI(address, method, headers, signal) {
    const names = Object.keys(headers).map((name) => name.toLowerCase()).filter((name) => !SIMPLE.includes(name) || headers[name] === 'application/json');
    if (!names.length && method === 'GET') return;
    const kind = `${method} ${new URL(address).pathname.split('/').slice(0, 8).join('/')} ${names}`;
    if (!asked.has(kind)) {
      const question = preflight(address, method, names, signal);
      asked.set(kind, question);
      // a no stands, but a question nobody answered is asked again
      question.catch((no) => !(no instanceof Stopped) && asked.get(kind) === question && asked.delete(kind));
    }
    return asked.get(kind);
  }

  async function preflight(address, method, names, signal) {
    const question = { origin: ORIGIN, 'access-control-request-method': method, 'access-control-request-headers': names.join(',') };
    const { headers } = await fetch(address, { method: 'OPTIONS', headers: question, signal });
    const allowed = (name) => (headers.get(name) ?? '').toLowerCase().split(',').map((word) => word.trim());
    const yes = headers.get('access-control-allow-origin') === ORIGIN && allowed('access-control-allow-methods').includes(method.toLowerCase());
    const stopped = names.filter((name) => !allowed('access-control-allow-headers').includes(name));
    if (!yes || stopped.length) throw new Stopped(`A browser would stop this ${method} from ${ORIGIN}: ${stopped.join(', ') || 'not from here'}`);
  }
  return net;
}
