/**
 * Barkpark's stream of changes, held open for as long as the page lives.
 *
 * When it breaks it is opened again from a place where nothing was missing, and Barkpark tells what we missed. It is read with
 * `fetch` and not `EventSource`, which can't show who is asking.
 *
 * The changes that come live needn't come in the order of their numbers. If one has come and the line breaks, one with a lower
 * number may still be on its way. So we go on from a number only when it had been here for a while, and the line still spoke.
 * Some of it then comes twice, and what we have already is let go by whoever listens.
 *
 * @typedef {object} Heard
 * @property {() => void} fresh we have no place to go on from: everything must be fetched
 * @property {(event: Record<string, any>) => void} event
 * @property {() => void} caughtUp what we missed has come
 * @property {() => void} broken
 * @property {() => void} shut the sign-in has ended, or the seat is gone. It doesn't try again
 */

/** Barkpark says something at least every 30 s. After this the stream is dead, even if Barkpark answers elsewhere. */
const SILENCE = 45_000;
const LONGEST = 5_000;

export class Stream {
  /** @param {{ doors: import('./doors.js').Doors, types: string[], heard: Heard, pace: { again: number, quiet: number, answer: number, settled: number } }} options see PACE in line.js */
  constructor({ doors, types, heard, pace }) {
    Object.assign(this, { doors, types, heard, pace });
    /** Up to here everything has come. */
    this.after = null;
    /** What has come since, and when. @type {{ id: string, at: number }[]} */
    this.since = [];
    this.isHeld = false;
    this.last = 0;
    this.log = null;
    this.tries = 0;
    this.closed = false;
    this.line = new AbortController();
    this.wake = () => {};
  }

  async run() {
    while (!this.closed) {
      this.line = new AbortController();
      const goOn = await this.once().catch(() => true);
      if (this.closed) return;
      if (!goOn) return this.heard.shut();
      this.heard.broken();
      const wait = Math.min(LONGEST, this.pace.again * 2 ** this.tries++);
      await new Promise((go) => {
        this.wake = go;
        setTimeout(go, wait);
      });
    }
  }

  /** @param {AbortSignal} signal */
  knock(signal) {
    return this.doors.listen(this.types, this.after, signal);
  }

  /** One opening of the stream, until it ends. @returns {Promise<boolean>} whether to open it again */
  async once() {
    const { line } = this;
    const { quiet, answer: patience } = this.pace;
    const late = setTimeout(() => line.abort(), quiet + patience);
    try {
      const answer = await this.knock(line.signal);
      if (answer.status === 401 || answer.status === 403) return false;
      if (!answer.ok) return true;
      clearTimeout(late);
      this.watch(line);
      const reader = answer.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = '';
      for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
        this.last = Date.now();
        const frames = (text + piece.value).split('\n\n');
        text = frames.pop();
        for (const frame of frames) if (this.read(frame) === 'shut') return false;
      }
      return true;
    } finally {
      clearTimeout(late);
      line.abort(); // and with it the watch
      this.settle();
      this.since = [];
    }
  }

  /**
   * A line can die without a word: the machine at the other end is gone, or a tunnel is. So when it has been quiet for
   * a while we ask whether anybody is there. @param {AbortController} line
   */
  async watch(line) {
    this.last = Date.now();
    for (;;) {
      const from = this.last;
      await rest(this.pace.quiet, line.signal);
      if (line.signal.aborted) return;
      if (this.last !== from) continue;
      const there = await this.doors.anybody(this.pace.answer);
      if (this.last !== from) continue;
      if (!there || Date.now() - from > SILENCE) return line.abort();
    }
  }

  /** @param {string} frame */
  read(frame) {
    const { id, event, data } = partsOf(frame);
    if (event === 'welcome') this.welcome(id ?? null, JSON.parse(data).eventLogId);
    if (event === 'mutation') {
      this.since.push({ id, at: this.last });
      this.settle();
      this.heard.event(JSON.parse(data));
    }
    if (event === 'replay-finished') {
      this.since = [{ id: JSON.parse(data).lastEventId ?? this.after, at: 0 }]; // told only when nothing lower can come any more
      this.settle();
      this.heard.caughtUp();
    }
    return event === 'unauthorized' ? 'shut' : event;
  }

  /** While what comes is only held back, there is no new place to go on from: after a break we need all of it again. @param {boolean} isHeld */
  hold(isHeld) {
    this.isHeld = isHeld;
    this.settle();
  }

  /** What came long enough before the last we heard is a place to go on from. */
  settle() {
    while (!this.isHeld && this.since.length && this.last - this.since[0].at >= this.pace.settled) {
      const { id } = this.since.shift();
      if (this.after !== null && Number(id) > Number(this.after)) this.after = id;
    }
  }

  /**
   * The welcome carries the number of the newest change there is, not of the last one we got. So it is a place to begin
   * from only when we have none, or when this is another log than before: a database made anew counts from the start.
   */
  welcome(newest, log) {
    const begin = this.after === null || log !== this.log;
    this.log = log;
    if (!begin) return;
    this.after = newest;
    this.heard.fresh();
  }

  /** All is well: the next break is tried again at once. Only now, or a Barkpark in trouble would be asked four times a second. */
  settled() {
    this.tries = 0;
  }

  /** Something else has noticed that the net is gone. */
  drop() {
    this.line.abort();
  }

  close() {
    this.closed = true;
    this.line.abort();
    this.wake();
  }
}

/** @param {string} frame @returns {Record<string, string>} */
export const partsOf = (frame) => Object.fromEntries(frame.split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]));

/** Waits, and not a moment longer than somebody needs it. @param {number} ms @param {AbortSignal} signal */
const rest = (ms, signal) => new Promise((go) => {
  const done = () => {
    clearTimeout(timer);
    signal.removeEventListener('abort', done);
    go();
  };
  const timer = setTimeout(done, signal.aborted ? 0 : ms);
  signal.addEventListener('abort', done);
});
