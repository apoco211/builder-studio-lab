#!/usr/bin/env python3
"""빌더스튜디오랩 로고 자산과 공유 이미지(assets/og-image.png), 애플 터치 아이콘을 만든다.

    python3 scripts/make_images.py      (저장소 루트에서 실행)

원본은 확정된 1번 로고(downloads/bsl-logo-1.png). 이 스크립트가 만드는 것:
  assets/logo-mark.png        512px 불투명 다크 타일(헤더·애플터치·파비콘의 원본)
  assets/logo-mark-128.png    128px 헤더용
  assets/logo-mark-128.webp   128px 헤더용(WebP)
  assets/logo-symbol.png      512px 투명 배경 심볼(공유 이미지용)
  assets/favicon-32.png, favicon-64.png, favicon.ico
  assets/apple-touch-icon.png 180px
  assets/og-image.png         1200x630
"""
from PIL import Image, ImageDraw, ImageFont
import numpy as np
import os

FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
SOURCE = "../../downloads/bsl-logo-1.png"   # 확정 로고 원본(저장소 밖)
BG = (4, 9, 37)                              # 원본 로고 배경색


# ── 로고 자산 ──────────────────────────────────────────────────────────────
def symbol_rgba():
    """원본 로고에서 심볼만 투명 배경으로 오려낸다."""
    src = Image.open(SOURCE).convert("RGB")
    a = np.array(src).astype(np.int16)
    dist = np.abs(a - np.array(BG, np.int16)).max(axis=2)
    # 배경 편차는 6 이하, 심볼은 100 이상 → 8~22 구간을 부드럽게 알파로
    alpha = np.clip((dist - 8) / 14.0, 0, 1)
    rgba = np.dstack([a.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    im = Image.fromarray(rgba, "RGBA")
    ys, xs = np.where(alpha > 0.45)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    return im, box


def square_tile(symbol, box, fill_ratio=0.78, size=512):
    """심볼을 정사각 타일 가운데에 fill_ratio 만큼 채워 넣는다(원본 배경 유지)."""
    src = Image.open(SOURCE).convert("RGB")
    x0, y0, x1, y1 = box
    side = max(x1 - x0, y1 - y0) / fill_ratio
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    left, top = cx - side / 2, cy - side / 2
    # 원본 경계를 넘어가면 배경색으로 채운다
    canvas = Image.new("RGB", (int(round(side)), int(round(side))), BG)
    crop = src.crop((int(round(left)), int(round(top)),
                     int(round(left)) + int(round(side)),
                     int(round(top)) + int(round(side))))
    canvas.paste(crop, (0, 0))
    return canvas.resize((size, size), Image.LANCZOS)


def rounded(img, radius_ratio=0.22):
    w, h = img.size
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1],
                                           radius=int(round(min(w, h) * radius_ratio)),
                                           fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


def build_logo_assets():
    symbol, box = symbol_rgba()
    print("symbol bbox", box)

    tile512 = square_tile(symbol, box, 0.86, 512)
    tile512.save("assets/logo-mark.png", optimize=True)

    sym512 = symbol.crop(box)
    sym512.thumbnail((512, 512), Image.LANCZOS)
    sym512.save("assets/logo-symbol.png", optimize=True)

    mark128 = tile512.resize((128, 128), Image.LANCZOS)
    mark128.save("assets/logo-mark-128.png", optimize=True)
    mark128.save("assets/logo-mark-128.webp", quality=92, method=6)

    # 파비콘: 16px 에서도 심볼이 살아 있게 더 꽉 차게, 모서리는 살짝 둥글게
    fav = square_tile(symbol, box, 0.94, 256)
    ico_frames = []
    for s in (16, 32, 48):
        ico_frames.append(rounded(fav.resize((s, s), Image.LANCZOS), 0.18))
    ico_frames[-1].save("assets/favicon.ico", format="ICO",
                        sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico_frames[:-1])
    rounded(fav.resize((32, 32), Image.LANCZOS), 0.18).save("assets/favicon-32.png", optimize=True)
    rounded(fav.resize((64, 64), Image.LANCZOS), 0.18).save("assets/favicon-64.png", optimize=True)

    # 애플 터치 아이콘: iOS 가 모서리를 자르므로 꽉 찬 불투명 정사각형
    square_tile(symbol, box, 0.84, 180).save("assets/apple-touch-icon.png", optimize=True)
    print("logo assets ok")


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


# ── 공유 이미지 ────────────────────────────────────────────────────────────
def build_og():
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

    # 새 심볼(투명 배경)을 기존 아이콘 자리에 배치
    symbol = Image.open("assets/logo-symbol.png").convert("RGBA")
    ratio = symbol.size[0] / symbol.size[1]
    hh = 104
    ww = int(round(hh * ratio))
    sym = symbol.resize((ww, hh), Image.LANCZOS)
    base.paste(sym, (78, 58), sym)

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


if __name__ == "__main__":
    build_logo_assets()
    build_og()
