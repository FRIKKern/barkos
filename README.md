# BarkOS

**A desktop in the browser. Change a number in the table, and the page beside it updates.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pictures/desk-dark.jpg">
  <img src="docs/pictures/desk-light.jpg" alt="Two windows side by side on a desktop in the browser. On the left, a page called Kelvin Two launch says “Twelve of fourteen markets have the stock they need.” On the right, a table of fourteen markets shows Italy with 2,900 in stock and the status Ready. A note below reads “Italy changed from 2,400 to 2,900”, with an Undo button. At the bottom is a Dock with four apps.">
</picture>

*BarkOS running locally. Italy’s stock has just changed, so the page now says twelve of fourteen. The company, its numbers and its people, cursors included, are fictional.*

## Try it

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.15 or newer. There are no dependencies to install.

```sh
git clone https://github.com/FRIKKern/barkos.git
cd barkos
npm start
```

Open **http://127.0.0.1:8970/#beside** to get the two windows in the picture.

1. **Change Italy’s stock from 2,400 to 2,900.** Double-click the number, type 2900 and press Enter. The page goes from “Eleven of fourteen markets have the stock they need” to “Twelve of fourteen”.
2. **Undo it** with ⌘Z, or Ctrl+Z.
3. **Write on the page.** Click anywhere in the text and type.

## Two ways to run it

BarkOS runs on its own, or on [Barkpark](https://github.com/FRIKKern/barkpark), our content server, which saves your work and shares it.

| | Local demo | Your own Barkpark server |
|---|---|---|
| **Ready to use** | Yes | Not yet |
| **Start** | `npm start` | `npm run trial`, after [setting up a server](tools/barkpark/) |
| **Your changes** | Kept until you close the last tab | Saved on the server |
| **Who sees them** | Your other tabs in the same browser | Everyone signed in, as they happen |
| **End date** | None | 29 December 2026. After that, `npm run trial` will not open in this version |

**Why “not yet”:** saving, and two people changing things at once, have been tested against a real server, but in Chrome only against a simulated one. Nobody has followed the setup guide from start to finish. The end date was set for our own test server, and will be removed. Nothing is deleted from your server on that date, whatever the message on the screen says.

**What you get:** windows, a menu bar, a Dock, search with ⌘K, and light and dark mode. There is one page, one table, a task list and a picture viewer.

**Not built yet:** a file browser, a drawing app, and creating new pages or tables. In the table, only stock can be edited.

**Known issues**

- Undoing an accented letter can leave the accent behind, if you pause for more than a second between the accent and the letter.
- When two people edit the same sentence and one of them merges it with another line, undo can in rare cases leave a line duplicated.

## Look inside

Plain JavaScript modules, with no build step.

- [How the code is organised](docs/SHAPE.md)
- [How it uses Barkpark](docs/BARKPARK.md)
- [Testing and contributing](docs/CONTRIBUTING.md)
- [Sources for pictures, icons and typefaces](docs/SOURCES.md)

Licensed under [Apache 2.0](LICENSE). The Geist typeface is licensed under [OFL 1.1](fonts/Geist-OFL.txt).
