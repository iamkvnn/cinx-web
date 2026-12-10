"""Sky textures the page and the other tools use, besides the photo crops (skycrop.py):

  env        a small graded copy of an equirectangular sky photo: the environment map three.js lights the hero island
             with, and the world island.py and valley.py light their stills with
  milkyway   a painted Milky Way band (no stars; the page's shader draws those), 2048×1400 like the crops
  nightlite  the night sky lite mode shows instead of the shader: gradient, Milky Way, stars, 2048×1400

Blender -b --factory-startup -P skyenv.py -- env <in.jpg> <out.png> [grade json] [width]
Blender -b --factory-startup -P skyenv.py -- milkyway <out.png>
Blender -b --factory-startup -P skyenv.py -- nightlite <milkyway.png> <out.png>

The grade matches skycrop.py's: {"exp", "tint"} in linear light, then {"sat", "con"} on display values.
"""
import json
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]
MODE = argv[0]
W, H, HORIZON = 2048, 1400, 0.87


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[..., :3], w, h


def save(rgb, path):
    h, w = rgb.shape[:2]
    out = bpy.data.images.new("out", w, h)
    out.pixels.foreach_set(np.concatenate([rgb, np.ones((h, w, 1), dtype=np.float32)], axis=2).astype(np.float32).ravel())
    out.filepath_raw = path
    out.file_format = "PNG"
    out.save()


rng = np.random.default_rng(7)


def upsample(g, h, w):
    ys, xs = np.linspace(0, g.shape[0] - 1, h), np.linspace(0, g.shape[1] - 1, w)
    y0, x0 = np.floor(ys).astype(int), np.floor(xs).astype(int)
    y1, x1 = np.minimum(y0 + 1, g.shape[0] - 1), np.minimum(x0 + 1, g.shape[1] - 1)
    fy, fx = (ys - y0)[:, None], (xs - x0)[None, :]
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[y0][:, x0] * (1 - fx) + g[y0][:, x1] * fx) * (1 - fy) + (g[y1][:, x0] * (1 - fx) + g[y1][:, x1] * fx) * fy


def fbm(h, w, base, octaves):
    acc, amp, tot = np.zeros((h, w), dtype=np.float32), 1.0, 0.0
    for o in range(octaves):
        cells = base * 2 ** o
        acc += amp * upsample(rng.random((cells + 1, int(cells * w / h) + 1)).astype(np.float32), h, w)
        tot += amp
        amp *= 0.55
    return acc / tot


if MODE == "env":
    src, out_path = argv[1], argv[2]
    grade = json.loads(argv[3]) if len(argv) > 3 else {}
    width = int(argv[4]) if len(argv) > 4 else 1024
    px, w, h = load(src)
    f = w // width
    small = px[: h // f * f, : w // f * f].reshape(h // f, f, w // f, f, 3).mean(axis=(1, 3))
    lin = np.clip(small, 0, 1) ** 2.2 * grade.get("exp", 1.0) * np.array(grade.get("tint", [1, 1, 1]), dtype=np.float32)
    out = np.clip(lin, 0, 1) ** (1 / 2.2)
    grey = (out @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[..., None]
    out = np.clip(grey + (out - grey) * grade.get("sat", 1.0), 0, 1)
    save(np.clip((out - 0.5) * grade.get("con", 1.0) + 0.5, 0, 1).astype(np.float32), out_path)

elif MODE == "milkyway":
    # rows run bottom-up as Blender saves them: the band runs from high on the left to low on the right, gently bowed
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = xx / W, yy / H
    centre = 0.92 - 0.75 * u - 0.12 * np.sin(u * 3.0)
    warp = (fbm(H, W, 3, 4) - 0.5) * 0.12
    d = (v - centre + warp) / 0.16
    band = np.exp(-d * d)
    lanes = np.clip(1 - np.abs(fbm(H, W, 5, 5) - 0.5) * 6, 0, 1) * np.exp(-((v - centre + warp * 0.6) / 0.05) ** 2)
    glow = band * (0.45 + 0.75 * fbm(H, W, 6, 6)) * (1 - 0.75 * lanes)
    core = np.exp(-((u - 0.28) / 0.22) ** 2) * band
    rgb = np.stack([glow * (0.62 + 0.4 * core), glow * (0.66 + 0.22 * core), glow * (0.92 - 0.1 * core)], axis=2)
    save(np.clip(rgb / max(1e-6, float(np.percentile(rgb, 99.8))), 0, 1).astype(np.float32), argv[1])

elif MODE == "nightlite":
    # the shader's night, still: navy overhead, indigo through the middle, violet low down, a teal line of airglow
    mw, _, _ = load(argv[1])
    mw = mw[::-1]
    v = (np.arange(H, dtype=np.float32) / H)[:, None, None]
    up_s = (HORIZON - v) / HORIZON
    up = np.clip(up_s, 0, 1)
    srgb2lin = lambda c: np.array(c, dtype=np.float32) ** 2.2
    zen, mid, low = srgb2lin([0.05, 0.07, 0.17]), srgb2lin([0.1, 0.12, 0.29]), srgb2lin([0.25, 0.2, 0.36])
    k1 = np.clip(up / 0.32, 0, 1)
    col = low * (1 - k1) + mid * k1
    k2 = np.clip((up - 0.3) / 0.7, 0, 1)
    col = col * (1 - k2) + zen * k2
    col = np.broadcast_to(col, (H, W, 3)).copy()
    col += srgb2lin([0.08, 0.17, 0.19]) * np.exp(-np.abs(up_s - 0.05) * 16)
    col += mw ** 2.2 * 0.11 * np.clip((up - 0.02) / 0.28, 0, 1)
    # stars: many faint, a few bright with a soft halo, fewer near the horizon
    n = 2600
    sx, sy = rng.integers(0, W, n), rng.integers(0, int(H * HORIZON * 0.96), n)
    b = rng.random(n) ** 6
    warm = rng.random(n)
    for x, y, br, wv in zip(sx, sy, b, warm):
        fade = min(1.0, (HORIZON * H - y) / (H * 0.12))
        tint = np.array([0.72 + 0.28 * wv, 0.82 + 0.04 * wv, 1.0 - 0.32 * wv], dtype=np.float32)
        r = 1 if br < 0.5 else 2
        y0, y1, x0, x1 = max(0, y - r), min(H, y + r + 1), max(0, x - r), min(W, x + r + 1)
        col[y0:y1, x0:x1] += tint * (0.05 + 0.9 * br) * fade
        if br > 0.6:
            R = 9
            yy, xx = np.mgrid[max(0, y - R):min(H, y + R + 1), max(0, x - R):min(W, x + R + 1)]
            col[yy, xx] += tint * (0.08 * br * fade) / (1 + ((yy - y) ** 2 + (xx - x) ** 2) * 0.25)[..., None]
    # below the horizon the night only deepens
    under = np.clip((v - HORIZON) / 0.1, 0, 1)
    col = col * (1 - under) + (low * 0.35 + mid * 0.15) * under
    save((np.clip(col, 0, 1) ** (1 / 2.2))[::-1].astype(np.float32), argv[2])
