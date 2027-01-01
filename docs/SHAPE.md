# The shape of the code

Read this first, then the file you came for. Everything is plain ES modules, and nothing is built or installed.

```
index.html ── src/main.js        chooses the content: this page's memory, or the Barkpark the server names
                 │
              src/start.js       reads the address, lays the desk
   src/gate/     │   the way in to a Barkpark: signing in, and a calm wall while it waits
   src/desk/     │   windows, Dock, menu bar, ⌘K, theme, backdrop. Knows no app by name
   src/apps/     │   files, sheets, document, tasks, pictures, barkbot. Each knows only its host
   src/talk/     │   the door to the conversations with BarkBot, and what can be answered from the desk alone
   src/then/     │   looking back: what every window held, after each thing that was done
   src/launch/   │   what a launch is: pure functions from content to words, numbers and changes
   src/store/    │   the door to the content, and the pace at which the eye follows it
   src/motion/   │   one clock, one spring, one place for every duration, the press of a finger
   src/icons/    │   the Dock's pictures and the small line icons
   styles/  media/  fonts/  test/  tools/
```

Before it opens, `src/main.js` checks what this browser needs for the store that was chosen. If the desk can't open, the page says what to try.

## Three ideas carry it

**1. True at once, the picture follows.** `store.commit(change)` is true in the same frame, for everybody. What is *seen* is another thing, and it lives in one place, `src/store/pace.js`:

| moment | what happens | who uses it |
|---|---|---|
| `clear` | the button has said what it did, the way is clear | long texts change |
| `count` | amounts travel, once for each picture | figures, bars |
| `near` | it lands in a moment | what will turn steps back a little |
| `land` | the last twentieth is left: the amounts are there, and every word in the change turns **in the same picture** | everything else |

An app draws from `value` (what the eye has come to) and never keeps numbers of its own. So two windows, or two browsers, can't disagree on the way. An undo turns its words at once and lets the amounts follow. A number somebody writes here (`commit(change, { written: true })`) lands at once, in every window, with whatever was on its way: they have seen it already, so the old one never comes back. An amount that comes from nothing or goes to nothing doesn’t travel either.

**2. Everything can be turned round.** A `Value` (`src/motion/value.js`) is solved, not stepped: place and speed are known at any moment, so a movement is taken over where it is. Nothing queues, nothing locks.

**3. Nothing is kept outside.** No file holds anything between calls: a class or a function is given what it needs, the window and the clock too. That is why the tests can run two whole desks beside each other and watch them follow one another.

## An app
`src/apps/index.js` lists the apps in the order they stand in the Dock. One is an object:

| | |
|---|---|
| `id`, `name`, `icon`, `opens` | what it is called, and which kinds of file it opens |
| `own`, `holds`, `makes` | a window that belongs to the desk and lies in no store; the type of thing a file’s name must have behind it to be shown in Files; and what it can make, `{ name, run(host) }` |
| `size(low)`, `least` | how large its window is at first, and how small it can be |
| `resume(host)` | carries on saving the draft of a page after a reload, without opening a window |
| `mount(host)` | fills a window, and gives back `{ show, focus, write, letter, reopen, viewed, save, writing, closeInside, stands, unmount }`, whichever it needs. `write` puts the keys on a page somebody opens with a mouse or the keyboard. A tap opens it for reading until the words are touched, or a real keyboard is used: `letter` writes the first letter, which would otherwise reach nobody. The launch opens for reading. `save` keeps what is half written before the window goes, or with `{ stay: true }` while the person goes on writing; `writing` is what the Edit menu can do in its words (`src/desk/editing.js`). `stands` says how things stand in the window now: what is chosen, and in which order. The past is handed it as `host.like`, so it stands the same. `closeInside` closes something in the window that ⌘W is for before the window itself |
| `met(desk, met)`, `gone(desk, met)` | what to ask when somebody else has changed the same value, or has taken the thing away (`src/desk/clash.js`) |
| `missed(change)` | the words of something it has made or put back that was refused. When it stands nowhere, the desk says them whole and asks whether to try again |
| `lines(desk)` | what it offers in ⌘K, each line with its own answer (`src/desk/lines.js`) |
| `menu(desk, work)` | its own lines in Edit and View, there while it is in front |

A page somebody makes is a `page` and the `file` that leads to it, saved in one change. Its paragraphs say which page they are on, and its undo and its drafts go by its id, so no page touches another. It is called what stands at its top (`src/desk/content.js`). Others may have written in it, so Undo on the desk leaves it there. If New Page came last, the first Undo explains why the page stays. A second Undo reaches the earlier change.

A task somebody writes is one `task`, saved in one change, and stands last under Open with the name of whoever wrote it. If the content doesn’t know them, it has their account (`author`), so nobody else is called “You” for it. Undo empties every field of it, and what has nothing in it isn’t there (`isNothing` in `src/store/edits.js`): it goes from every desk, and redo brings it back. If somebody else has ticked it since, whoever takes it back is asked first. If it is taken back while somebody else ticks it, they are asked, and can put it back with their tick on it.

The line it is written on (`src/apps/tasks/new.js`) is a button until somebody presses it, and then a field in the same place. Enter saves and leaves the line empty for the next one. A press somewhere else, Tab, ⌘S, loading the page again, and a window that closes or comes behind save too. Esc doesn’t: the words stay on the line, also when the window is closed, and after a reload or a crash. More than 255 letters stay there until they are fewer. When the line is empty and has no letters of its own to take back, ⌘Z belongs to the desk (`data-lets-go`, `letsGo` in `editing.js`), so it takes back what was added before. ⇧⌘Z goes the same way back: first the tasks, then the letters. A press on another task is heard when it is over, for the line gives way and moves what stands below.

In Files, one tap opens a file. With a mouse one click chooses it and two open it. The arrows or the first letters of a name choose a file. Enter or ⌘↓ opens it. Delete explains why it stays. The second button, or ctrl with the only one, chooses the file and brings up Open, and Share… where the file can be shared. On a task it brings up Tick or Open Again. The browser’s own menu is kept for fields and the words of a page.

The other apps still know the name of their one file (`markets`, `still`, `tasks`); a second table needs that taken out first.

`host` is all it knows of the rest:

| | |
|---|---|
| `element`, `file`, `document` | its place, and the file it opened |
| `watch(query, listen)` | the content at the pace of the eye: `listen({ value, truth, moment })` |
| `content.all(type)`, `content.one(type, id)` | what is true right now, for a question asked once |
| `commit(change)`, `undo()` | change something, and take it back |
| `perform(button, word, change, landed)` | the same, but the button says so first |
| `motion`, `moves`, `press` | the clock, the movements, and what a finger does |
| `me`, `who()`, `person(id)`, `others(ids)` | you, whoever you look as, anybody, and everybody but you |
| `here`, `at(row)` | who is here and what they have in front of them, and where in the file you are yourself |
| `files()`, `appFor(kind)`, `apps` | what can be opened, which app opens it, and every app |
| `open(file, at)`, `share(file)`, `note(text, button)`, `menu(button, lines)`, `bar(control)` | ask the desk for something |
| `offer(element, find)` | what the second button brings up in a part of the window. `find(target, isBehind)` gives `{ title, of, lines }` for the thing under the pointer, or nothing |
| `within({ element, file, bar, … })` | the app that opens a file, inside an element of this one’s, as in a tab |
| `ownWindow(file, listen)` | whether a file has a window of its own, and each time that changes |
| `widen({ under, to })`, `narrow()` | more room for a while, and as it was |
| `talk` | the door to the conversations with BarkBot, where there is one |
| `lasting(key, make)`, `writing`, `saved(words)` | for what people write: something that outlives the window, the way to the store and to the drafts (`drafts(page)`, and `half(name)` for what is no page), and the words beside the title |

Rows change places only when somebody asks for it. When a number has landed, the table takes out those that don't belong there any more and puts new ones where they belong. An order chosen while a number was on its way is put right once.

## What is half written, and signing out
Every letter and digit is in this browser as it comes, in one kind of draft (`src/store/drafts.js`) that belongs to the account. A page saves its own. What nobody but the person can finish is `half-written`: a number in the table, a question to BarkBot, a task on its line. It is there after a reload, and goes when it is saved, sent or let go.

A number is never put in the table by itself (`src/apps/sheets/half.js`). The field opens with what was left, and a line under the table says that it isn’t saved and what is there now. Enter or “Use” saves it on top of that, Esc or “Keep” lets it go, and a press somewhere else only closes the field. Whoever writes in it has a number like any other. If the market is gone, that is said, with the number.

One account in one browser is one sign-in, however many tabs it has (`src/store/signed-in.js`). **Sign Out** ends it in all of them and takes everything of theirs out of the browser: drafts, changes that wait to be sent, and what they have been told. If something isn’t saved in one of the tabs, they are asked first (`src/desk/signout.js`), and Stay touches nothing. Each tab has the mark of the sign-in it belongs to. When the mark is gone it writes nothing more here, so the last thing a page does as it goes can’t put back what was deleted. What Barkpark has got already can’t be called back, so what is on its way gets a second to arrive before anybody is asked. **A sign-in that ends by itself** keeps the mark and everything else, and “Sign in again” asks for the password and nothing more.

In the demo there is no Sign Out. What is half written is kept in the tab: it is there after a reload, and goes when the tab is closed. Words on a page go with the content they were written in. BarkBot isn’t connected to a Barkpark yet, so for now half a question is only kept there.

## The store
`src/store/contract.js` says what a store is, and `test/store/contract.js` proves it for each of them. They promise the same:

- **One change is one thing a person did.** "Move 1,700 units" is one change and one undo, also when it touches several documents.
- **Nobody's words are written over in silence.** A change carries the version it was made from. If somebody was there first, the two are joined, or somebody is asked.
- **Being offline is a state, not an error.** What is done meanwhile waits, is seen to wait, and is sent once and only once.

There are two of them:

- **Without a server**, `memory.js` shows a change at once and sends it to a `Place`, which takes one change at a time, whole or not at all, and can say no. The first window of a browser keeps the place and the others talk to it (`lines.js`); when it closes, the next one takes over.
- **On Barkpark**, the same store stands on another line. See [BARKPARK.md](BARKPARK.md).

Which of them it is comes from how the page is served: `npm start` or `npm run trial` (`tools/serve.js`).

## Menus, and taking back
`src/desk/commands.js` says what stands in each menu, and `menus.js` how a menu behaves. The keys stay where the person was, so nothing is lost by looking in a menu. A press beside an open one only closes it. `editing.js` finds whom Undo, Cut and Paste are for: the words of a page, a field, or the desk.

The browser keeps one list of what can be undone for the whole page and all its fields. `fields.js` stops when an undo has brought back what the field held when the person came to it, from the menu and from ⌘Z, so a field never takes words from the page behind. What they emptied themselves can be had back. When nobody is in a field, the keys for undo and redo change none.

An undo is a change that can itself be undone, so the list of changes holds redo as well (`done.js`): ⇧⌘Z undoes the last undo, until something new is done.

The menu of a thing in a window is the same one too (`touchThing` in `menus.js`), with its corner at the pointer and the name of the thing for whoever hears the page. Held, drawn and let go on a line, the same press chooses it; let go less than twelve pixels up or down from where it began, it was only a press, and the menu stays, unless the hand has gone as far to the side and out of the menu. It knows what the thing is made of (`of`), and closes at once if somebody takes any of that away, so nothing is done to what came in its place. A window behind stays behind. Words on a page keep the keys, and so does the line of a new task when the press is in the same list; a number, or that line when the press is somewhere else, is saved as at any other press. That is how a Mac is known to do it; it hasn't been measured beside one. A finger that is held brings up nothing: the press may be the beginning of a scroll.

The Dock's menus are the same ones, over an icon instead of under a title. `keys.js` has the keys that belong to the desk. ⌘O opens search like ⌘K. ⌘S saves the number in front and the pages that are waiting, with the caret where it was. Select All belongs only to words.

`src/keyboard.js` asks each browser which key to take and show. Here ⌘ means Command on a Mac, an iPhone or an iPad, or when the browser says nothing, and Ctrl elsewhere. Ctrl+Y also does Redo there. In a field `fields.js` is asked first, and then the browser does it. Where the letters aren’t Latin, undo and redo are known by the key’s number. AltGr and letters still being put together have the keys to themselves. Undo is kept from the browser until the letter is finished.

## BarkBot
A conversation belongs to whoever answers it, and not to the content of the desk. So it is in no store and no `TYPES`: `src/talk/contract.js` says what a door to the conversations is, `main.js` gives `start()` one, and the app finds it as `host.talk`. Without a door, as on a Barkpark today, the window says that BarkBot isn’t connected.

`here.js` is the door where there is no server. It knows three questions (`known.js`), works the answers out from the content as they are asked, and says about everything else that it can’t. A figure that can change never stands in the words. It is cited (`cite.js`): a button that opens the file at the right place, and shows what stands there now at the pace of the eye, with what it was when the answer was made beside it. An answer says the same as what it opens: a market and a task have their own names there, a decision is said in the words its page has for it (`decisionWords`), and a task has the sign and the name it has in the list. So the same words are marked on both sides. That a task is open or done, and which page a decision stands on, is not among the words you see: a task has its ring for the first, a decision its tooltip for the second, and whoever hears the page is told both. That a task stood otherwise when the answer was made is only heard, for the eye has the ring as it is now. The mark goes with a figure that comes to stand in another sentence when it is decided. The words around it stay as they were said. In the past the app is handed the conversations with `stands` and never touches the door.

What is cited opens in a tab beside the conversation. A tab holds the app itself, for an app knows only its host (`src/desk/hosts.js`), and `then/windows.js` does the same for the past. A file is in one place at a time: when it gets a window of its own, the tab saves what is in the hand and lets go of it, and has it again when that window is closed. `shelf.js` keeps count of which files stand beside which conversation: one preview in each, which the next thing cited takes the place of until something is changed in it, and those that are pinned in all of them. `tabs.js` shows them, and `strip.js` has the row of tabs and what a hand does there. Only the tab in front is on the page, so the order of what scrolls is the same in the past. Follow chat is off until somebody turns it on in a conversation. It shows the first thing an answer cites when it is whole, and takes neither the keys nor the file you are in, nor one with a number half written. You are in the file when your last press or the keys were there, and whenever it is all there is to see: then it has the keys and the first letter. Where you were in it is remembered while it is seen, for a browser rolls nothing that isn’t. The figure that was pressed, or that Follow chat showed, is marked in the answer (`cited` on the shelf) while its file is the one in front, and where it stands: in the table, whose row stays in sight when the window is made lower, in the sentence on the page that says it, which is brought to the middle, or on the task. Where a phone has no room for a column of the table, what it says about the market you have gone to stands under the table, and so does how the market stands where the column has room only for a sign. So no column with a figure that can be cited goes away in a narrow table. All widths are the window’s own (`@container bot`).

## How long things take
Never longer than on a Mac, counted to the last pixel, and what a Mac does at once has no time here: light under the pointer, a menu that opens, a window that comes to the front. Every time stands in `src/motion/tokens.js`.

A window's ways go by the clock (`frame.js`): 160 ms for a new one, which comes up where it stands; 300 into and out of the Dock; and by Apple's rule when it changes size, 0.2 s for each 150 px, from 120 to 300 ms. Rows go by the spring, which takes a little longer the farther they have to go. One movement of them, with those that go and those that come, is over within 250 ms up to 600 px, and within 270 at 1400.

## Light and dark
`look.js` dresses the desk once, and `old.js` keeps the old one on top as a second desk that lets go of its light in 240 ms. It can be turned round on the way. Presses and keys go through it to the desk itself, which keeps the caret, an open menu and what is scrolled. The browser could take a picture of the old desk instead (`document.startViewTransition`), but it loses every press while it shows one, and it was no quicker.

The wall hangs with a photograph of 1280 px, so the desk is there at once. The large one is read beside the page and takes its place in one stroke when nothing moves (`sharpen()`). If it never comes, the first one stays. What the other theme needs is read ahead, also for a window that opens later.

The large photographs are JPEG written in one pass (`cjpeg -quality 78` to `80 -sample 1x1 -optimize`): written in many passes, one takes about three times as long to decode. The fine grain in them is what keeps the soft shades from turning into bands. WebP was tried. With as much of the grain left it was hardly smaller, and the light wall got bands of yellow. Don't make them from these files again, for each time costs a little: the finer ones are in the history.

Not solved: the first change of theme after the page is opened still costs one picture of 50 to 100 ms, measured in Chrome without a graphics card. To paint each piece of the desk once in the other theme beforehand, unseen, was tried and made it no quicker.

## Which window is in front, and where the keys are
`src/desk/windows.js`. A press brings a window to the front, except on its three lights (`lights.js`), on a scroll bar, with ⌘ on its title bar or an edge, and when it brings up the menu of a thing. The keys are never left in a window that has come behind: what was half written there is saved, and they go to the one that is in front now, if its app can take them. With a mouse or the keyboard, whoever was writing on a page goes on at the same letters. Search gives the keys back to whoever had them, and to the window in front if that one is closed, hidden or in the Dock (`giveBack` in `palette.js`). If nobody had them, nobody has them. On a page they wait for the first letter after a finger, and when the button that had them is gone. A press gives the keys only to something in an app, or to a field: title bars, menus, the Dock and the wall leave them where they are. The scroll bars are the browser's own, so they follow the person's setting, and a press on one with the mouse only scrolls (`onBar` in `dom.js`): the caret, a number that is half written and a chosen file stay as they were. The edge you change a window's size by lies beside the bar, never on it, except where the window stands at the very side of the desk. A window that is closed and opened again stands where it stood. When a phone turns, windows that would run off the screen fill the desk until it turns back. The green light keeps its own place to go back to.

## Half the desk
`src/desk/halves.js`. When the pointer is at the side of the desk with a window in the hand, a quiet surface shows where it lands, and let go there it lies so: a half at the sides, a quarter at the corners, all of it at the top. It is the pointer that counts, never the window. Back from the edge, with Escape, or if the drag is broken off, nothing is offered. Two halves have as much air between them as beside them, and a place smaller than the window can be (`least`) isn't offered: in such a corner the half is. The Window menu has Left Half and Right Half. The keys a Mac has for this never come to a page, so none stands there.

The size from before is remembered once (`before`), however many parts the window has been given since. The green light, a double click and Back to Size lead to it. Drawn loose, the window has it while it is still in the hand, and is held by the same place in its title bar all the way (`inHand` in `frame.js`). The first 5 px are only a hand that slips. On another screen halves are still halves. A finger on a tablet does the same, and is at the edge from 24 px. On a phone there is nothing to share.

`media/app.json` says what BarkOS is as an app of its own, so Chrome can install it. ⌘W comes to us only there (`Desk.isInstalled`), and only there it stands in the menu.

## The time
`time.js` is the only clock on the wall. With `?camera=1` it stands still at the time in the content. What is done is kept with its date (`moment()`), and is said as "12:04", "yesterday 12:04" or "24 Dec" (`said()`).

## Looking back
`src/then/`. The clock is a handle. Draw it to the left and every open window shows what it held then, together; let go, and it is now. An app knows only its host, so the past is another host, on top of the living windows. The desk is never told: what is half written stays in the hand, and what others do is there when you are back.

`past.js` plays the changes on from where the store says that it `began`, and must come to exactly what the store has been told. If it doesn't, the clock is only a clock. Without a server it goes back to before the first change. On a Barkpark it goes back to midnight: when the hand comes to the clock, Barkpark is asked how that stood which has been saved since (`began.js`). Other tools write there without a change. Then the day can't be proved from midnight, and it is asked again from right after them, so the line is shorter and still true. If something has been deleted, the clock is only a clock until the next day. The question has been asked of a real Barkpark once; beginning after another tool is tried only on the stand-in in `test/store/`. Who was there, and where windows stood, is never saved, so it isn't shown. To take it away, delete the folder, `src/store/barkpark/began.js`, their tests, `test/help/days.js` and `test/bite/then.js`, what names it in `index.html`, `main.js`, `start.js`, `menubar.js`, `src/store/barkpark/open.js`, `test/bite/faults.js` and `test/open.test.js`, and `stands` and `host.like` in the apps.

## What reaches you
When somebody shares a window with you or reminds you of something, a note on your own desk says who and what, and opens it (`src/desk/told.js`). It is read from the list of what has been done, so nothing more is saved for it. An app says what else is meant for you with `tells(desk, edit)`. You are told once in each browser. Somebody without an account can't be told, and nobody can where nobody else can be: then Share and Remind say so.

What is said, and what is asked, stands on free ground: never on a window, and never on each other. It takes the first place where all of it has room, over the Dock, to the right of it or to the left, and is measured there, so there are no widths to remember. Where your windows have all three, its first words stand in the menu bar, where no window comes, and a press brings all of it down. It stays where it came, and gives way only when you put a window on it.

## Who is here
`src/desk/here.js` is the only place that knows. Where nobody else can be, as with `npm start`, the people in the content stand in for them. Where others can be, a face is somebody who has the desk open right now, and nobody the content speaks of is ever drawn as if they were. When it isn't known there are no faces, and nothing says that nobody is here. On a Barkpark it isn't known yet, so the faces and the cursors of others are only seen in the tests (`test/help/company.js`).

## Writing
`src/apps/document/writing/`. A page is a list of paragraphs, each a document of its own (`passage`). The desk never deletes one: what somebody takes away says `gone`. Other tools write here too, and one rule holds whatever they do: a paragraph is on this page, or it is not. See `there.js`.

```
 a key ──► hand.js ──► paper.js ──► drafts.js   every letter, at once, in this browser
             ▲            │
          face.js ◄───────┴──► the store        when the hand has rested 400 ms, and at least once a second
 what others write, around the line you are on
```

| | |
|---|---|
| `hand.js`, `caret.js`, `letters.js` | The browser writes the letters itself, and they are read afterwards. Only splitting, joining, paste and undo are done here. Where you are is kept in letters, not in the browser's own pieces |
| `paper.js`, `paras.js` | What has been written, what it comes from (`base`), what is on its way, and what others have done |
| `there.js` | What the store has of the page. A paragraph that is deleted, on no page or on another one leaves the screens. What you are writing in it stays and is saved whole: in its old place if nobody else has it, or else as a new one, under an id everybody comes to (`one--2`) |
| `tries.js` | What goes in the next save. All that is new goes together; what was refused is divided until what can't be saved stands alone. It is asked about more and more seldom, once a minute in the end, and holds back nothing but what is tied to it |
| `merge.js` | Two people's changes put together, sentence by sentence and then word by word. If they touch, both versions stand as two paragraphs, saved at once, and one of the two people is asked |
| `whose.js` | Whose each letter is, remembered from the moment it comes. Two people use the same words, so it can't be read out of the text afterwards |
| `history.js` | What *you* did, step by step. A letter or word put together with several keys is one step, including the space made for it across paragraphs, however long it takes. ⌘Z takes your letters and nobody else's. What somebody has changed the words of is left alone, and the first ⌘Z says so. When both versions are kept, a sentence the other has changed or ended is theirs whole, also the beginning you had saved: they may have written the same, and nobody can tell. Yours goes from the paragraph it was given. Left alone is also a title, a lead or a headline where somebody was asked and kept their own words: the paragraph those had been given says `gone`, and in `from` where they went, so every desk is told |
| `face.js` | An element for each paragraph, and the page kept still around you |
| `places.js` | A number for where each paragraph stands, with room between them |
| `cursors.js` | Where the others are. Their cursors lie in a layer over the words, never among them. What is told is a paragraph's id and two numbers, at most once a second; while somebody writes, their words carry their cursor along |

- **A sentence from the content follows the content until somebody writes in it.** Then a passage stands over it. If they take that back, the passage says `gone` with `from: ''`, and the sentence follows again. No desk ever saves the content's own words.
- **What you move in one stroke is saved in one go, or not at all.** A line joined to the one above is two paragraphs, and if only one were saved, the words would stand twice or nowhere. So paragraphs that changed in one stroke have the same `tie`, until nothing in them is unsaved. They are sent, refused, held back and tried again together, also after a reload. Lines that are only put in take nothing from anybody. So a long paste gets through in parts, also over a chosen word: only the line the word stood in and the one its other half has come to stand in are tied. It is taken back in parts too. Words that were cut a moment ago, and not saved as gone yet, are tied to where they went if that is a line the cut touched. Whole lines put into another line are not: if their first saves fail, they stand only on the screen of the one who pasted them until one gets through.
- **A line both have taken away stays away.** What it says then is what was saved, and nobody saves their own words over it. If one of the two brings it back, it says that for both.
- **The words, whether they stand and which page they are on are said together.** Otherwise somebody could write in a line that is already gone, and be told that it is saved.
- **When the page itself is gone, the title bar says so, and never "Saved".** Its paragraphs are still saved, since that outlives the browser, and the title and the lead wait in the draft. All of it is there if the page comes back.
- A new page waits for its first yes before any paragraph goes. If it is refused, all the words stay in the browser. Not Now puts the question away until the next load. Only Try Again clears the refusal.
- The paper goes on when its window is closed (`host.lasting`). After a reload, the desk asks each app to resume the drafts of the person who signed in. Only one tab takes a draft. Opening the page finds the same paper, with any save on its way and any question about two versions waiting for an answer.
- An app that names the types it `writes` keeps its own undo and its own questions; ⌘Z on the desk leaves them alone.

`test/letters.test.js` lets two whole desks write by chance while the net goes, pages are loaded again and saves are refused, and follows every letter to the end. `test/paper.test.js` does the same without a screen, many more times. In `test/elsewhere.test.js` other tools take their paragraphs and their page. In `test/sentences.test.js` the two use the same everyday words and take things back, and in `test/tabs.test.js` one of them has the page in two tabs. In `test/same-beginning.test.js` they begin a sentence with the same words and end it in two ways. In `test/keep-mine.test.js` one keeps their own words over the other's in the title, the lead and the headline. In `test/one-stroke.test.js` lines are joined and split while saves are refused, and after every single save the words must be saved somewhere. So they must in `test/both-away.test.js`, where the two take the same line away at the same moment, and in `test/long-paste.test.js`, where the store takes only a little at a time. In `test/half-letter.test.js` the browser itself joins two lines in the middle of a letter.

## Tests
- `test/stand-in/` is a small browser that runs the whole desk on a clock the tests own. `pen.js` is a hand on its keys: it asks, writes and tells as a browser does, and stops where a browser would have split, joined or pasted in a way of its own. It is not Chrome: it knows what is true, what is on the screen, where it stands, how much of it is seen, and when. How it looks and whether it keeps an even pace, only a real browser can say.
- `npm run bite` plants one fault at a time, in memory only, and the tests must notice (`test/bite/faults.js`). Add the fault when you add the test.

## Why apps never watch the store themselves
They watch it through the pace. The reason is the table near the top: otherwise every app must know by itself when a word may turn. Only the writing goes straight to it: somebody's words should be there as soon as they come, and they keep a pace of their own.
