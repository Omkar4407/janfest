"""Cut a die-cut sticker out of its white background.

The sticker's own white border is the same white as the background, so keying white would eat it.
Instead: find the coloured artwork, fill its holes, grow it by the border width (that ring becomes a
clean white border), feather the edge, and bake a soft drop shadow underneath.

Usage: python3 tools/sticker.py in.(png|jpg) out.webp [max_side]
"""
import sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw


def main(src, dst, max_side=900):
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    H, W = a.shape[:2]
    art = (a.min(axis=2) < 232) | ((a.max(axis=2) - a.min(axis=2)) > 22)   # coloured or dark pixels
    m = Image.fromarray((art * 255).astype(np.uint8))
    m = m.filter(ImageFilter.MedianFilter(5))                                # drop specks and grain
    border = max(3, round(min(W, H) * .022)) | 1
    grown = m.filter(ImageFilter.MaxFilter(border)).filter(ImageFilter.MaxFilter(border))
    # fill holes: flood the outside from the corners, everything not reached is the sticker
    inv = Image.eval(grown, lambda v: 0 if v > 127 else 255).convert("L")
    pad = Image.new("L", (W + 2, H + 2), 255)
    pad.paste(inv, (1, 1))
    ImageDraw.floodfill(pad, (0, 0), 128)
    outside = np.asarray(pad)[1:-1, 1:-1] == 128
    shape = Image.fromarray(((~outside) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    # composite: white border under the artwork, the artwork's own pixels on top
    rgb = np.asarray(im).copy()
    sticker = Image.fromarray(rgb)
    sticker.putalpha(shape)
    # baked shadow, offset down-right
    pad_px = round(min(W, H) * .06)
    out = Image.new("RGBA", (W + pad_px * 2, H + pad_px * 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", out.size, (20, 6, 30, 0))
    sh_a = Image.new("L", out.size, 0)
    sh_a.paste(shape, (pad_px + round(pad_px * .25), pad_px + round(pad_px * .4)))
    sh_a = sh_a.filter(ImageFilter.GaussianBlur(pad_px * .3)).point(lambda v: int(v * .5))
    sh.putalpha(sh_a)
    out.alpha_composite(sh)
    out.alpha_composite(sticker, (pad_px, pad_px))
    bbox = out.getbbox()
    out = out.crop(bbox)
    s = min(1, int(max_side) / max(out.size))
    if s < 1:
        out = out.resize((round(out.width * s), round(out.height * s)), Image.LANCZOS)
    out.save(dst, "WEBP", quality=88, method=6)
    print(dst, out.size)


if __name__ == "__main__":
    main(*sys.argv[1:])
