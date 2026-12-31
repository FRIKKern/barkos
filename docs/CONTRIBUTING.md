# Contributing to BarkOS

You need Git and Node.js 22.15 or newer. There are no dependencies to install, and no build step.

```sh
npm start                  # the desktop, at http://127.0.0.1:8970
npm run check -- all       # all tests and code checks
```

Edit a file and reload the page to see the change.

## Where to start

**Without code:** open it in Safari or Firefox and tell us what breaks. So far it has only been tested in Chrome.

**With code:** read the map at the top of [SHAPE.md](SHAPE.md), then read one app from start to finish. [Tasks](../src/apps/tasks/index.js) is the best place to start: a whole app in two short files.

| To change | Look in |
|---|---|
| Windows, the Dock, menus, ⌘K | `src/desk/` |
| The page, the table, tasks, pictures | `src/apps/` |
| Animation and timing | `src/motion/`, with every duration in `tokens.js` |
| Colours, type and spacing | `styles/` |
| How changes are stored and shared | `src/store/` |
| The fictional content | `src/store/kelvin.js` |

`npm run pictures` retakes the pictures in the README, using your own Chrome.

## Testing

```sh
npm test                             # tests only
node --test test/windows.test.js     # one file
npm run bite -- gate                 # adds bugs on purpose, in memory only, to prove that the tests catch them
```

- Name each test after what a person would notice. When you add one, also add the bug it should catch to `test/bite/faults.js`.
- The tests run in a small simulated browser. It knows what is on the screen, but not how it looks. **If your change is visible, check it in a real browser:** light and dark, at 1280 × 800 and 1600 × 1000, with mouse and keyboard.

## What `npm run check` enforces

- No packages, and nothing loaded from other sites.
- HTML is created only in `src/html.js`, where text is escaped.
- At most 400 lines in a code file, and at most 1 MB in any file.
- No new top-level files or folders.

## Pull requests

1. For anything large, open an issue first and describe what a user gets from it.
2. Open a pull request against `main`, with one change in it.
3. Say what you ran and what the result was, and add a screenshot if anything looks different. GitHub runs `npm run check` on every pull request and on `main`, and nothing else, so say what you didn’t run, too.

Everything here is public. Use fictional names and numbers, and never include keys or passwords. List new pictures and typefaces in [SOURCES.md](SOURCES.md).

Contributions are licensed under [Apache 2.0](../LICENSE). [AGENTS.md](../AGENTS.md) is for the people and agents who work here daily. You don’t need it for a first change.
