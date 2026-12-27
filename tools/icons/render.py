"""Renders the Dock icons. See README.md.

    python render.py OUT --size 192 --rays 1500 [names...]
"""
import argparse, ctypes, math, os, subprocess, tempfile, threading
import numpy as np
from PIL import Image
from look import NAMES, THEMES, SHADOW, Look, look_of

HERE = os.path.dirname(os.path.abspath(__file__))
WIDTH = 51.2        # how many units the picture shows: 48 for the icon and room for its shadow
SHADOW_REACH = 10 / 192   # of the picture's width


def build():
    """Compile the tracer with every icon in NAMES. Nothing is left behind."""
    icons = " ".join(f"ICON({name.replace('-', '_')},{i})" for i, name in enumerate(NAMES))
    with tempfile.TemporaryDirectory() as folder:
        lib = os.path.join(folder, "tracer.so")
        subprocess.run(["clang", "-O3", "-ffast-math", "-mcpu=native", "-shared", "-fPIC", f"-DICONS={icons}",
                        os.path.join(HERE, "tracer.c"), "-o", lib, "-lm"], check=True)
        return ctypes.CDLL(lib).render


def trace(tracer, name, theme, size, rays, threads=4):
    picture = np.zeros((size, size, 5), np.float32)
    look = look_of(name, theme)
    def work(first):
        tracer(picture.ctypes.data_as(ctypes.c_void_p), size, first, threads, rays, NAMES.index(name),
               ctypes.c_float(WIDTH), ctypes.byref(look))
    crew = [threading.Thread(target=work, args=(i,)) for i in range(threads)]
    for t in crew: t.start()
    for t in crew: t.join()
    return picture


def fade(cover):
    """1 beside the object, 0 at SHADOW_REACH from it, and no step on the way."""
    size = len(cover); reach = SHADOW_REACH * size; n = int(reach) + 1
    away = np.full((size, size), 1e9, np.float32); wide = np.pad(cover, n)
    for y in range(-n, n + 1):
        for x in range(-n, n + 1):
            step = math.hypot(x, y)
            if step > reach + 1: continue
            near = wide[n + y:n + y + size, n + x:n + x + size]
            away = np.minimum(away, np.where(near > .02, step + .5 - near, 1e9))
    left = np.clip(1 - np.maximum(away, 0) / reach, 0, 1)
    return left * left * (3 - 2 * left) * left


def develop(picture, theme):
    """From light to a picture: a soft shoulder, sRGB, and the shadow kept as transparency."""
    cover = picture[..., 3:4]
    light = picture[..., :3] / np.maximum(cover, 1e-4)
    light = 1 - np.exp(-light * (.86 + .55 * light))
    srgb = np.where(light <= .0031308, 12.92 * light, 1.055 * np.power(np.maximum(light, 1e-6), 1 / 2.4) - .055)
    shadow = picture[..., 4:5] * fade(picture[..., 3])[..., None] * SHADOW[theme]
    alpha = cover + shadow
    pixels = np.concatenate([srgb * cover / np.maximum(alpha, 1e-4), alpha], 2)
    return Image.fromarray((np.clip(pixels, 0, 1) * 255 + .5).astype(np.uint8), "RGBA")


if __name__ == "__main__":
    ask = argparse.ArgumentParser(description=__doc__)
    ask.add_argument("out"); ask.add_argument("names", nargs="*", default=NAMES)
    ask.add_argument("--size", type=int, default=192); ask.add_argument("--rays", type=int, default=1500)
    ask.add_argument("--theme", choices=THEMES, action="append")
    given = ask.parse_args(); tracer = build()
    os.makedirs(given.out, exist_ok=True)
    for name in given.names:
        for theme in given.theme or THEMES:
            develop(trace(tracer, name, theme, given.size, given.rays), theme).save(
                os.path.join(given.out, f"{name}-{theme}.png"), optimize=True)
            print(name, theme, flush=True)
