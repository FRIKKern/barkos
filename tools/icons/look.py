"""What the Dock icons are made of, and the light they stand in. All colours are reflected light, 0 to 1."""
import ctypes

NAMES = ["files", "agility", "sheets", "pictures", "paint", "tasks",
         "bin", "bin-full", "scout", "settings"]   # the order gives each its grain: only add at the end
THEMES = ("light", "dark")
SHADOW = {"light": .14, "dark": .55}      # how dark it is just beside the object


class Look(ctypes.Structure):
    """Must match Look in tracer.c, field for field."""
    _fields_ = [(name, ctypes.c_float * 3 if wide else ctypes.c_float) for name, wide in (
        ("plate", 1), ("plate_shine", 0), ("plate_rough", 0),
        ("edge", 1), ("edge_rough", 0),
        ("cut", 1),
        ("inlay", 1), ("inlay_shine", 0), ("inlay_rough", 0),
        ("second", 1),
        ("glow", 1),
        ("lamp", 0), ("room", 0), ("card", 0),
        ("back", 1),
        ("tray", 0),
        ("lamp_x", 0), ("lamp_y", 0), ("lamp_z", 0), ("lamp_size", 0))]


ALWAYS = dict(plate_shine=.10, plate_rough=.5, edge_rough=.36, inlay_shine=.05, inlay_rough=.5,
              lamp_x=-31, lamp_y=40, lamp_z=40, lamp_size=13, glow=(2.0, 1.5, .88))
BY_THEME = {
    # pale metal, dark inlay
    "light": dict(plate=(.74, .74, .745), edge=.8, cut=.27, inlay=.035, second=.11, back=.42, lamp=15, room=.5, card=4.2, tray=.6),
    # graphite, porcelain inlay
    "dark": dict(plate=(.095, .095, .097), edge=.30, cut=.016, inlay=(.84, .835, .825), second=.30, back=.02, lamp=21, room=.26, card=3, tray=.02),
}
# Where one icon needs to be calmer than the family.
BY_ICON = {
    "agility": dict(glow=(1.62, 1.21, .71)),
    "scout": dict(glow=(1.62, 1.21, .71)),
    "pictures": dict(glow=(1.7, 1.27, .745)),
    ("pictures", "light"): dict(inlay=.075, second=.155, back=.56),
    ("pictures", "dark"): dict(inlay=(.62, .616, .609), second=.25, back=.055),
    ("paint", "light"): dict(inlay=.055, second=.16),
    ("paint", "dark"): dict(inlay=(.80, .795, .785), second=.34),
}


def look_of(name, theme):
    look = Look()
    for part in (ALWAYS, BY_THEME[theme], BY_ICON.get(name, {}), BY_ICON.get((name, theme), {})):
        for key, value in part.items():
            wide = isinstance(getattr(look, key), ctypes.Array)
            setattr(look, key, (ctypes.c_float * 3)(*(value if isinstance(value, tuple) else (value,) * 3)) if wide else value)
    return look
