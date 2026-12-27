/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const trial = (plant) => [
  ...plant('gate', 'gate/trial.js', [
    ['your own Barkpark closes too', 'if (until == null) return null;', "until ??= '2000-01-01T00:00:00Z';"],
    ['nobody is told when sign-in ends', 'on ${when}. Don’t', 'soon. Don’t'],
    ['the way in stands open after the end', 'const ends = Date.parse(until);', 'const ends = Date.parse(until) + 60000;'],
    ['nobody is told to keep private files away', ' Don’t put private files here.', ''],
    ['the menu bar tells the time in another place', 'until: `${day} ${month.slice(0, 3)} ${year} ${time} ${utc}`', 'until: new Date(ends).toUTCString()'],
    ['it promises that what is there will be deleted', 'Sign-in ends on', 'Everything in it disappears on'],
    ['it says that everything has been deleted', 'ended on ${when}.', 'ended on ${when}, and everything in it is gone.'],
  ]),
  ...plant('trial', 'gate/trial.js', [['the menu bar doesn’t say which zone its time is in', '${year} ${time} ${utc}`', '${year} ${time}`']]),
  ...plant('gate', 'gate/gate.js', [
    ['it still asks for a password when the trial is over', 'this.now() < this.trial.ends', 'this.now() <= this.trial.ends'],
    ['somebody is let in though it ended while the password was on its way', '      if (this.ended()) return;\n      this.press.says', '      this.press.says'],
    ['it asks again though it ended while a wrong password was on its way', '      if (this.ended()) return;\n      say(words', '      say(words'],
    ['a sign-in left open goes on asking', 'this.timer = this.window.setTimeout(check,', 'this.timer = this.window.setTimeout(() => {},'],
  ]),
  ...plant('serve', 'tools/serve.js', [
    ['an unreadable end is taken for none', 'barkpark ? env.UNTIL : undefined', 'barkpark ? env.UNTIL || undefined : undefined'],
    ['a link can cancel the end', "replace('</head>', mark)", "replace('</head>', new URL(ask.url, 'http://desk').searchParams.has('until') ? mark.replace(end, '') : mark)"],
  ]),
];
