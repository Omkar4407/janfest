"""Undo the Gemini sparkle watermark on Nano Banana layer exports.

The mark is a white glyph composited 'over' the image with a fixed alpha map. On a layer
whose corner is empty (the left drape) the glyph sits on nothing, so its alpha map can be
read straight off that file; every other layer is then un-composited with the exact
inverse of Porter-Duff 'over'.

usage: python3 -I tools/clean_gemini.py <ref.png> <out_dir> name=src.png [name=src.png ...]
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ref, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
r = np.array(Image.open(ref).convert("RGBA")).astype(float)
H, W = r.shape[:2]
# glyph lives in the bottom-right corner; take the alpha that the empty ref shows there
box = (slice(int(H * .78), int(H * .94)), slice(int(W * .84), int(W * .96)))
wm = np.zeros((H, W))
wm[box] = r[box][..., 3] / 255.0
print("watermark px", int((wm > 0).sum()), "max alpha", round(wm.max(), 3))

for arg in sys.argv[3:]:
    name, src = arg.split("=")
    a = np.array(Image.open(src).convert("RGBA")).astype(float)
    oa = a[..., 3] / 255.0
    m = wm > 0
    # out_a = w + p_a (1 - w);  out_rgb * out_a = 255 w + p_rgb p_a (1 - w)
    pa = np.clip((oa - wm) / np.maximum(1 - wm, 1e-6), 0, 1)
    num = a[..., :3] * oa[..., None] - 255.0 * wm[..., None]
    den = (pa * (1 - wm))[..., None]
    prgb = np.where(den > 1e-3, num / np.maximum(den, 1e-6), 0)
    a[m, :3] = np.clip(prgb[m], 0, 255)
    a[m, 3] = np.round(pa[m] * 255)
    Image.fromarray(a.astype(np.uint8), "RGBA").save(out / f"{name}.png")
    print(name, "done")
