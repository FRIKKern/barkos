/**
 * After this nobody can sign in. That is all BarkOS does then, and all it knows: what happens to what is saved is up to whoever
 * lends the server, so nothing is said about it. @param {string | null} [until] the time and offset they chose
 */
export function trialUntil(until) {
  if (until == null) return null;
  const ends = Date.parse(until);
  const parts = /^(\d{4}-\d\d-\d\d)T([01]\d:\d\d|2[0-3]:\d\d)(:\d\d(?:\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.exec(until);
  // Date.parse takes 30 February for a day in March.
  if (!parts || !Number.isFinite(ends) || new Date(parts[1]).toISOString().slice(0, 10) !== parts[1]) {
    throw new RangeError('Give UNTIL a date and time with a time zone, like 2030-01-01T12:00:00+01:00.');
  }

  // The day and time as given, wherever the browser is, and so it says which zone they are in.
  const [, date, clock, seconds, zone] = parts;
  const year = date.slice(0, 4);
  const day = Number(date.slice(-2));
  const month = new Date(date).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  const time = seconds && Number(seconds.slice(1)) ? clock + seconds : clock;
  const utc = `UTC${zone === 'Z' ? '' : zone}`;
  const when = `${day} ${month} ${year} at ${time} (${utc})`;
  return {
    ends,
    over: `This trial ended on ${when}.`,
    until: `${day} ${month.slice(0, 3)} ${year} ${time} ${utc}`,
    says: `This is a trial. Sign-in ends on ${when}. Don’t put private files here.`,
    more: 'The people and the numbers are invented. Only those who sign in are really here.',
  };
}
