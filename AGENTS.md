# Working in BarkOS

For the people and agents who work here daily. New here? Start with [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

Lead with what a person gets. Then the fewest words that carry the point.

## Loop
1. **Several builders, one tree.** Work happens on the branch `build`, and `main` is always whole: somebody who hasn't written the code reads it before it is merged.

   | Lane | Owns |
   |---|---|
   | Desk | `src/` and `test/` except what stands below, `package.json`, `index.html`, `styles/`, `media/`, `fonts/`, `docs/SHAPE.md` |
   | Store | `src/store/barkpark/`, `test/store/`, `tools/barkpark/`, `docs/BARKPARK.md` |
   | Look | `src/icons/`, `tools/icons/` |
   | Lead | `AGENTS.md`, `README.md`, the rest of `docs/` |

   Touch and commit only your own, by name: `git add <paths>`, then `git commit -m "…" -- <paths>`. Never `git add -A`, `stash`, `checkout`, `switch`, `reset`, `rebase` or `--amend`: they move the ground under the others. Is `index.lock` there, wait and try again; don't delete it. Need something from another lane: ask the lead.
2. `npm run check` before every commit: tests, line limits, no stray files. `npm run check -- store` (or `look`, `lead`, `all`) also tests that lane's own unfinished files. A red `main` is mended first.
3. Close with evidence: what ran, where to see it, pictures for anything seen.

## Code
- Plain ES modules with JSDoc types. **Nothing is installed at run time.** A new tool needs a reason in the commit.
- A file does one thing and stays under 400 lines. A function can be read without scrolling.
- Names a stranger understands. Comments say why, never what.
- Tests describe behaviour a person would notice. A test that can't fail is worse than none: plant the fault and see it caught.
- Delete before you add.

## Look and feel
- The last approved round is the floor, picture for picture and frame for frame.
- One warm light, and only for what is alive or falls short. People keep their own quiet hues.
- Words are never over words, a button is never empty, nothing moves after it has come to rest.
- True at 1280 × 800 and 1600 × 1000, light and dark, mouse and keyboard, and with reduced motion.

## Truth
- **Unrun means unrun.** A stand-in is not Chrome, and Chrome without a graphics card is not a Mac.
- Nobody judges their own work.
- What isn't connected says so on the screen.

## This repository is public
- No keys, passwords, addresses of machines, paths from anybody's computer, customer data or names of real people. Not in files, not in commit messages, not in pictures.
- All content is invented. Every picture and typeface has its source in [docs/SOURCES.md](docs/SOURCES.md).
