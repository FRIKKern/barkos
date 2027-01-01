# BarkOS

**A desktop in the browser. Change a number in the table, and the page beside it updates.**

<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/pictures/desk-narrow-dark.jpg">
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="docs/pictures/desk-narrow-light.jpg">
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/pictures/desk-dark.jpg">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/pictures/desk-light.jpg">
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/pictures/change-narrow-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/pictures/change-narrow-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/change-dark.webp">
  <img src="docs/pictures/change-light.webp" alt="Two windows on a desktop in the browser: a page called Kelvin Two launch, and a table of markets. Changing Italy’s stock from 2,400 to 2,900 turns Short into Ready in the table, and “Eleven of fourteen markets have the stock they need” into “Twelve of fourteen” on the page. A note says what changed and offers Undo. In the film, pressing Undo takes both back.">
</picture>

*BarkOS running locally. Italy’s stock changes, the page follows, and Undo takes both back. The company, its numbers and its people, cursors included, are fictional.*

## Try it

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.15 or newer. There are no dependencies to install. We’ve only tried it in Chrome, on a Mac and on Linux, and not yet in Safari, Firefox or Edge, or on Windows.

```sh
git clone https://github.com/FRIKKern/barkos.git
cd barkos
npm start
```

Open **http://127.0.0.1:8970** to get the two windows above.

1. **Change Italy’s stock from 2,400 to 2,900.** Double-click the number, type 2900 and press Enter. The page goes from “Eleven of fourteen markets have the stock they need” to “Twelve of fourteen”. On a phone, scroll the page up to see it. If the phone is upright and its screen lower than about 550 px, the table lies behind the page: press its title bar first.
2. **Undo it** with ⌘Z on a Mac, or Ctrl+Z on Linux. The wide film was made on Linux, so it shows Ctrl+Z.
3. **Write on the page.** Click in the first paragraph and type. The one that counts the markets can be written in too, but then it keeps your words and stops counting.
4. **Make a page of your own.** Open Files, the first icon in the Dock, and press New Page. In this demo it is gone when you close or reload the last tab.
5. **Add a task.** Open Tasks, press New Task, write, and press Enter. It has your name on it, and undo takes it away again.

## Two ways to run it

BarkOS runs on its own, or on [Barkpark](https://github.com/FRIKKern/barkpark), our content server, which saves your work and shares it.

| | Local demo | Your own Barkpark server |
|---|---|---|
| **Ready to use** | Yes | Not yet |
| **Start** | `npm start` | `npm run trial`, after [setting up a server](tools/barkpark/) |
| **Your changes** | Gone when you close or reload the last tab | Saved on the server |
| **A number or a question you haven’t finished** | Still there when you reload the tab, gone when you close it | A number waits in the browser until you finish it or sign out. BarkBot isn’t connected there yet |
| **Who sees them** | Your other tabs in the same browser | Everyone signed in, as they are saved |

**Why “not yet”:** saving, and two people changing things at once, have been tested against a real server, but in Chrome only against a simulated one. Making a page from Files, and adding a task, have only been tested against the simulated one. The setup scripts have run on an empty machine, and signing in, reading the markets and signing out worked there. That was [checked without a browser](tools/barkpark/).

**What you get:** windows, a menu bar, a Dock, search with ⌘K or Ctrl+K, and light and dark mode. Files shows everything you can open. There is a launch page that follows a table, a task list you can add to and a picture viewer, and you can make blank pages of your own.

**Not built yet:** a drawing app, deleting a page, creating new tables, adding pictures, changing the words of a task or giving it to somebody else, and seeing who else is there on your own server. In the table, only stock can be edited.

**Known issues**

- You move text into another paragraph, and somebody rewrites that paragraph but keeps your words. If you then undo the move, the same words can stand in both places.

## Look inside

Plain JavaScript modules, with no build step.

- [How the code is organised](docs/SHAPE.md)
- [How it uses Barkpark](docs/BARKPARK.md)
- [Testing and contributing](docs/CONTRIBUTING.md)
- [Sources for pictures, icons and typefaces](docs/SOURCES.md)

Licensed under [Apache 2.0](LICENSE). The Geist typeface is licensed under [OFL 1.1](fonts/Geist-OFL.txt).
