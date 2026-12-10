#!/usr/bin/env python3
"""빌더스튜디오랩 공유 이미지(assets/og-image.png)와 애플 터치 아이콘을 만든다.

    python3 scripts/make_images.py      (저장소 루트에서 실행)
"""
from PIL import Image, ImageDraw, ImageFont
import numpy as np

FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"


def gradient(size, top, bottom):
    w, h = size
    y = np.linspace(0, 1, h)[:, None]
    x = np.linspace(0, 1, w)[None, :]
    t = (y * 0.75 + x * 0.25).clip(0, 1)
    arr = (np.array(top, float)[None, None, :] * (1 - t)[..., None]
           + np.array(bottom, float)[None, None, :] * t[..., None])
    return Image.fromarray(arr.astype("uint8"), "RGB")


def glow(img, cx, cy, radius, color, alpha=110):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 26
    for i in range(steps, 0, -1):
        r = radius * i / steps
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (int(alpha * (1 - i / steps) ** 1.7),))
    return Image.alpha_composite(img.convert("RGBA"), layer)


def text(d, xy, s, size, fill, bold=0, anchor="la"):
    f = ImageFont.truetype(FONT, size)
    d.text(xy, s, font=f, fill=fill, anchor=anchor, stroke_width=bold, stroke_fill=fill)


# ── 1. 애플 터치 아이콘 ────────────────────────────────────────────────────
S = 180
icon = gradient((S, S), (123, 107, 255), (34, 211, 238)).convert("RGBA")
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=40, fill=255)
icon.putalpha(mask)
ImageDraw.Draw(icon).text((S / 2, S / 2 - 6), "B",
                          font=ImageFont.truetype(FONT, 112), fill=(255, 255, 255),
                          anchor="mm", stroke_width=1, stroke_fill=(255, 255, 255))
icon.save("assets/apple-touch-icon.png", optimize=True)
print("apple-touch-icon.png", icon.size)

# ── 2. 공유 이미지 ────────────────────────────────────────────────────────
W, H = 1200, 630
base = gradient((W, H), (11, 16, 32), (18, 32, 58)).convert("RGBA")
base = glow(base, 130, 60, 420, (76, 60, 240), 120)
base = glow(base, 1080, 520, 380, (15, 143, 181), 95)

grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(grid)
for x in range(0, W, 64):
    gd.line([(x, 0), (x, H)], fill=(255, 255, 255, 12))
for y in range(0, H, 64):
    gd.line([(0, y), (W, y)], fill=(255, 255, 255, 12))
base = Image.alpha_composite(base, grid)
d = ImageDraw.Draw(base)

base.paste(icon.resize((76, 76), Image.LANCZOS), (80, 72), icon.resize((76, 76), Image.LANCZOS))
text(d, (172, 88), "빌더스튜디오랩", 30, (255, 255, 255), bold=1)
text(d, (172, 128), "BUILDER STUDIO LAB", 17, (168, 176, 200))

text(d, (80, 212), "아이디어를,", 66, (255, 255, 255), bold=1)
text(d, (80, 294), "폰에서 바로 쓰는 앱으로.", 66, (255, 255, 255), bold=1)
text(d, (82, 400), "맞춤 작업계획서 + 선 시연 후 결제 · 코드·권한 100% 이관", 29, (196, 206, 232))

x = 80
f = ImageFont.truetype(FONT, 24)
chips_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
cd = ImageDraw.Draw(chips_layer)
for c in ["3일 납기부터", "서버 유지비 0원", "오픈 1+1 혜택"]:
    tw = d.textlength(c, font=f)
    cd.rounded_rectangle([x, 476, x + tw + 40, 528], radius=26,
                         fill=(255, 255, 255, 22), outline=(255, 255, 255, 85), width=1)
    d.text((x + 20, 502), c, font=f, fill=(236, 241, 255), anchor="lm")
    x += tw + 58
base = Image.alpha_composite(base, chips_layer)
d = ImageDraw.Draw(base)

line_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(line_layer).line([(80, 578), (W - 80, 578)], fill=(255, 255, 255, 34), width=1)
base = Image.alpha_composite(base, line_layer)
d = ImageDraw.Draw(base)
text(d, (80, 590), "apoco211.github.io/builder-studio-lab", 20, (150, 160, 190))

base.convert("RGB").save("assets/og-image.png", optimize=True)
print("og-image.png", base.size)
