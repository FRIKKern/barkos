import { Refusal } from './contract.js';
import { Place } from './place.js';

/**
 * The way from a store to its place.
 *
 * @typedef {import('./place.js').Told} Told
 * @typedef {{ everything(told: Told): void, news(told: Told): void, changed(): void }} Ear
 *   `everything` comes first, and again each time the line is back; `changed` when the line opens or breaks
 * @typedef {object} Line
 * @property {boolean} open
 * @property {(ear: Ear) => void} listen
 * @property {(sent: import('./place.js').Sent) => Promise<void>} save rejects with a Refusal, or with anything else when no answer came
 * @property {() => void} close
 */

/** The place is here, in this window. @param {Place} place @returns {Line} */
export function here(place) {
  let stop = () => {};
  return {
    open: true,
    listen(ear) {
      stop = place.listen((told) => ear.news(told));
      ear.everything(place.everything());
    },
    async save(sent) {
      await null; // never in the same breath: a store that answers at once would hide mistakes a real one shows
      place.save(sent);
    },
    close: () => stop(),
  };
}

/** The place is in another window of the same browser. @param {BroadcastChannel} channel @returns {Line} */
function there(channel) {
  const asked = new Map();
  let ear;
  const hear = ({ data }) => {
    if (data.kind === 'everything' && ear) {
      ear.everything(data.told);
      for (const { sent } of asked.values()) channel.postMessage({ kind: 'save', sent }); // perhaps another window keeps the place now, and never heard it
    }
    if (data.kind === 'news') ear?.news(data.told);
    if (data.kind === 'answer' && asked.has(data.id)) {
      const { yes, no } = asked.get(data.id);
      asked.delete(data.id);
      if (data.no) no(new Refusal(data.no.code, data.no.say, data.no.clash));
      else yes();
    }
  };
  channel.addEventListener('message', hear);
  return {
    open: true,
    listen(listener) {
      ear = listener;
      channel.postMessage({ kind: 'hello' });
    },
    save: (sent) =>
      new Promise((yes, no) => {
        asked.set(sent.id, { sent, yes, no });
        channel.postMessage({ kind: 'save', sent });
      }),
    close() {
      channel.removeEventListener('message', hear);
      for (const { no } of asked.values()) no(new Error('The window that kept the place has gone'));
    },
  };
}

/** Lets the other windows reach the place in this one. @param {Place} place @param {BroadcastChannel} channel */
function serve(place, channel) {
  place.listen((told) => channel.postMessage({ kind: 'news', told }));
  channel.addEventListener('message', ({ data }) => {
    if (data.kind === 'hello') channel.postMessage({ kind: 'everything', told: place.everything() });
    if (data.kind !== 'save') return;
    let no = null;
    try {
      place.save(data.sent);
    } catch (refusal) {
      no = { code: refusal.code, say: refusal.say, clash: refusal.clash };
    }
    channel.postMessage({ kind: 'answer', id: data.sent.id, no });
  });
  channel.postMessage({ kind: 'everything', told: place.everything() });
}

/**
 * All the windows of one browser on one place. The first window keeps it; when it closes, the next one takes over with
 * what it knows. A lock, held for as long as the window lives, decides who.
 *
 * @param {object} options
 * @param {LockManager} options.locks
 * @param {BroadcastChannel} options.channel
 * @param {Told} options.start what the place holds if this is the first window
 * @param {(line: Line) => import('./memory.js').MemoryStore} open
 */
export async function shared({ locks, channel, start }, open) {
  const host = (told) => {
    const place = new Place(told);
    serve(place, channel);
    return here(place);
  };
  return new Promise((ready, reject) => {
    const name = `barkos ${channel.name}`;
    const hold = () => new Promise(() => {});
    locks.request(name, { ifAvailable: true }, (lock) => {
      if (lock) {
        ready(open(host(start)));
        return hold();
      }
      const store = open(there(channel));
      ready(store);
      locks.request(name, () => {
        const all = [...(store.said?.values() ?? start.docs)];
        store.line.close();
        store.connect(host({ docs: all.filter((doc) => doc.type !== 'change'), changes: all.filter((doc) => doc.type === 'change') }));
        return hold();
      });
    })?.catch(reject);
  });
}
