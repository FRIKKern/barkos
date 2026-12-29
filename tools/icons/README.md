# The Dock icons

![The whole family, light and dark, and under each the drawing for 24 px](family.svg)

One flat mark in ink on a quiet tile, drawn as numbers. Turn a number, draw, and light and dark follow.

```
node tools/icons/draw.js      writes src/icons/dock/ and family.svg, in a moment
```

Nothing is installed for it, and nothing of it runs in BarkOS itself.

| File | What you change there |
|---|---|
| `marks.js` | The drawings |
| `draw.js` | The tile, the colours, and where the mark stands |
| `shapes.js` | How sides become a shape and corners become round. You will hardly need it |

## What makes them one family

- **The mark is a silhouette in ink, parted by a cut or two.** No outlines, no light, no faces.
- **A corner begins early and gathers slowly.** So it never looks like a circle set into a square.
- **It weighs the same.** Every mark covers about a sixth of its tile, so none is seen first.
- **It has no colour.** Colour in the Dock would say that somebody is in that app, and the Dock doesn't know that. The day it does, one piece of the mark can carry it.
- **It is drawn twice.** `big` is for 48 px and all above. `small` is for 24, where a scaled mark goes soft: its edges and gaps are on whole pixels. Each file holds both and shows the right one.

## A new icon

1. Draw it in `marks.js`, `big` and `small`, and add its name to `marks`.
2. Run `draw.js`, and look at `family.svg`, which shows it at 48 and 24 in both themes, and at the icon in the Dock. If yours is seen first, it isn't calm enough.
3. An app asks for it by name: `icon` in `src/apps/`.
