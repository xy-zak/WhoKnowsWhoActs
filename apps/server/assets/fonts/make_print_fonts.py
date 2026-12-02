"""Make the printables' two static Allo fonts from the app's variable Allo (see README.md).

Run from the repository root, in a virtual environment with fonttools and brotli:
    python3 apps/server/assets/fonts/make_print_fonts.py
"""

from pathlib import Path

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SRC = Path("apps/client/src/ui/fonts/AlloVariable.woff2")
OUT = Path(__file__).parent
ROUNDNESS, OPTICAL_SIZE = 30, 12  # the app's resting roundness; the printables' small sizes
STYLES = {"Regular": 400, "SemiBold": 600}
FEATURES = ["kern", "liga", "calt", "tnum", "zero"]
# Latin, Latin-1, the punctuation and arrows the printables use
UNICODES = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x100),
    0x152,
    0x153,
    *range(0x2010, 0x2028),
    *range(0x2030, 0x203B),
    0x20AC,
    *range(0x2190, 0x2194),
    0x2212,
    0x2500,
]


def make(style: str, weight: int) -> None:
    font = instancer.instantiateVariableFont(
        TTFont(SRC), {"wght": weight, "ROND": ROUNDNESS, "opsz": OPTICAL_SIZE}, static=True
    )
    # fontkit (PDFKit's font engine) cannot subset compound glyphs here: draw every glyph as simple
    glyphs, glyf = font.getGlyphSet(), font["glyf"]
    for name in font.getGlyphOrder():
        if glyf[name].isComposite():
            rec = DecomposingRecordingPen(glyphs)
            glyphs[name].draw(rec)
            pen = TTGlyphPen(None)
            rec.replay(pen)
            glyf[name] = pen.glyph()

    opts = subset.Options()
    opts.layout_features = FEATURES
    opts.name_IDs = []
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=UNICODES)
    sub.subset(font)

    family = "Allo" if style == "Regular" else f"Allo {style}"
    names = font["name"]
    for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
        names.setName("Copyright 2026 Josh Puckett; Copyright (c) 2016 The Inter Project Authors", 0, pid, eid, lid)
        names.setName(family, 1, pid, eid, lid)
        names.setName("Regular", 2, pid, eid, lid)
        names.setName(f"Allo-{style}; print instance (wght {weight}, ROND {ROUNDNESS}, opsz {OPTICAL_SIZE})", 3, pid, eid, lid)
        names.setName(f"Allo {style}", 4, pid, eid, lid)
        names.setName(f"Allo-{style}", 6, pid, eid, lid)
        names.setName("Licensed under the SIL Open Font License, Version 1.1", 13, pid, eid, lid)
    if style != "Regular":
        names.setName("Allo", 16, 3, 1, 0x409)
        names.setName(style, 17, 3, 1, 0x409)
    font["OS/2"].usWeightClass = weight
    font.flavor = None  # plain TrueType: the source is WOFF2, and fontkit misreads WOFF2's glyph data
    out = OUT / f"Allo-{style}.ttf"
    font.save(out)
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    for style, weight in STYLES.items():
        make(style, weight)
