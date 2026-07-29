#!/usr/bin/env python3
"""Renders a real architecture diagram (not a stock icon set) matching
docs/SETUP.md's actual data-flow description, using the product's own
design tokens (see apps/web/src/app/globals.css).
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H = 1920, 1080
INK = (27, 36, 48)
PAPER = (241, 242, 236)
PANEL = (255, 255, 255)
BORDER = (185, 187, 174)
EVIDENCE = (15, 110, 106)
MUTED = (86, 90, 97)

OUT_PATH = Path(__file__).resolve().parents[1] / "screenshots" / "08-architecture.png"


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ]
    for c in candidates:
        if Path(c).exists():
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


def box(draw: ImageDraw.ImageDraw, xy, label, sub=None, fill=PANEL, outline=BORDER, text_color=INK):
    x0, y0, x1, y1 = xy
    draw.rounded_rectangle(xy, radius=8, fill=fill, outline=outline, width=2)
    f = font(26, bold=True)
    tw = draw.textlength(label, font=f)
    draw.text(((x0 + x1) / 2 - tw / 2, y0 + 22), label, font=f, fill=text_color)
    if sub:
        fs = font(18)
        tsw = draw.textlength(sub, font=fs)
        draw.text(((x0 + x1) / 2 - tsw / 2, y0 + 58), sub, font=fs, fill=MUTED)


def arrow(draw: ImageDraw.ImageDraw, p0, p1, label=None):
    draw.line([p0, p1], fill=EVIDENCE, width=3)
    # arrowhead
    import math

    angle = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    for da in (-0.4, 0.4):
        a = angle + math.pi - da
        draw.line([p1, (p1[0] + 14 * math.cos(a), p1[1] + 14 * math.sin(a))], fill=EVIDENCE, width=3)
    if label:
        f = font(16)
        mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
        draw.text((mx + 8, my - 22), label, font=f, fill=MUTED)


def main() -> None:
    img = Image.new("RGB", (W, H), PAPER)
    draw = ImageDraw.Draw(img)

    title_f = font(40, bold=True)
    draw.text((80, 60), "ScopeSignal — architecture & trust boundary", font=title_f, fill=INK)

    # Browser
    box(draw, (80, 180, 480, 280), "Browser", "apps/web client components")
    # Next.js
    box(draw, (620, 180, 1020, 280), "Next.js (15400)", "rewrites /api/* only")
    # API
    box(draw, (1160, 180, 1560, 280), "API service (15401)", "Fastify + session auth")

    arrow(draw, (480, 230), (620, 230), "fetch")
    arrow(draw, (1020, 230), (1160, 230), "proxy")

    # Boundary line
    draw.line([(80, 340), (1840, 340)], fill=BORDER, width=2)
    bf = font(18)
    draw.text((80, 348), "assertProjectMember() enforces tenant/project authorization on every route below", font=bf, fill=MUTED)

    # Service layer boxes
    services = [
        "ingestion-service\n(@scopesignal/ingestion,\n@scopesignal/evidence)",
        "graph-service /\nbaseline-service\n(@scopesignal/graph)",
        "change-service\n(@scopesignal/classification,\n@scopesignal/models)",
        "artifact-service",
    ]
    sx = 80
    sw = 420
    for i, s in enumerate(services):
        x0 = sx + i * (sw + 20)
        draw.rounded_rectangle((x0, 420, x0 + sw, 560), radius=8, fill=PANEL, outline=BORDER, width=2)
        lines = s.split("\n")
        fy = font(20, bold=True)
        fy2 = font(15)
        draw.text((x0 + 20, 440), lines[0], font=fy, fill=INK)
        for j, l in enumerate(lines[1:]):
            draw.text((x0 + 20, 470 + j * 20), l, font=fy2, fill=MUTED)
        arrow(draw, (x0 + sw // 2, 340 + 20), (x0 + sw // 2, 420))

    # Downstream systems
    downstream = [
        ("Postgres (15410)", "Drizzle ORM, real migrations"),
        ("Object storage", "local fixture -> S3 in production"),
        ("Model provider", "Fixture (default) / Anthropic (ANTHROPIC_API_KEY set)"),
    ]
    dx = 80
    dw = 580
    for i, (label, sub) in enumerate(downstream):
        x0 = dx + i * (dw + 30)
        box(draw, (x0, 680, x0 + dw, 780), label, sub)
        arrow(draw, (x0 + dw // 2, 560), (x0 + dw // 2, 680))

    footer_f = font(18)
    draw.text(
        (80, 960),
        "Immutable source hashing -> evidence-span verification -> deterministic graph invariants -> deterministic classification policy -> append-only audit trail.",
        font=footer_f,
        fill=MUTED,
    )
    draw.text((80, 1000), "docs/SETUP.md has the full data-flow description this diagram is drawn from.", font=footer_f, fill=MUTED)

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT_PATH)
    print(f"Wrote {OUT_PATH}")


if __name__ == "__main__":
    main()
