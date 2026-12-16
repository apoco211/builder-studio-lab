#!/usr/bin/env python3
"""빌더스튜디오랩 — 사장님용 무료 전자책 PDF 생성기

《앱·웹 외주 맡기기 전, 견적 손해 안 보는 7가지 실전 체크리스트》 (A4 6쪽)

사용:
    python3 scripts/make_ebook.py                    # assets/ebook-client-checklist.pdf 생성
    python3 scripts/make_ebook.py --out /tmp/x.pdf   # 경로 지정

한글 폰트는 Pretendard(가변 폰트)를 정적 굵기로 잘라 씁니다.
  --font  기본값: ~/.fonts/PretendardVariable.ttf  (또는 ./.fonts/PretendardVariable.ttf)
없으면 시스템의 다른 한글 TTF를 --font 로 넘기세요.
"""
import argparse
import os
from pathlib import Path

from reportlab.lib.colors import HexColor, Color
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

W, H = A4
M = 46.0
CW = W - 2 * M

INK = HexColor("#0B1020")
INK2 = HexColor("#141B3D")
SUB = HexColor("#5C6479")
MUTED = HexColor("#8B93AA")
LINE = HexColor("#E5E8F2")
PAPER = HexColor("#F5F6FB")
BRAND = HexColor("#6D5EFC")
BRAND_D = HexColor("#4B3CF0")
CYAN = HexColor("#22D3EE")
MINT = HexColor("#0B8A55")
RED = HexColor("#E0426A")
AMBER = HexColor("#F5A524")
WHITE = HexColor("#FFFFFF")
SOFT = HexColor("#EFEAFF")

SITE = "apoco211.github.io/builder-studio-lab"
EBOOK_TITLE = "앱·웹 외주 맡기기 전, 견적 손해 안 보는 7가지 실전 체크리스트"

FONTS = {400: "PT400", 600: "PT600", 800: "PT800"}


# ── 폰트 ────────────────────────────────────────────────────────────────
def build_fonts(font_path: Path, workdir: Path):
    from fontTools.ttLib import TTFont as FTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    workdir.mkdir(parents=True, exist_ok=True)
    paths = {}
    for weight, name in FONTS.items():
        f = FTFont(str(font_path))
        if "fvar" in f:
            inst = instantiateVariableFont(f, {"wght": weight}, updateFontNames=True)
        else:
            inst = f
        out = workdir / f"{name}.ttf"
        inst.save(str(out))
        paths[weight] = out
    for weight, name in FONTS.items():
        pdfmetrics.registerFont(TTFont(name, str(paths[weight])))
    pdfmetrics.registerFontFamily("PT400", normal="PT400", bold="PT800",
                                  italic="PT400", boldItalic="PT800")
    pdfmetrics.registerFontFamily("PT600", normal="PT600", bold="PT800",
                                  italic="PT600", boldItalic="PT800")


# ── 그리기 도우미 ────────────────────────────────────────────────────────
def para(c, text, x, y_top, w, size=10, weight=400, color=SUB,
         leading=None, align=TA_LEFT):
    """문단을 (x, y_top)에서 아래로 그립니다. 실제 높이를 돌려줍니다."""
    st = ParagraphStyle(
        "p", fontName=FONTS[weight], fontSize=size,
        leading=leading or size * 1.55, textColor=color,
        alignment=align, wordWrap="CJK", splitLongWords=1, spaceAfter=0,
    )
    p = Paragraph(text, st)
    _, h = p.wrapOn(c, w, 4000)
    p.drawOn(c, x, y_top - h)
    return h


def text_width(text, size, weight=400):
    return pdfmetrics.stringWidth(text, FONTS[weight], size)


def rounded(c, x, y, w, h, r=10, fill=None, stroke=None, lw=0.8):
    if fill is not None:
        c.setFillColor(fill)
    if stroke is not None:
        c.setStrokeColor(stroke)
        c.setLineWidth(lw)
    c.roundRect(x, y, w, h, r, stroke=1 if stroke is not None else 0,
                fill=1 if fill is not None else 0)


def clip_round(c, x, y, w, h, r=12):
    """둥근 사각형 안으로 이후 그리기를 잘라 냅니다(with c.saveState())."""
    c.saveState()
    p = c.beginPath()
    p.roundRect(x, y, w, h, r)
    c.clipPath(p, stroke=0, fill=0)


def hline(c, x1, x2, y, color=LINE, lw=0.7):
    c.setStrokeColor(color)
    c.setLineWidth(lw)
    c.line(x1, y, x2, y)


def pill(c, label, x, y, size=8, weight=600, fg=BRAND_D, bg=None, pad=7, h=None):
    """작은 알약 라벨. (x, y)는 왼쪽 아래 기준. 폭을 돌려줍니다."""
    h = h or size + 9
    w = text_width(label, size, weight) + pad * 2
    if bg is not None:
        rounded(c, x, y, w, h, h / 2, fill=bg, stroke=None)
    c.setFillColor(fg)
    c.setFont(FONTS[weight], size)
    c.drawString(x + pad, y + (h - size) / 2 + 1.2, label)
    return w


def kicker(c, text, x, y, color=BRAND_D, size=8.5, tracking=1.6):
    """자간을 넓힌 작은 제목."""
    c.setFillColor(color)
    c.setFont(FONTS[800], size)
    cx = x
    for ch in text:
        c.drawString(cx, y, ch)
        cx += text_width(ch, size, 800) + tracking


def brand_line(c, dark=False):
    c.setFillColor(HexColor("#A8B0C8") if dark else MUTED)
    c.setFont(FONTS[600], 8)
    c.drawString(M, H - 30, "빌더스튜디오랩 · Builder Studio Lab")
    c.setFont(FONTS[400], 8)
    c.drawRightString(W - M, H - 30, "무료 전자책 · 견적 손해 안 보는 7가지 체크리스트")
    hline(c, M, W - M, H - 40, LINE, 0.7)


def footer(c, page, total):
    hline(c, M, W - M, 46, LINE, 0.7)
    c.setFillColor(MUTED)
    c.setFont(FONTS[400], 8)
    c.drawString(M, 34, SITE)
    c.setFont(FONTS[600], 8)
    c.drawRightString(W - M, 34, f"{page} / {total}")


def page_head(c, page, total, no, label, title, lead=None):
    c.setFillColor(WHITE)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    brand_line(c)
    # 번호 칩
    chip = f"{no:02d}"
    w = text_width(chip, 10, 800) + 16
    rounded(c, M, H - 82, w, 19, 6, fill=SOFT, stroke=None)
    c.setFillColor(BRAND_D)
    c.setFont(FONTS[800], 10)
    c.drawString(M + 8, H - 77.5, chip)
    kicker(c, label, M + w + 10, H - 77, BRAND_D, 8.5, 1.4)

    y = H - 112
    h = para(c, title, M, y, CW, 21, 800, INK, leading=28)
    y -= h
    if lead:
        y -= 8
        y -= para(c, lead, M, y, CW - 20, 10, 400, SUB, leading=16.5)
    y -= 16
    return y


def card(c, x, y, w, h, fill=PAPER, stroke=LINE, r=12):
    rounded(c, x, y, w, h, r, fill=fill, stroke=stroke)
    c.setFillColor(INK)


def check_row(c, x, y, w, n, title, note, num_color=BRAND_D):
    """체크리스트 한 줄: 번호 + 제목 + 설명."""
    d = 17
    c.setFillColor(num_color)
    c.circle(x + d / 2, y - d / 2 + 3, d / 2, stroke=0, fill=1)
    c.setFillColor(WHITE)
    c.setFont(FONTS[800], 8.5)
    c.drawCentredString(x + d / 2, y - d / 2 + 0.5, str(n))
    h1 = para(c, title, x + d + 9, y + 3, w - d - 9, 9.8, 800, INK, leading=14)
    h2 = para(c, note, x + d + 9, y + 3 - h1 - 2, w - d - 9, 8.6, 400, SUB, leading=13.2)
    return h1 + h2 + 8


# ── 1쪽 · 표지 ──────────────────────────────────────────────────────────
def page_cover(c, total, logo_path):
    c.setFillColor(INK)
    c.rect(0, 0, W, H, fill=1, stroke=0)

    # 은은한 원형 광
    c.saveState()
    for cx, cy, r, col, a in ((W + 40, H - 60, 260, BRAND, 0.16),
                              (-60, 210, 220, CYAN, 0.10),
                              (W - 120, 260, 180, BRAND, 0.10)):
        c.setFillColor(col)
        c.setFillAlpha(a)
        c.circle(cx, cy, r, stroke=0, fill=1)
    c.restoreState()

    # 얇은 격자
    c.saveState()
    c.setStrokeColor(WHITE)
    c.setStrokeAlpha(0.05)
    c.setLineWidth(0.5)
    step = 38
    y = 0
    while y < H:
        c.line(0, y, W, y)
        y += step
    x = 0
    while x < W:
        c.line(x, 0, x, H)
        x += step
    c.restoreState()

    # 로고 + 브랜드
    if logo_path and Path(logo_path).exists():
        c.saveState()
        c.setFillColor(WHITE)
        c.setFillAlpha(0.10)
        c.roundRect(M, H - 96, 34, 34, 9, stroke=0, fill=1)
        c.restoreState()
        c.drawImage(str(logo_path), M + 3, H - 93, 28, 28,
                    mask="auto", preserveAspectRatio=True)
        c.setFillColor(WHITE)
        c.setFont("PT800", 11)
        c.drawString(M + 44, H - 76, "빌더스튜디오랩")
        c.setFillColor(HexColor("#A8B0C8"))
        c.setFont("PT600", 7.4)
        c.drawString(M + 44, H - 88, "BUILDER STUDIO LAB")

    # 무료 배포판
    c.setFillColor(WHITE)
    c.setFillAlpha(0.10)
    c.roundRect(M, H - 136, 96, 20, 10, stroke=0, fill=1)
    c.setFillAlpha(1)
    c.setFillColor(CYAN)
    c.setFont("PT800", 8)
    c.drawString(M + 12, H - 130, "무료 배포판")

    # 제목
    y = H - 214
    h = para(c, "앱·웹 외주 맡기기 전,", M, y, CW, 17, 600, HexColor("#C3CBE4"), leading=24)
    y -= h + 10
    h = para(c, '견적 손해 안 보는<br/><font color="#34E0F2">7가지 실전 체크리스트</font>',
             M, y, CW, 33, 800, WHITE, leading=43)
    y -= h + 18
    para(c, "견적서 한 장에 숨어 있는 2년치 비용을 읽는 법.<br/>"
            "계약서에 서명하기 전, 이 7가지만 확인하세요.",
         M, y, CW - 40, 11.5, 400, HexColor("#C3CBE4"), leading=19)

    # 다루는 내용
    ty = 430
    c.setFillColor(HexColor("#6F7A9C"))
    c.setFont("PT800", 7.4)
    c.drawString(M, ty, "이 자료에서 다루는 것")
    ty -= 20
    toc = (("01", "견적서가 비싼 진짜 이유"),
           ("02", "계약 전 반드시 확정할 3가지"),
           ("03", "8단계 투명 제작 프로세스"),
           ("04", "피해야 할 외주 업체 신호 7가지"),
           ("05", "7가지 최종 체크리스트 · 무료 기획 진단"))
    for no, label in toc:
        c.setFillColor(BRAND)
        c.setFont("PT800", 7.6)
        c.drawString(M, ty, no)
        c.setFillColor(HexColor("#D5DCF0"))
        c.setFont("PT400", 9.2)
        c.drawString(M + 24, ty, label)
        c.setStrokeColor(WHITE)
        c.setStrokeAlpha(0.12)
        c.setLineWidth(0.6)
        c.line(M + 24 + text_width(label, 9.2) + 12, ty + 2.5, M + CW - 40, ty + 2.5)
        c.setStrokeAlpha(1)
        ty -= 21

    # 요약 3칸
    boxes = (("계약 전 확정", "3가지", "코드·수정·유지비"),
             ("제작 프로세스", "8단계", "돈과 확인의 지점"),
             ("납품 후 보증", "7일", "단순 수정 무제한"))
    bw = (CW - 24) / 3
    by = 190
    for i, (t1, t2, t3) in enumerate(boxes):
        bx = M + i * (bw + 12)
        c.saveState()
        c.setFillColor(WHITE)
        c.setFillAlpha(0.06)
        c.setStrokeColor(WHITE)
        c.setStrokeAlpha(0.12)
        c.setLineWidth(0.8)
        c.roundRect(bx, by, bw, 76, 12, stroke=1, fill=1)
        c.restoreState()
        c.setFillColor(HexColor("#9FE8F5"))
        c.setFont("PT600", 7.6)
        c.drawString(bx + 14, by + 54, t1)
        c.setFillColor(WHITE)
        c.setFont("PT800", 20)
        c.drawString(bx + 14, by + 29, t2)
        c.setFillColor(HexColor("#A8B0C8"))
        c.setFont("PT400", 7.8)
        c.drawString(bx + 14, by + 14, t3)

    # 맺음
    c.setFillColor(WHITE)
    c.setFont("PT600", 9.4)
    c.drawString(M, 128, "“좋은 견적은 싼 견적이 아니라, 빠진 항목이 없는 견적입니다.”")
    hline(c, M, W - M, 104, HexColor("#2A3358"), 0.8)
    c.setFillColor(HexColor("#8B93AA"))
    c.setFont("PT400", 7.6)
    c.drawString(M, 88, "이 자료는 상담 전에 드리는 무료 자료입니다. 금액·비율은 이해를 돕기 위한 예시입니다.")
    c.setFont("PT600", 7.6)
    c.drawString(M, 76, SITE)


# ── 2쪽 · 견적이 비싼 진짜 이유 ─────────────────────────────────────────
def page_why(c, page, total):
    y = page_head(c, page, total, 1, "견적의 구조", "개발사 견적서가 비싼 진짜 이유",
                  "견적서에 적힌 숫자는 ‘개발 실력’의 값이 아니라 ‘사람과 시간’의 값입니다. "
                  "그래서 같은 앱도 업체마다 두 배씩 차이가 납니다.")

    # 카드 A
    bh = 92
    card(c, M, y - bh, CW, bh)
    yy = y - 16
    yy -= para(c, "두 달이면 40영업일, 견적의 대부분은 인건비입니다", M + 16, yy, CW - 32, 11, 800, INK, leading=16)
    yy -= 6
    para(c, "외주 견적은 보통 <b>기획·디자인·개발·QA·PM·간접비</b>로 나뉩니다. 두 달 일정이면 "
            "개발자 2명, 디자이너 1명, PM 1명이 최소 40일씩 움직입니다. 인건비와 4대 보험·"
            "사무실·영업비가 견적의 70~80%를 차지합니다. 그래서 ‘기간을 줄이는 것’이 곧 ‘견적을 줄이는 것’입니다.",
         M + 16, yy, CW - 32, 9.3, 400, SUB, leading=15.4)
    y -= bh + 18

    # 카드 B · 견적 구성
    bh = 108
    card(c, M, y - bh, CW, bh)
    para(c, "일반적인 견적서의 구성 (예시)", M + 16, y - 16, CW - 32, 10, 800, INK, leading=15)
    segs = (("기획·설계", 15, HexColor("#6D5EFC")),
            ("디자인", 20, HexColor("#8A7BFF")),
            ("개발", 40, HexColor("#22D3EE")),
            ("QA", 10, HexColor("#39B9E8")),
            ("PM·소통", 10, HexColor("#93A0C4")),
            ("마진·간접비", 5, HexColor("#C6CCDE")))
    bx, by, bw, bhh = M + 16, y - 44, CW - 32, 14
    cx = bx
    for _, pct, col in segs:
        wseg = bw * pct / 100.0
        c.setFillColor(col)
        c.rect(cx, by, wseg + 0.6, bhh, stroke=0, fill=1)
        cx += wseg
    # 범례
    lx, ly = bx, by - 22
    for label, pct, col in segs:
        c.setFillColor(col)
        c.circle(lx + 3, ly + 3, 3, stroke=0, fill=1)
        c.setFillColor(SUB)
        c.setFont("PT600", 8)
        txt = f"{label} {pct}%"
        c.drawString(lx + 10, ly, txt)
        lx += text_width(txt, 8, 600) + 26
        if lx > W - M - 120:
            lx, ly = bx, ly - 15
    y -= bh + 18

    # 카드 C · TCO 표
    rows = (("항목", "A사 · 견적이 낮은 곳", "B사 · 견적이 높은 곳"),
            ("초기 견적", "1,000만 원", "1,500만 원"),
            ("수정 3회", "+ 300만 원", "계약서에 범위 명시 · 0원"),
            ("유지보수 24개월", "월 30만 원 = 720만 원", "월 10만 원 = 240만 원"),
            ("도메인·서버", "별도 청구", "포함"),
            ("2년 총비용", "2,020만 원", "1,740만 원"))
    rh = 22
    bh = 34 + rh * len(rows) + 10
    card(c, M, y - bh, CW, bh)
    para(c, "비교해야 할 것은 견적서 한 장이 아니라 2년치 총비용(TCO)입니다",
         M + 16, y - 14, CW - 32, 10, 800, INK, leading=15)
    ty = y - 34
    colx = (M + 16, M + 196, M + 350)
    for i, row in enumerate(rows):
        if i == 0:
            c.setFillColor(HexColor("#E9ECF7"))
            c.rect(M + 10, ty - rh + 4, CW - 20, rh, stroke=0, fill=1)
        if i == len(rows) - 1:
            c.setFillColor(SOFT)
            c.rect(M + 10, ty - rh + 4, CW - 20, rh, stroke=0, fill=1)
        for j, cell in enumerate(row):
            bold = (i == 0 or j == 0 or i == len(rows) - 1)
            c.setFillColor(INK if bold else SUB)
            c.setFont("PT800" if bold else "PT400", 8.4)
            c.drawString(colx[j], ty - rh + 10, cell)
        ty -= rh
    y -= bh + 16

    # 체크 1
    card(c, M, y - 58, CW, 58, fill=WHITE, stroke=HexColor("#D8DDF0"))
    check_row(c, M + 16, y - 14, CW - 32, 1,
              "견적서 항목이 ‘무엇을 얼마에’로 나뉘어 있는가",
              "‘앱 제작 1,000만 원’ 한 줄이면, 무엇이 빠졌는지 확인할 방법이 없습니다.")
    y -= 58 + 18

    # TIP
    th = 62
    card(c, M, y - th, CW, th, fill=HexColor("#F3F0FF"), stroke=HexColor("#DED7FF"))
    pill(c, "TIP", M + 16, y - 26, 7.4, 800, WHITE, BRAND, pad=8)
    para(c, "같은 요구사항을 두 곳에 보내고, <b>‘항목별로 나눠서’ 견적을 달라</b>고 하세요. "
            "나뉘어 있지 않은 견적서는 비교할 수도, 빠진 것을 찾을 수도 없습니다.",
         M + 48, y - 14, CW - 70, 8.8, 400, HexColor("#3F3A66"), leading=14.5)
    footer(c, page, total)


# ── 3쪽 · 계약 전 확정 3가지 ────────────────────────────────────────────
def page_contract(c, page, total):
    y = page_head(c, page, total, 2, "계약 전 확정", "계약 전 반드시 확정할 3가지",
                  "말로 한 약속은 분쟁이 생기면 사라집니다. 아래 세 가지는 계약서·견적서에 "
                  "‘문장’으로 남겨야 합니다.")

    items = (
        ("코드 소유권", "저장소·도메인·계정의 주인이 누구인가",
         "납품 시 <b>고객 명의 저장소</b>로 이관하고 관리자 권한을 100% 넘긴다.",
         "“저희 서버에서 관리해 드립니다. 코드는 필요할 때 드릴게요.”",
         "나중에 다른 업체로 옮기거나 직접 고칠 때 발목이 잡힙니다."),
        ("수정 범위", "횟수·기간·기준을 숫자로 적었는가",
         "납품일로부터 <b>7일간 문구·색상·배치·오류 등 단순 수정 무제한</b>. 새 기능은 별도 견적.",
         "“수정은 협의해서 진행합니다.”",
         "기준이 없으면 같은 요청도 추가금이 됩니다."),
        ("호스팅 유지비", "누가, 매달 얼마를 내는가",
         "무료 한도 안에서 구성. 도메인(연 1.5만 원 안팎)·AI API·결제 수수료는 고객 명의와 부담.",
         "“유지비는 나중에 알려드릴게요.”",
         "2년 뒤 월 비용이 처음 견적보다 커질 수 있습니다."),
    )

    for i, (title, q, good, bad, why) in enumerate(items, start=1):
        bh = 138
        card(c, M, y - bh, CW, bh)
        # 번호 원
        c.setFillColor(BRAND)
        c.circle(M + 30, y - 30, 13, stroke=0, fill=1)
        c.setFillColor(WHITE)
        c.setFont("PT800", 12)
        c.drawCentredString(M + 30, y - 34.5, str(i))
        para(c, title, M + 54, y - 18, CW - 70, 12.5, 800, INK, leading=17)
        para(c, q, M + 54, y - 35, CW - 70, 9, 600, BRAND_D, leading=14)

        # 좋은 문장
        c.setFillColor(HexColor("#EAF7F1"))
        c.roundRect(M + 54, y - 86, CW - 76, 28, 7, stroke=0, fill=1)
        c.setFillColor(MINT)
        c.setFont("PT800", 7.4)
        c.drawString(M + 62, y - 67, "계약서에 이렇게 적으세요")
        para(c, good, M + 62, y - 70, CW - 92, 8.8, 400, HexColor("#1B4A38"), leading=13.4)

        # 위험한 답
        c.setFillColor(HexColor("#FDF1F3"))
        c.roundRect(M + 54, y - 118, CW - 76, 26, 7, stroke=0, fill=1)
        pw = pill(c, "이 말이 나오면", M + 62, y - 110, 7.2, 800, WHITE, RED, pad=7, h=15)
        para(c, bad, M + 62 + pw + 8, y - 101, CW - 76 - pw - 26, 8.6, 400,
             HexColor("#7A2638"), leading=13)

        # 왜 문제인가
        c.setFillColor(MUTED)
        c.setFont("PT400", 8)
        c.drawString(M + 54, y - 132, "→ " + why)
        y -= bh + 12

    # 체크 2~4
    y -= 2
    for n, t, note in (
        (2, "코드·저장소·도메인 소유자가 ‘고객’으로 적혀 있는가",
         "업체 계정에 묶여 있으면 납품이 아니라 임대입니다."),
        (3, "수정 횟수·기간·기준이 숫자로 적혀 있는가",
         "‘협의’는 기준이 아니라 여지입니다."),
        (4, "호스팅·도메인·API 비용의 주체와 금액이 명시됐는가",
         "월 3만 원이 24개월이면 72만 원입니다."),
    ):
        y -= check_row(c, M, y, CW, n, t, note) + 3
    footer(c, page, total)


# ── 4쪽 · 8단계 프로세스 ────────────────────────────────────────────────
def page_process(c, page, total):
    y = page_head(c, page, total, 3, "제작 프로세스", "8단계 투명 제작 프로세스",
                  "돈이 오가는 지점과 확인하는 지점을 미리 정해 두면 ‘딴판’이 나올 여지가 줄어듭니다.")

    steps = (
        ("접수", "요구사항 5가지 확인 · 상품 판정"),
        ("견적", "범위·납기·수정 기준·이관 방식을 1장에"),
        ("작업계획서", "화면·기능·포함/제외·일정 확정"),
        ("선 시연", "1화면 실제 동작 링크로 먼저 확인"),
        ("결제", "결제 확인 후 본 제작 시작"),
        ("제작", "확정 계획대로, 범위 밖은 옵션 안내"),
        ("검수·수정", "폰으로 눌러 보고, 다음 영업일 오전 반영"),
        ("이관", "클린 ZIP·저장소 이관 + 7일 A/S"),
    )
    gw = (CW - 14) / 2
    gh = 66
    for i, (name, desc) in enumerate(steps):
        col, row = i % 2, i // 2
        gx = M + col * (gw + 14)
        gy_top = y - row * (gh + 10)
        key = (i == 3)
        card(c, gx, gy_top - gh, gw, gh,
             fill=HexColor("#F3F0FF") if key else PAPER,
             stroke=BRAND if key else LINE)
        c.setFillColor(BRAND_D if key else HexColor("#C6CCDE"))
        c.setFont("PT800", 16)
        c.drawString(gx + 14, gy_top - 26, f"{i + 1:02d}")
        c.setFillColor(INK)
        c.setFont("PT800", 10.4)
        c.drawString(gx + 46, gy_top - 25, name)
        para(c, desc, gx + 46, gy_top - 33, gw - 60, 8.4, 400, SUB, leading=13)
        if key:
            c.setFillColor(BRAND)
            c.setFont("PT800", 7.4)
            c.drawRightString(gx + gw - 12, gy_top - 25, "비용 0원")

    y -= 4 * (gh + 10) + 8

    # 결제 전/후
    bwd = (CW - 14) / 2
    bh = 104
    card(c, M, y - bh, bwd, bh, fill=WHITE, stroke=HexColor("#D8DDF0"))
    c.setFillColor(MINT)
    c.setFont("PT800", 8.2)
    c.drawString(M + 16, y - 20, "결제 전에 확인하는 것")
    para(c, "· 맞춤 작업계획서 1장<br/>· 1화면 선 시연 링크<br/>· 범위·납기·수정 기준<br/>· 이관 방식(A 클린 ZIP / B 세팅 대행)",
         M + 16, y - 30, bwd - 32, 8.6, 400, SUB, leading=15)

    x2 = M + bwd + 14
    card(c, x2, y - bh, bwd, bh, fill=WHITE, stroke=HexColor("#D8DDF0"))
    c.setFillColor(BRAND_D)
    c.setFont("PT800", 8.2)
    c.drawString(x2 + 16, y - 20, "결제 후에 받는 것")
    para(c, "· 확정 계획대로 제작<br/>· 진행 상황 공유<br/>· 검수·다음 영업일 오전 반영<br/>· 이관 문서 + 7일 단순 수정 무제한",
         x2 + 16, y - 30, bwd - 32, 8.6, 400, SUB, leading=15)
    y -= bh + 16

    # 체크 5·6
    for n, t, note in (
        (5, "범위 변경·납기 지연 때 처리 규칙이 있는가",
         "새 기능은 옵션 견적, 일정 변경은 문서로 — 규칙이 없으면 감정 싸움이 됩니다."),
        (6, "결제 전에 실제 화면(시연)을 볼 수 있는가",
         "말로 듣는 설명과 실제 화면은 다릅니다. 시연을 본 뒤 결제하세요."),
    ):
        y -= check_row(c, M, y, CW, n, t, note) + 3

    c.setFillColor(MUTED)
    c.setFont("PT400", 7.8)
    c.drawString(M, 58, "빌더스튜디오랩은 4단계 선 시연까지 비용 0원으로 진행합니다.")
    footer(c, page, total)


# ── 5쪽 · 피해야 할 신호 ────────────────────────────────────────────────
def page_redflags(c, page, total):
    y = page_head(c, page, total, 4, "위험 신호", "피해야 할 외주 업체 신호 7가지",
                  "아래 신호가 두 개 이상 겹치면 계약을 서두르지 마세요. 대부분은 납품 뒤에 청구서로 돌아옵니다.")

    flags = (
        ("견적서가 한 줄이다", "‘앱 제작 1,000만 원’만 있으면 무엇이 빠졌는지 확인할 수 없습니다."),
        ("계약 전에 화면도 일정표도 안 보여준다", "범위를 눈으로 확인할 수 없으니 ‘딴판’이 나올 수밖에 없습니다."),
        ("코드·저장소를 자기 계정에 두겠다고 한다", "나중에 옮기거나 직접 고칠 때 협상력이 사라집니다."),
        ("수정은 ‘협의’라고만 적혀 있다", "협의의 기준이 없으면 같은 요청도 추가금이 됩니다."),
        ("유지비를 ‘나중에 알려준다’고 한다", "2년 치 월 비용이 처음 견적보다 커질 수 있습니다."),
        ("만드는 사람을 만날 수 없다", "영업 담당자만 나오면 요구가 개발자에게 전달되지 않습니다."),
        ("납품 후 연락 창구·A/S 기간이 없다", "운영은 납품 다음 날부터 시작됩니다."),
    )
    rh = 54
    for i, (title, why) in enumerate(flags, start=1):
        card(c, M, y - rh + 8, CW, rh - 10, fill=WHITE, stroke=HexColor("#E7EAF4"))
        c.setFillColor(HexColor("#FDF1F3"))
        c.circle(M + 26, y - 18, 11, stroke=0, fill=1)
        c.setFillColor(RED)
        c.setFont("PT800", 9.5)
        c.drawCentredString(M + 26, y - 21.5, str(i))
        para(c, title, M + 46, y - 6, CW - 70, 9.8, 800, INK, leading=14)
        para(c, why, M + 46, y - 25, CW - 70, 8.4, 400, SUB, leading=12.8)
        y -= rh

    y -= 10

    # 이렇게 물으면 드러납니다
    bh = 112
    c.setFillColor(INK)
    c.roundRect(M, y - bh, CW, bh, 12, stroke=0, fill=1)
    clip_round(c, M, y - bh, CW, bh, 12)
    c.setFillColor(BRAND)
    c.setFillAlpha(0.35)
    c.circle(W - 70, y - 20, 90, stroke=0, fill=1)
    c.restoreState()
    c.setFillColor(CYAN)
    c.setFont("PT800", 8.2)
    c.drawString(M + 18, y - 22, "상담에서 이 세 문장만 물어보세요")
    qs = ("“납품하면 저장소·도메인 소유자가 제 이름으로 바뀌나요?”",
          "“수정은 며칠까지, 몇 번까지, 무료인가요?”",
          "“2년 동안 매달 나가는 비용을 지금 표로 보여주실 수 있나요?”")
    qy = y - 46
    for q in qs:
        c.setFillColor(HexColor("#9FE8F5"))
        c.circle(M + 23, qy + 3, 2.2, stroke=0, fill=1)
        c.setFillColor(WHITE)
        c.setFont("PT600", 9.4)
        c.drawString(M + 33, qy, q)
        qy -= 21
    y -= bh + 26

    c.setFillColor(SUB)
    c.setFont("PT600", 9.6)
    c.drawString(M, y, "납품 3개월 뒤에도 연락이 닿는 업체가, 마지막까지 책임지는 업체입니다.")
    footer(c, page, total)


# ── 6쪽 · 체크리스트 + 무료 진단 ────────────────────────────────────────
def page_final(c, page, total):
    y = page_head(c, page, total, 5, "정리", "7가지 최종 체크리스트",
                  "계약서에 서명하기 전, 아래 일곱 칸을 소리 내어 확인해 보세요. 하나라도 비어 있으면 그 자리가 나중에 청구서가 됩니다.")

    checks = (
        ("견적서 항목이 ‘무엇을 얼마에’로 나뉘어 있는가", "기획·디자인·개발·QA·유지비가 각각 보이는가"),
        ("코드·저장소·도메인 소유자가 고객으로 적혀 있는가", "업체 계정에 묶여 있지 않은가"),
        ("수정 횟수·기간·기준이 숫자로 적혀 있는가", "‘협의’가 아니라 ‘7일, 무제한, 단순 수정’처럼"),
        ("호스팅·도메인·API 비용의 주체와 금액이 명시됐는가", "2년 치 합계를 계산해 봤는가"),
        ("범위 변경·납기 지연 때 처리 규칙이 있는가", "새 기능은 옵션 견적, 일정은 문서로"),
        ("결제 전에 실제 화면(시연)을 볼 수 있는가", "말이 아니라 눌러 볼 수 있는 링크인가"),
        ("납품 후 A/S 기간과 연락 창구가 정해져 있는가", "담당자 이름·연락처·기간이 적혀 있는가"),
    )
    bh = 22 + len(checks) * 34
    card(c, M, y - bh, CW, bh, fill=PAPER, stroke=LINE)
    cy = y - 14
    for i, (t, note) in enumerate(checks, start=1):
        c.setStrokeColor(HexColor("#A9B2CB"))
        c.setLineWidth(0.9)
        c.rect(M + 16, cy - 11, 9, 9, stroke=1, fill=0)
        c.setFillColor(INK)
        c.setFont("PT800", 9.4)
        c.drawString(M + 34, cy - 9, f"{i}. {t}")
        c.setFillColor(MUTED)
        c.setFont("PT400", 8)
        c.drawString(M + 34, cy - 22, note)
        cy -= 34
    y -= bh + 20

    # 무료 진단 (다크 카드)
    bh = 168
    c.setFillColor(INK)
    c.roundRect(M, y - bh, CW, bh, 14, stroke=0, fill=1)
    clip_round(c, M, y - bh, CW, bh, 14)
    c.setFillColor(CYAN)
    c.setFillAlpha(0.18)
    c.circle(W - 90, y - 36, 110, stroke=0, fill=1)
    c.restoreState()
    c.setFillColor(CYAN)
    c.setFont("PT800", 8.4)
    c.drawString(M + 20, y - 26, "빌더스튜디오랩 · 무료 기획 진단")
    para(c, "이 체크리스트, 저희가 대신 확인해 드립니다", M + 20, y - 36, CW - 40, 14.5, 800, WHITE, leading=20)
    para(c, "앱·웹을 만들고 싶은데 견적이 두렵다면, 상담 한 번으로 아래 세 가지를 무료로 받으실 수 있습니다.",
         M + 20, y - 66, CW - 40, 9.2, 400, HexColor("#C3CBE4"), leading=15)
    cols = (("요구사항 정리", "다섯 문항으로 범위를 문장으로"),
            ("1화면 시연", "실제로 눌러 볼 수 있는 링크"),
            ("계획서·견적 1장", "포함·제외·일정·수정 기준"))
    colw = (CW - 40 - 24) / 3
    for i, (t, d) in enumerate(cols):
        cx = M + 20 + i * (colw + 12)
        c.saveState()
        c.setFillColor(WHITE)
        c.setFillAlpha(0.07)
        c.roundRect(cx, y - 140, colw, 46, 9, stroke=0, fill=1)
        c.restoreState()
        c.setFillColor(WHITE)
        c.setFont("PT800", 9.2)
        c.drawString(cx + 12, y - 112, t)
        para(c, d, cx + 12, y - 118, colw - 24, 7.8, 400, HexColor("#A8B0C8"), leading=11.6)
    c.setFillColor(HexColor("#9FE8F5"))
    c.setFont("PT600", 8.6)
    c.drawString(M + 20, y - 156, "비용 0원 · 상담 후 1~2일 · 결제는 시연을 확인하신 뒤에")
    y -= bh + 18

    # 연락처
    c.setFillColor(INK)
    c.setFont("PT800", 10)
    c.drawString(M, y - 12, "무료 진단 받는 곳")
    c.setFillColor(BRAND_D)
    c.setFont("PT600", 9.4)
    c.drawString(M, y - 30, SITE + "/#contact")
    c.setFillColor(SUB)
    c.setFont("PT400", 8.6)
    c.drawString(M, y - 45, "카카오톡 채널 1:1 상담 · 상담과 선시안까지 비용은 없습니다.")
    c.setFillColor(MUTED)
    c.setFont("PT400", 7.6)
    c.drawString(M, 58, "© 2026 빌더스튜디오랩. 이 자료의 금액·비율은 이해를 돕기 위한 예시이며, 실제 견적은 범위에 따라 달라집니다.")
    footer(c, page, total)


# ── 실행 ────────────────────────────────────────────────────────────────
def main():
    ap = argparse.ArgumentParser()
    here = Path(__file__).resolve().parent.parent
    ap.add_argument("--out", default=str(here / "assets/ebook-client-checklist.pdf"))
    ap.add_argument("--font")
    ap.add_argument("--logo", default=str(here / "assets/logo-mark-512.png"))
    args = ap.parse_args()

    font = args.font
    if not font:
        for cand in (Path.home() / ".fonts/PretendardVariable.ttf",
                     Path("/workspace/.fonts/PretendardVariable.ttf"),
                     here / ".fonts/PretendardVariable.ttf"):
            if cand.exists():
                font = str(cand)
                break
    if not font:
        raise SystemExit("한글 가변 폰트(PretendardVariable.ttf)를 찾지 못했습니다. --font 로 지정하세요.")

    workdir = Path("/tmp/bsl-ebook-fonts")
    build_fonts(Path(font), workdir)

    logo = Path(args.logo)
    if not logo.exists():
        logo = here / "assets/logo-mark.png"

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(out), pagesize=A4)
    c.setTitle(EBOOK_TITLE)
    c.setAuthor("빌더스튜디오랩")
    c.setSubject("앱·웹 외주 견적·계약 실전 체크리스트 (무료 배포판)")
    c.setKeywords("외주, 견적, 앱 제작, 웹앱, 체크리스트, 빌더스튜디오랩")

    total = 6
    page_cover(c, total, logo if logo.exists() else None)
    c.showPage()
    page_why(c, 2, total)
    c.showPage()
    page_contract(c, 3, total)
    c.showPage()
    page_process(c, 4, total)
    c.showPage()
    page_redflags(c, 5, total)
    c.showPage()
    page_final(c, 6, total)
    c.showPage()
    c.save()
    print(f"wrote {out} ({out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
