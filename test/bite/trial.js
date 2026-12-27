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
  ...plant('trial', 'styles/desk.css', [
    ['in a narrow window nothing says that sign-in ends', '.lent .dim, .lent ~ .clock .dim { display: none; }', '.lent, .lent ~ .clock .dim { display: none; }'],
    ['on a phone the words about the end stand behind the menus, and are cut off', '  .menubar > .lent { order: -2; margin: 0 4px; }\n', ''],
    ['in a narrow window “Offline” pushes the words about the end off the edge', '  .menubar > .mi { order: -1; }\n', ''],
  ]),
  ...plant('trial', 'desk/menus.js', [['the edge of a narrow window cuts off the time in the menu', 'Math.min(title.offsetLeft, Math.max(8, this.desk.element.offsetWidth - menu.offsetWidth - 8))', 'title.offsetLeft']]),
  ...plant('trial', 'desk/desk.js', [['the time can’t be reached from the keyboard', 'if (menu && !event.detail)', 'if (menu && menu !== \'Trial\' && !event.detail)']]),
  ...plant('trial', 'desk/menubar.js', [['whoever can’t see the bar isn’t told the time', 'aria-label="Sign-in ends ${trial.until}"', 'aria-label="Sign-in ends"']]),
  ...plant('gate', 'gate/gate.js', [
    ['it still asks for a password when the trial is over', 'this.now() < this.trial.ends', 'this.now() <= this.trial.ends'],
    ['somebody is let in though it ended while the password was on its way', '      if (this.ended()) return;\n      this.press.says', '      this.press.says'],
    ['a wrong password that is answered after the end makes the page fail', '      if (this.ended()) return;\n      say(words', '      say(words'],
    ['a sign-in left open goes on asking', 'this.timer = this.window.setTimeout(check,', 'this.timer = this.window.setTimeout(() => {},'],
  ]),
  ...plant('serve', 'tools/serve.js', [
    ['an unreadable end is taken for none', 'barkpark ? env.UNTIL : undefined', 'barkpark ? env.UNTIL || undefined : undefined'],
    ['a link can cancel the end', "replace('</head>', mark)", "replace('</head>', new URL(ask.url, 'http://desk').searchParams.has('until') ? mark.replace(end, '') : mark)"],
  ]),
  ...plant('open', 'main.js', [
    ['a browser too old to open the desk gets an empty wall', 'if (missing.length)', 'if (false)'],
    ['the console never says what is missing', "window.console.error('BarkOS needs', missing.join(', '));", ''],
    ['the local demo asks for the tools of sign-in', "site ? online : ['BroadcastChannel']", "online.concat('BroadcastChannel')"],
    ['sign-in asks for a channel it never uses', 'site ? online :', "site ? online.concat('BroadcastChannel') :"],
    ['the desk hides a different failure', 'throw error;', 'return;'],
    ['the browser refuses a lock and nobody is told', "    warning.hidden = false;\n    throw error;", '    throw error;'],
  ]),
  ...plant('open', 'store/lines.js', [['a refused lock leaves the desk waiting forever', '})?.catch(reject);', '});']]),
  { tests: 'open', file: 'index.html', name: 'without JavaScript the wall is empty', find: 'Turn on JavaScript to open BarkOS.', put: '' },
  { tests: 'open', file: 'index.html', name: 'the warning shows on every desk', find: 'role="alert" hidden', put: 'role="alert"' },
  { tests: 'open', file: 'index.html', name: 'a browser that cannot load the desk has nothing to read', find: '    document.getElementById(\'unsupported\').hidden = false;', put: '' },
];
