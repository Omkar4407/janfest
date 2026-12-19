"""Light and depth layers for the stage, rendered once so the page never blurs or masks live.

  fx-lamp.webp       the straight Canva fixture with its baked beam keyed out (the old crops cut
                     that beam off square at 178 px); the page rotates it to aim at each musician
  fx-beam.webp       one volumetric cone, apex at the top, fading out along its length
  fx-flare.webp      the hot spot on a lit lens
  orb-portal.webp    the lotus orb with a soft hole and a gold rim at its centre, for the dive
  *-soft.webp        half-size blurred copies of the big set pieces, crossfaded for depth of field

Run: python3 tools/prep_fx.py   (from the site folder; needs numpy from the user site, so no -I)
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

SITE = Path(__file__).resolve().parent.parent
SRC = Path("/var/tmp/img-art-src")
OUT = SITE / "assets/layers"


def save(im, name, q=86, lossless=False):
    p = OUT / name
    im.save(p, "WEBP", quality=q, method=6, lossless=lossless)
    print(f"{p.relative_to(SITE)}  {im.size[0]}x{im.size[1]}  {p.stat().st_size // 1024} KB")


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ---- the lamp: keep only the opaque body, warm the lip the old glow had turned olive
gold = Image.open(SRC / "canva/layer-08-2400x1658.png").convert("RGBA")
a = np.array(gold.crop((1108, 0, 1211, 200))).astype(float)
a[..., 3] = np.clip((a[..., 3] - 215) / 40, 0, 1) * 255
lens = (a[..., 0] > 235) & (a[..., 1] > 235) & (a[..., 2] > 235)
ys = np.arange(a.shape[0])[:, None] * np.ones((1, a.shape[1]))
lip = (ys > 118) & ~lens & (a[..., 3] > 0)
a[lip, 0] = a[lip, 0] * .45 + 40
a[lip, 1] = a[lip, 1] * .28 + 18
a[lip, 2] = a[lip, 2] * .2 + 12
lamp = Image.fromarray(a.astype("uint8"))
lamp = lamp.crop(lamp.getchannel("A").getbbox())
save(lamp, "fx-lamp.webp", q=92)
L = np.array(lamp)
ly, lx = np.nonzero((L[..., 0] > 235) & (L[..., 1] > 235) & (L[..., 2] > 235) & (L[..., 3] > 200))
print(f"  lamp {lamp.size}, lens centre ({lx.mean() / lamp.width:.3f}, {ly.mean() / lamp.height:.3f}), "
      f"lens width {(lx.max() - lx.min() + 1) / lamp.width:.3f}")

# ---- the beam: a cone whose top edge is APEX of its full width, bright core, soft sides, long falloff
W, H, APEX = 256, 1024, .3
y, x = np.mgrid[0:H, 0:W].astype(float)
v = y / (H - 1)
half = (APEX + (1 - APEX) * v) * W / 2
u = np.abs(x - W / 2) / half
across = np.clip(1 - u * u, 0, 1) ** 1.6 + .55 * np.exp(-(u / .22) ** 2)
along = (1 - v) ** .6 * (1 - .3 * v) * smooth(0, .02, v)     # reaches the musician (was (1-v)^1.35: gone by the chest)
I = np.clip(across * along / 1.3, 0, 1)
beam = np.zeros((H, W, 4))
beam[..., 0], beam[..., 1], beam[..., 2] = 255, 236, 186     # warm white; the page tints it
beam[..., 3] = I * 255
save(Image.fromarray(beam.astype("uint8")).resize((128, 512), Image.LANCZOS), "fx-beam.webp", q=90)

# ---- the lens flare
S = 128
y, x = np.mgrid[0:S, 0:S].astype(float)
r = np.hypot(x - S / 2, (y - S / 2) * 1.6) / (S / 2)
f = np.clip(np.exp(-(r / .2) ** 2) + .45 * np.exp(-(r / .55) ** 2), 0, 1)
fl = np.zeros((S, S, 4))
fl[..., 0], fl[..., 1], fl[..., 2] = 255, 244, 214
fl[..., 3] = f * 255
save(Image.fromarray(fl.astype("uint8")), "fx-flare.webp", q=90)

# ---- the orb with a portal at its centre (the page scales this one layer; it never re-masks)
orb = Image.open(OUT / "orb.webp").convert("RGB")
o = np.array(orb).astype(float)
n = o.shape[0]
y, x = np.mgrid[0:n, 0:n].astype(float)
r = np.hypot(x - n / 2 + .5, y - n / 2 + .5) / (n / 2)            # 0 centre .. 1 edge
alpha = (1 - smooth(.985, 1.0, r)) * smooth(.035, .07, r)
rim = np.exp(-((r - .072) / .022) ** 2)                          # gold light along the hole's lip
o[..., 0] = np.clip(o[..., 0] + rim * 255, 0, 255)
o[..., 1] = np.clip(o[..., 1] + rim * 205, 0, 255)
o[..., 2] = np.clip(o[..., 2] + rim * 110, 0, 255)
portal = Image.fromarray(np.dstack([o, alpha * 255]).astype("uint8")).filter(ImageFilter.GaussianBlur(1.2))
save(portal, "orb-portal.webp", q=84)

# ---- soft copies for the rack focus (half size: they are blurred anyway)
for name in ["drape-left", "drape-right", "valance"]:
    im = Image.open(OUT / f"{name}.webp").convert("RGBA")
    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    # blur premultiplied so the transparent edges don't bleed dark fringes
    arr = np.array(im).astype(float)
    al = arr[..., 3:4] / 255
    pm = Image.fromarray(np.dstack([arr[..., :3] * al, arr[..., 3:4]]).astype("uint8")).filter(ImageFilter.GaussianBlur(5))
    b = np.array(pm).astype(float)
    al2 = np.maximum(b[..., 3:4] / 255, 1e-3)
    out = np.dstack([np.clip(b[..., :3] / al2, 0, 255), b[..., 3:4]])
    save(Image.fromarray(out.astype("uint8")), f"{name}-soft.webp", q=80)

# ---- crop the set pieces to their content so each composited layer is only as big as what it shows
# (the Gemini splits are full 1179x832 canvases, mostly transparent). Rects are in canvas px.
CROPS = {"drape-left": (0, 0, 272, 762), "drape-right": (868, 0, 1179, 760), "valance": (0, 0, 1179, 362), "floor": (0, 690, 1179, 832)}
for name, (x0, y0, x1, y1) in CROPS.items():
    save(Image.open(OUT / f"{name}.webp").convert("RGBA").crop((x0, y0, x1, y1)), f"{name}-c.webp", q=86)
    soft = OUT / f"{name}-soft.webp"
    if soft.exists():
        save(Image.open(soft).convert("RGBA").crop((x0 // 2, y0 // 2, (x1 + 1) // 2, (y1 + 1) // 2)), f"{name}-soft.webp", q=80)
    print(f"  {name}: left {x0 / 11.79:.2f}%  top {y0 / 8.32:.2f}%  width {(x1 - x0) / 11.79:.2f}%  height {(y1 - y0) / 8.32:.2f}%")

# ---- hero foreground plants with their depth-of-field blur and drop shadow baked in. The page used
# CSS filters for these; on a composited layer each filter is its own GPU render pass every frame,
# which an integrated GPU (UHD 620) cannot afford while the stage is moving. ~0.4 CSS px per image px.
PAD = (70, 70, 70, 100)                                           # left, top, right, bottom
for name in ["leaf-big", "lotus-a", "leaf-small", "lotus-b"]:
    im = Image.open(OUT / f"{name}.webp").convert("RGBA")
    w, h = im.size
    W, H = w + PAD[0] + PAD[2], h + PAD[1] + PAD[3]
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(im, (PAD[0], PAD[1]))
    arr = np.array(canvas).astype(float)
    al = arr[..., 3:4] / 255
    pm = Image.fromarray(np.dstack([arr[..., :3] * al, arr[..., 3:4]]).astype("uint8")).filter(ImageFilter.GaussianBlur(6))
    b = np.array(pm).astype(float)
    pa = b[..., 3:4] / 255                                        # blurred plant alpha, premultiplied colour in b[..., :3]
    sh = Image.fromarray(b[..., 3].astype("uint8")).filter(ImageFilter.GaussianBlur(22))
    sa = np.zeros((H, W, 1))
    sa[25:, :, 0] = np.array(sh).astype(float)[:-25, :] / 255 * .6
    out_a = pa + sa * (1 - pa)                                    # plant over shadow (shadow colour is black)
    rgb = b[..., :3] / np.maximum(out_a, 1e-3)
    out = np.dstack([np.clip(rgb, 0, 255), out_a * 255])
    save(Image.fromarray(out.astype("uint8")), f"fg-{name}.webp", q=82)
    print(f"  fg-{name}: width x{W / w:.4f}  translate {-PAD[0] / W * 100:.2f}% {PAD[3] / H * 100:.2f}%  origin 50% {(PAD[1] + h) / H * 100:.2f}%")


def bake(name, out, fade=None, shadow=None, pad=(0, 0, 0, 0), q=84):
    """Copy a layer with a bottom fade (y0..y1 as shares of its height) and a drop shadow
    (dy, sigma, alpha in image px) baked in, padded by (l, t, r, b). Returns the CSS numbers."""
    im = Image.open(OUT / f"{name}.webp").convert("RGBA")
    w, h = im.size
    W, H = w + pad[0] + pad[2], h + pad[1] + pad[3]
    a = np.zeros((H, W, 4))
    a[pad[1]:pad[1] + h, pad[0]:pad[0] + w] = np.array(im).astype(float)
    if fade:
        yy = (np.arange(H) - pad[1]) / h
        a[..., 3] *= (1 - smooth(fade[0], fade[1], yy))[:, None]
    pa = a[..., 3:4] / 255
    rgb = a[..., :3]
    if shadow:
        dy, sig, alpha = shadow
        sh = np.array(Image.fromarray(a[..., 3].astype("uint8")).filter(ImageFilter.GaussianBlur(sig))).astype(float) / 255
        sa = np.zeros((H, W, 1))
        sa[dy:, :, 0] = sh[:-dy, :] * alpha
        out_a = pa + sa * (1 - pa)
        rgb = rgb * pa / np.maximum(out_a, 1e-3)
        pa = out_a
    save(Image.fromarray(np.dstack([np.clip(rgb, 0, 255), pa * 255]).astype("uint8")), out, q=q)
    print(f"  {out}: --k {W / w:.4f}  x {pad[0] / W * 100:.2f}%  top {pad[1] / H * 100:.2f}%  bottom {pad[3] / H * 100:.2f}%")


# ---- About plants: the stems fade into the waterline in the image itself (no CSS mask, so the
# rising plants are plain composited layers)
for name in ["leaf-big", "leaf-small", "lotus-a", "lotus-b"]:
    bake(name, f"al-{name}.webp", fade=(.68, .97))

# ---- Janfest arch lotuses: stem fade and shadow baked
bake("lotus-a", "arch-lotus-a.webp", fade=(.55, .92), shadow=(27, 18, .45), pad=(50, 50, 50, 50))
bake("lotus-b", "arch-lotus-b.webp", fade=(.55, .92), shadow=(27, 18, .45), pad=(50, 50, 50, 50))
