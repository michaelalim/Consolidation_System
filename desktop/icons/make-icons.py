"""
Builds every app icon from the DepEd logo in this folder.

    python3 desktop/icons/make-icons.py          (needs: pip install pillow)

Source: desktop/icons/deped-logo-source.png. For sharper icons, replace it
with a larger copy of the logo (white background) and run this again.

Writes:
  desktop/icons/icon.png             1024x1024  Mac app + desktop window icon
  desktop/icons/icon.ico             16-256 px  Windows app, installer and shortcut icon
  public/pwa-192x192.png, public/pwa-512x512.png, public/pwa-maskable-512x512.png,
  public/apple-touch-icon.png                   icon when installed from the browser

Fund Statements app (same logo on a teal-framed tile with a "FUNDS" band):
  desktop/icons-funds/icon.png, desktop/icons-funds/icon.ico
  public/funds/pwa-192x192.png, pwa-512x512.png, pwa-maskable-512x512.png, apple-touch-icon.png
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent.parent / "public"
SRC = HERE / "deped-logo-source.png"

def trim(img, threshold=200, pad=0):
    gray = img.convert("L").point(lambda v: 255 if v < threshold else 0)
    box = gray.getbbox()
    l, t, r, b = box
    return img.crop((max(0, l - pad), max(0, t - pad), min(img.width, r + pad), min(img.height, b + pad)))

src = Image.open(SRC).convert("RGBA")
bg = Image.new("RGBA", src.size, (255, 255, 255, 255))
src = Image.alpha_composite(bg, src)
# The source background is off-white; make near-white pixels pure white so no grey box shows on the tile.
_px = src.load()
for _y in range(src.height):
    for _x in range(src.width):
        r, g, b, a = _px[_x, _y]
        if r > 236 and g > 236 and b > 236:
            _px[_x, _y] = (255, 255, 255, 255)

full_logo = trim(src)  # "DepED" + torch + "DEPARTMENT OF EDUCATION"
# Small sizes: keep only the big "DepED" letters and torch; the subtitle line is unreadable below ~64 px.
h = src.height
letters = trim(src.crop((0, 0, src.width, int(h * 0.655))))

def tile(size, logo, radius_ratio=0.18, content_ratio=0.84, full_bleed=False):
    """White rounded tile with the logo centred."""
    scale = 4  # draw large, then shrink for smooth edges
    S = size * scale
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    mask = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(mask)
    if full_bleed:
        d.rectangle((0, 0, S, S), fill=255)
    else:
        inset = int(S * 0.04)
        d.rounded_rectangle((inset, inset, S - inset, S - inset), radius=int(S * radius_ratio), fill=255)
    white = Image.new("RGBA", (S, S), (255, 255, 255, 255))
    canvas.paste(white, (0, 0), mask)
    if not full_bleed:
        # soft outline so the white tile stays visible on light backgrounds
        ring = mask.filter(ImageFilter.MaxFilter(9))
        outline = Image.new("RGBA", (S, S), (15, 39, 68, 70))
        canvas = Image.alpha_composite(Image.composite(outline, Image.new("RGBA", (S, S), (0, 0, 0, 0)), ring), canvas)
    box = int(S * content_ratio)
    lw, lh = logo.size
    k = min(box / lw, box / lh)
    lg = logo.resize((max(1, int(lw * k)), max(1, int(lh * k))), Image.LANCZOS)
    canvas.alpha_composite(lg, ((S - lg.width) // 2, (S - lg.height) // 2))
    return canvas.resize((size, size), Image.LANCZOS)

def icon_for(size):
    return tile(size, letters if size <= 48 else full_logo, content_ratio=0.86 if size <= 48 else 0.82)

big = icon_for(1024)
big.save(HERE / "icon.png")
ico_sizes = [16, 24, 32, 48, 64, 128, 256]
frames = [icon_for(s) for s in ico_sizes]
frames[-1].save(HERE / "icon.ico", format="ICO", sizes=[(s, s) for s in ico_sizes], append_images=frames[:-1])

icon_for(192).save(PUBLIC / "pwa-192x192.png")
icon_for(512).save(PUBLIC / "pwa-512x512.png")
# Maskable: full-bleed white, logo inside the central safe zone
tile(512, full_logo, content_ratio=0.62, full_bleed=True).save(PUBLIC / "pwa-maskable-512x512.png")
tile(180, full_logo, content_ratio=0.80, full_bleed=True).convert("RGB").save(PUBLIC / "apple-touch-icon.png")

# ---------------------------------------------------------------------------
# Fund Statements app: the same white tile and logo inside a teal frame, with a teal
# "FUNDS" band along the bottom on the larger sizes, so the two apps are easy to tell apart.
TEAL = (15, 118, 110, 255)
FUNDS_DIR = HERE.parent / "icons-funds"
FUNDS_PUBLIC = PUBLIC / "funds"
FUNDS_DIR.mkdir(exist_ok=True)
FUNDS_PUBLIC.mkdir(exist_ok=True)

def _font(px):
    for name in ("DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "Arial Bold.ttf", "arialbd.ttf"):
        try:
            return ImageFont.truetype(name, px)
        except OSError:
            continue
    return ImageFont.load_default()

def funds_tile(size, logo, full_bleed=False, content_ratio=0.80, band=True):
    scale = 4
    S = size * scale
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    inset = 0 if full_bleed else int(S * 0.04)
    radius = 0 if full_bleed else int(S * 0.18)
    frame = max(scale * 2, int(S * 0.075))
    # teal tile, then the white inner tile
    d.rounded_rectangle((inset, inset, S - inset, S - inset), radius=radius, fill=TEAL)
    inner = (inset + frame, inset + frame, S - inset - frame, S - inset - frame)
    d.rounded_rectangle(inner, radius=max(0, radius - frame), fill=(255, 255, 255, 255))
    band_h = 0
    if band:
        band_h = int(S * 0.2)
        top = S - inset - frame - band_h
        d.rectangle((inner[0], top, inner[2], S - inset - frame), fill=TEAL)
        # keep the inner tile's rounded bottom corners teal-filled
        d.rounded_rectangle((inner[0], top, inner[2], inner[3]), radius=max(0, radius - frame), fill=TEAL)
        d.rectangle((inner[0], top, inner[2], top + band_h // 2), fill=TEAL)
        font = _font(int(band_h * 0.62))
        text = "FUNDS"
        tb = d.textbbox((0, 0), text, font=font)
        tw_, th_ = tb[2] - tb[0], tb[3] - tb[1]
        d.text(((S - tw_) // 2 - tb[0], top + (band_h - th_) // 2 - tb[1]), text, font=font, fill=(255, 255, 255, 255))
    # logo in the white area above the band
    area_w = inner[2] - inner[0]
    area_h = (inner[3] - inner[1]) - band_h
    box_w, box_h = int(area_w * content_ratio), int(area_h * content_ratio)
    lw, lh = logo.size
    k = min(box_w / lw, box_h / lh)
    lg = logo.resize((max(1, int(lw * k)), max(1, int(lh * k))), Image.LANCZOS)
    canvas.alpha_composite(lg, (inner[0] + (area_w - lg.width) // 2, inner[1] + (area_h - lg.height) // 2))
    return canvas.resize((size, size), Image.LANCZOS)

def funds_icon_for(size):
    # Below 64 px the band text can't be read: just the teal frame round the logo.
    if size <= 48:
        return funds_tile(size, letters, content_ratio=0.9, band=False)
    return funds_tile(size, full_logo)

funds_icon_for(1024).save(FUNDS_DIR / "icon.png")
f_frames = [funds_icon_for(s) for s in ico_sizes]
f_frames[-1].save(FUNDS_DIR / "icon.ico", format="ICO", sizes=[(s, s) for s in ico_sizes], append_images=f_frames[:-1])
funds_icon_for(192).save(FUNDS_PUBLIC / "pwa-192x192.png")
funds_icon_for(512).save(FUNDS_PUBLIC / "pwa-512x512.png")
funds_tile(512, full_logo, full_bleed=True, content_ratio=0.62).save(FUNDS_PUBLIC / "pwa-maskable-512x512.png")
funds_tile(180, full_logo, full_bleed=True).convert("RGB").save(FUNDS_PUBLIC / "apple-touch-icon.png")

print("icons written")
