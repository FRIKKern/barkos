# The Dock icons

![The whole family](family.png)

Small objects of metal and porcelain, drawn as numbers and lit by one lamp up to the left.
Turn a number, render, and the whole family follows.

```
python tools/icons/render.py src/icons/dock                          all, 192 px, about 3½ minutes
python tools/icons/render.py src/icons/dock/large --size 512 --rays 600
python tools/icons/render.py tmp/try sheets bin --rays 60            a quick look, a second or two
```

It needs Python with numpy and Pillow, and a C compiler (`clang`). Nothing of this runs in BarkOS itself.

| File | What you change there |
|---|---|
| `shapes.h` | The drawings. Measures the family shares stand at the top |
| `look.py` | Colours, the lamp, the shadow, and where one icon is calmer than the others |
| `render.py` | Size, transparency, how the shadow ends |
| `tracer.c` | The light itself. You will hardly need it |

## What makes them one family

**Sheets is the yardstick.** One flat plate, thin cuts, one inlay, an edge that is only a hairline of light.

- One unit is one Dock pixel. A round plate is 41 across, a square one 38, a wide one 42 × 34, a tall one 32 × 41.
- The plate is 6 high with a 0.7 bevel. Cuts are 1.5 wide and 1.6 deep. The inlay stands 1.6 above the plate.
- The inlay is dark in light and pale in dark. It is what you came for: the file, the cell, the tick.
- One warm light at most, small, and only where something is alive.
- Never glossy, coloured or cute. No faces.

## A new icon

1. Write it as a function in `shapes.h`.
2. Add its name **last** in `NAMES` in `look.py`; the order gives each icon its grain. A `-` in the name is a `_` in `shapes.h`.
3. Draw three small versions with `--rays 60` before you choose. Look at them at 48 px, in the row, in both themes. If yours is seen first, it isn't calm enough.

Show them at 48 px and at full strength; faded metal looks dirty.

Known: straight down along an inner wall a few rays get lost, so a thin line there is slightly see-through. It shows only on a background far from the tray's colour. More steps in `meet` in `tracer.c` cures it, but then the approved six must be rendered again and looked at.
