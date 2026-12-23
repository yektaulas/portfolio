"""Subset the design's Schibsted Grotesk files: weights 400-600, Latin-1 plus Turkish.

Needs `pip install fonttools brotli`. Run from the repository root.
"""
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

LATIN = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x131, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x20AC]
TURKISH = [0x11E, 0x11F, 0x130, 0x15E, 0x15F]

for source, target, chars in (("schibsted-latin", "schibsted-latin", LATIN), ("schibsted-latin-ext", "schibsted-turkish", TURKISH)):
    font = instantiateVariableFont(TTFont(f"assets-src/{source}.woff2"), {"wght": (400, 400, 600)})
    options = Options(layout_features=["*"], flavor="woff2")
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=chars)
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(f"src/assets/fonts/{target}.woff2")
    missing = set(chars) - set(font.getBestCmap())
    print(target, "missing:", [hex(c) for c in missing], "upm", font["head"].unitsPerEm, "hhea", font["hhea"].ascent, font["hhea"].descent, font["hhea"].lineGap)
