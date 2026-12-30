/** Faults in the conversations with BarkBot. */

/** @param {(tests: string, file: string, list: [string, string, string][]) => import('./faults.js').Fault[]} plant */
export const barkbot = (plant) => [
  ...plant('barkbot', 'talk/cite.js', [
    ['what is cited opens the table, and not the market in it', 'at: (id) => ({ row: id })', 'at: () => ({})'],
    ['what is cited opens the list, and not the task in it', 'at: (id) => ({ task: id })', "at: () => ({ task: '' })"],
  ]),
  ...plant('barkbot', 'apps/document/page.js', [
    ['what is cited opens the page wherever it was left', 'this.face.hand.caret.inSight({ para, offset: 0 });', ''],
    ['nothing says which paragraph it was', 'this.face.cite(para.id);', ''],
    ['the paragraph stays marked when you have pressed somewhere else', 'click(event) {\n    this.face.cite(null);', 'click(event) {'],
  ]),
  ...plant('barkbot', 'apps/document/writing/face.js', [
    ['the paragraph stays marked while you write', 'explain(why) {\n    this.cite(null);', 'explain(why) {'],
    ['what somebody else writes takes the mark away', 'this.cited);\n    return element;', 'null);\n    return element;'],
  ]),
  ...plant('barkbot', 'apps/barkbot/cites.js', [
    ['a number in an answer lags behind the table', "if (seen.moment === 'count') cites.forEach((element) => this.count(element));", "if (seen.moment === 'count') return;"],
    ['nobody is told that the number was another one', '!this.host.like && (isGone', 'false && (isGone'],
    ['a number that is taken back still “was”', 'valueOf(real, field) !== said', 'true'],
    ['something that is deleted looks as if it stood there', 'Boolean(truth) && !real', 'false'],
    ['something that is deleted can still be pressed', 'aria-disabled="${String(isGone)}"', 'aria-disabled="false"'],
    ['a figure says its country again once it has changed', 'data-is-bare="${isBare && \'yes\'}"', 'data-is-bare=""'],
    ['what was said before it was asked “was” something in the past', '!this.host.like && ', ''],
  ]),
  ...plant('barkbot', 'talk/here.js', [
    ['the answer is given in the conversation at the top', 'one.id === id ? { ...one, messages', 'one === conversations[0] ? { ...one, messages'],
    ['the answer comes all at once', 'motion.calm ? rest.length : AT_ONCE', 'rest.length'],
    ['with reduced motion the words still come one by one', 'motion.calm ? rest.length : AT_ONCE', 'AT_ONCE'],
  ]),
  ...plant('barkbot', 'apps/barkbot/talking.js', [
    ['what is half written follows you into another conversation', "this.asks.value = this.kept.drafts.get(id) ?? '';", ''],
    ['an answer is one long paragraph', "isAnswer ? part.split('\\n') : [part]", '[part]'],
    ['the lines you wrote yourself are pulled apart', "isAnswer ? part.split('\\n') : [part]", "part.split('\\n')"],
    ['half an answer is shown with reduced motion', 'if (motion.calm && !isDone) return;', ''],
    ['the answer runs out of sight', 'this.log.scrollTop = this.log.scrollHeight', 'this.log.scrollTop += 0'],
    ['whoever reads further up is pulled down', 'this.isAtEnd && !this.host.like', '!this.host.like'],
    ['it opens before the field has taken its room, and the end is under it', 'this.furnish(id); // first, for the conversation gets the room that is left\n    this.unfollow = this.talk.follow(id, (conversation) => this.see(conversation));', 'this.unfollow = this.talk.follow(id, (conversation) => this.see(conversation));\n    this.furnish(id);'],
    ['less room is taken for somebody going back to read', 'else if (scrollTop < this.stood) this.isAtEnd = false;', 'else this.isAtEnd = false;'],
    ['the past asks the door', 'like ? like.all : talk.all()', "like ? (talk.ask(like.id, 'What was that?'), talk.all()) : talk.all()"],
    ['the past has a field to ask in', 'like ? this.shut(like) : this.field()', 'this.field()'],
    ['a letter that is being put together is sent half', '!keys(event).plain', 'false'],
    ['Shift and Enter asks', ' || event.shiftKey', ''],
    ['the question is lost when the window is closed', "host.lasting('barkbot', () => ({ drafts: new Map(), id: null, save() {} }))", '{ drafts: new Map(), id: null }'],
  ]),
  ...plant('barkbot-room', 'apps/barkbot/talking.js', [
    ['a roll that is not told of yet is forgotten', 'else if (!this.host.like) this.rolled();', ''],
    ['what can be asked is what it was when the window opened', "this.host.watch({ type: 'decision' }, () => this.offer());", ''],
    ['the button the keys are on is another one', 'if (this.offers.children.length !== asks.length) fill', 'fill'],
  ]),
  ...plant('barkbot', 'apps/barkbot/index.js', [
    ['without a door there is a field that nobody answers', 'if (!host.talk) {', 'if (!host.talk && !(host.talk = { all: () => [{ id: "a", title: "", messages: [] }], follow: (_, tell) => (tell({ id: "a", title: "", messages: [] }), () => {}), offers: () => [], ask() {} })) {'],
    ['a finger that opens the window brings the keyboard up', "      write: () => talking.focus(), // a finger that opens the window has not asked for the keys\n", ''],
    ['⌘K opens the window and asks nothing', "enter: () => desk.open('barkbot', { ask })", "enter: () => desk.open('barkbot')"],
  ]),
  ...plant('barkbot-room', 'styles/apps.css', [
    ['where a scroll bar always takes its room the field stands beside the conversation', 'overflow: hidden; scrollbar-gutter: stable; }\n.field > *', '}\n.field > *'],
    ['in a narrow window the field is less wide than the conversation', '.field > * { max-width: 612px; }', ''],
    ['in a low window what can be asked takes the room from the conversation', '@container bot (max-height: 384px) { .offers { display: none; } }', ''],
    ['it gives way so late that a line or two is left of the conversation', '@container bot (max-height: 384px)', '@container bot (max-height: 300px)'],
    ['nothing can be asked with one press in the window as it opens', '@container bot (max-height: 384px)', '@container bot (max-height: 600px)'],
    ['BarkBot does not know how high it is', 'container: bot / size; ', ''],
  ]),
  ...plant('barkbot', 'desk/editing.js', [['⌘Z in the field takes back what was done on the desk', "'input, textarea'", "'input'"]]),
  ...plant('barkbot', 'apps/files/index.js', [['an app lies among the files', '!app.own && ', '']]),
  // the page and BarkBot say what it costs in the same words
  ...plant('deciding', 'launch/decision.js', [['the page promises whatever the stock is', "costs(standing(market) === 'ready')", 'costs(true)']]),
  ...plant('deciding', 'apps/document/page.js', [['the page goes on promising when the stock is gone', "if (this.outdated(STORY).join() === 'why') this.tell();", '']]),
  ...plant('known', 'talk/known.js', [
    ['it says that it has looked at a decision that is gone', "decision ? ' and the decision' : ''", "' and the decision'"],
    ['it only knows the question with the number of units in it', "'What if we move the units', ", ''],
    ['a line says the same country three times', "cite(market, 'stock', true)", "cite(market, 'stock')"],
    ['it answers what nobody asked', 'plain(way) === asked', "asked.startsWith(plain(way).split(' ')[0])"],
    ['it says that the units help when they don’t', 'missing(market) <= decision.units', 'true'],
    ['it says that something is undecided when it is decided', 'const now = isTold', 'const now = false'],
    ['it says that no customer is told when they are told', 'isEnough && !isTold', 'isEnough'],
    ['once the units are moved it promises whatever the stock is', "isMoved ? standing(market) === 'ready'", 'isMoved ? true'],
    ['it can’t be asked in the words it used itself', "'What happens if we move the units', ", ''],
    ['with the stock in place it says that nothing at all stands in the way', 'No market does.', 'Nothing.'],
    ['it can’t speak of a task whose person is gone', "?.short ?? 'Somebody'", '.short'],
  ]),
];
