/**
 * The time of day, as a Mac writes it. It turns on the minute, and after the lid has been closed it is right again within a
 * few seconds: timers stand still while a machine sleeps, so it never trusts one for longer than that.
 */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MINUTE = 60_000;
const LONGEST = 5_000; // ms between two looks at the time

export class Time {
  /**
   * @param {Window & typeof globalThis} window
   * @param {{ date: string, time: string } | null} [painted] a time that stands still, so two pictures can be compared
   */
  constructor(window, painted = null) {
    this.window = window;
    this.painted = painted;
  }

  now() {
    return new this.window.Date();
  }

  /** As in "Sat 26 Dec". */
  get date() {
    if (this.painted) return this.painted.date;
    const now = this.now();
    return `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  }

  /** As in "12:04". */
  get time() {
    return this.painted?.time ?? this.now().toTimeString().slice(0, 5);
  }

  /** When something is done, to be kept: with its date, and with a number after it, so nobody else has the same one. */
  moment() {
    const number = Math.random().toFixed(6).slice(2);
    return this.painted ? `${this.painted.time}:00.${number}` : `${this.now().toISOString()} ${number}`;
  }

  /** Midnight, where the person is. */
  morning(daysAgo = 0) {
    const now = this.now();
    return new this.window.Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  }

  /**
   * A moment that was kept, as it is said now: "12:04" today, "yesterday 12:04", and before that "24 Dec". What was kept
   * before the date came along is only a time of day, and is said as it is.
   * @param {string} moment
   */
  said(moment) {
    const { Date } = this.window;
    const then = new Date(moment.split(' ')[0]);
    if (/^\d\d:\d\d/.test(moment)) return moment.slice(0, 5);
    if (Number.isNaN(then.getTime())) return moment;
    const time = then.toTimeString().slice(0, 5);
    if (then >= this.morning()) return time;
    return then >= this.morning(1) ? `yesterday ${time}` : `${then.getDate()} ${MONTHS[then.getMonth()]}`;
  }

  /** What was done today was done yesterday from midnight on, also on a desk that stands open. @param {() => void} tell */
  eachDay(tell) {
    let day = this.date;
    this.follow(() => {
      if (this.date === day) return;
      day = this.date;
      tell();
    });
  }

  /** @param {() => void} tell called at each look, and at once when somebody comes back to the page */
  follow(tell) {
    const { window } = this;
    const look = () => {
      tell();
      window.setTimeout(look, Math.min(LONGEST, MINUTE - (this.now().getTime() % MINUTE)));
    };
    look();
    window.document.addEventListener('visibilitychange', tell);
    window.addEventListener('focus', tell);
  }
}

/** Whether the page was asked for with the camera's clock. @param {Window} window */
export const isPainted = (window) => new URL(window.location.href).searchParams.get('camera') === '1';
