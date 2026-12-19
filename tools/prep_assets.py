"""Build the web layers for the IMG landing page from the source art.

Source art lives in /var/tmp/img-art-src (symlinked as ~/img-website/art-src):
  canva/     layers pulled from the IMG Canva board (stage, musicians, light rigs, lotus orb)
  old-site/  originals from indianmusicgroup.com (lotus line art, logos, event photos)
  gemini/    Nano Banana 3 outputs (split curtains etc.), when present
Run: python3 -I tools/prep_assets.py   (from the site folder)
"""
from pathlib import Path
import shutil
from PIL import Image, ImageFilter

SITE = Path(__file__).resolve().parent.parent
SRC = Path("/var/tmp/img-art-src")
OUT = SITE / "assets/layers"
PH = SITE / "assets/photos"
OUT.mkdir(parents=True, exist_ok=True)
PH.mkdir(parents=True, exist_ok=True)


def save(im, name, q=86, folder=OUT):
    p = folder / name
    im.save(p, "WEBP", quality=q, method=6)
    print(f"{p.relative_to(SITE)}  {im.size[0]}x{im.size[1]}  {p.stat().st_size // 1024} KB")


def fit_h(im, h):
    return im if im.height <= h else im.resize((round(im.width * h / im.height), h), Image.LANCZOS)


def fit_w(im, w):
    return im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def trim(im):
    return im.crop(im.getchannel("A").getbbox())


c = SRC / "canva"

# stage plate (curtains + floor), used until/unless the Gemini split replaces it
save(Image.open(c / "layer-00-1600x1129.jpg").convert("RGB"), "stage.webp", q=84)

# musicians, cut-outs at ~2x their largest display height
musicians = {
    "m-tabla": "layer-02-628x800.png",
    "m-vocal": "layer-05-756x800.png",
    "m-sitar": "layer-01-646x800.webp",
    "m-esraj": "layer-09-2292x2400.png",
}
for name, f in musicians.items():
    save(fit_h(trim(Image.open(c / f).convert("RGBA")), 760), f"{name}.webp", q=88)
shutil.copy(c / "layer-03-454x564.svg", OUT / "m-flute.svg")

# lotus orb (IMG lotus + signature on water); the circle is cut in CSS
save(fit_w(Image.open(c / "layer-07-1254x1254.png").convert("RGB"), 900), "orb.webp", q=84)

# light fixtures: crop each lamp head off the rigs; beams are drawn in SVG
gold = Image.open(c / "layer-08-2400x1658.png").convert("RGBA")
for i, (x0, x1) in enumerate([(75, 178), (608, 711), (1128, 1191), (1687, 1790), (2220, 2323)]):
    save(trim(gold.crop((x0 - 14, 0, x1 + 14, 178))), f"fx-gold-{i}.webp", q=90)
cyan = Image.open(c / "layer-06-2379x2400.png").convert("RGBA")
for i, (x0, x1) in enumerate([(0, 129), (768, 893), (1459, 1584), (2250, 2378)]):
    save(trim(cyan.crop((max(0, x0 - 14), 0, min(cyan.width, x1 + 14), 372))), f"fx-cyan-{i}.webp", q=90)

o = SRC / "old-site"
# hand-drawn lotus cluster from the old homepage
save(fit_w(trim(Image.open(o / "lotus-art.png").convert("RGBA")), 1100), "lotus-line.webp", q=88)
# white signature logo, for the loader trace and the footer
save(fit_w(trim(Image.open(o / "img-white-logo.png").convert("RGBA")), 1200), "logo-white.webp", q=90)
# jaali tile texture from the old site (Unsplash photo), toned down later in CSS
save(fit_w(Image.open(o / "tile-pattern-photo.png").convert("RGB"), 1400), "jaali.webp", q=70)

# event photos
photos = {
    "janfest-kishori": "janfest-kishori-amonkar.jpg",
    "janfest-crowd": "janfest-dsc6333.jpg",
    "birthday-1": "birthday-1.png",
    "birthday-2": "birthday-2.png",
    "swar-rhythm": "swar-rhythm.jpg",
    "malhaar": "malhaar.jpg",
    "baithak-1": "baithak-1.jpg",
    "baithak-2": "baithak-2.jpg",
}
for name, f in photos.items():
    save(fit_w(Image.open(o / f).convert("RGB"), 1400), f"{name}.webp", q=78, folder=PH)

# Gemini outputs (optional): any RGBA png in gemini/web/ is copied over as webp
g = SRC / "gemini" / "web"
if g.exists():
    for f in sorted(g.glob("*.png")):
        im = Image.open(f)
        save(fit_w(im.convert("RGBA" if "A" in im.mode else "RGB"), 1920), f.stem + ".webp", q=86)
