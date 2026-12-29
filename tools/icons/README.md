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

- **The mark is a silhouette in ink, in a few parts.** No outlines, no light, no faces.
- **There is one width of air between the parts:** 2 px at 48, and 1.8 at 24. It is one number for all the marks. One edge is drawn, and its neighbour is laid beside it, so the air is the same all the way.
- **A corner begins early and gathers slowly.** So it never looks like a circle set into a square.
- **It weighs the same.** At 48 px every mark covers about a fifth of its tile, so none is seen first. At 24 px it covers more, from a quarter to a third, or it would be too thin to see.
- **It has no colour.** Colour in the Dock would say that somebody is in that app, and the Dock doesn't know that. The day it does, one piece of the mark can carry it.
- **It is one drawing with two sets of numbers.** `big` is for 48 px and all above. `small` is for 24, where a scaled mark would close up. Each file holds both and shows the right one.

## A new icon

1. Draw it in `marks.js`, first the numbers for `big` and then those that differ for `small`, and add its name to `marks`. Lay a part beside another with `gap`, never by eye.
2. Run `draw.js`, and look at `family.svg`, which shows it at 48 and 24 in both themes, and at the icon in the Dock. If yours is seen first, it isn't calm enough.
3. An app asks for it by name: `icon` in `src/apps/`.
