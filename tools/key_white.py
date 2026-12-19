"""Key a plain white background out of a generated illustration.
usage: python3 key_white.py in.png out.png
Background = near-white pixels connected to the border; edges get soft alpha and the white fringe is removed."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
a = np.asarray(im).astype(np.float32)
H, W = a.shape[:2]
mn = a.min(axis=2)
near = Image.fromarray(((mn > 232) * 255).astype(np.uint8)).copy()
for x in range(0, W, 16):                       # flood from every border pixel that is near-white
    for y in (0, H - 1):
        if near.getpixel((x, y)) == 255: ImageDraw.floodfill(near, (x, y), 128)
for y in range(0, H, 16):
    for x in (0, W - 1):
        if near.getpixel((x, y)) == 255: ImageDraw.floodfill(near, (x, y), 128)
bg = np.asarray(near) == 128
# soft alpha in a thin band around the object
band = np.asarray(Image.fromarray((bg * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) > 0
alpha = np.where(bg, 0.0, 1.0)
soft = np.clip((255 - mn) / 40.0, 0, 1)
alpha = np.where(band & ~bg, np.minimum(alpha, np.maximum(soft, 0.0)), alpha)
# Gemini sparkle in the bottom-right corner
alpha[int(H * .78):int(H * .95), int(W * .82):int(W * .97)] = 0
# un-premultiply against white so edges carry no halo
aa = np.maximum(alpha, 1e-3)[..., None]
rgb = np.clip((a - (1 - aa) * 255) / aa, 0, 255)
out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
img = Image.fromarray(out, "RGBA")
box = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
img = img.crop(box)
img.save(dst)
print(dst, img.size, "bbox", box)
