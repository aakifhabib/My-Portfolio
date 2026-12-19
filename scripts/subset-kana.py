"""Build the kana-only glyph set used by the Contact rain (lib/matrix-rain.ts).

The site fonts are subset to the copy on the page, so they carry no CJK.
Rather than shipping a multi-megabyte face, this subsets M PLUS 1 Code
(SIL OFL 1.1) to the katakana block the rain draws — 86 glyphs, ~6 KB woff2.
The engine loads it lazily as `Matrix Kana`; digits and symbols keep using
Geist Mono.

    pip install fonttools brotli
    python3 scripts/subset-kana.py /path/to/MPLUS1Code[wght].ttf

Source: https://github.com/google/fonts/tree/main/ofl/mplus1code
(OFL licence text: https://github.com/google/fonts/blob/main/ofl/mplus1code/OFL.txt)
"""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "fonts", "matrix-kana.woff2")

if len(sys.argv) < 2:
    sys.exit("usage: python3 scripts/subset-kana.py <MPLUS1Code[wght].ttf>")

src = sys.argv[1]
# Pin the weight axis at 500 (the weight the canvas asks for) so the subset is static.
inst = instancer.instantiateVariableFont(TTFont(src), {"wght": 500}, inplace=False)
tmp = os.path.join(os.path.dirname(OUT), "_mplus500.tmp.ttf")
inst.save(tmp)

opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = ["kern"]
opts.name_IDs = ["*"]
opts.notdef_outline = True
opts.desubroutinize = True

font = subset.load_font(tmp, opts)
subsetter = subset.Subsetter(options=opts)
subsetter.populate(unicodes=list(range(0x30A1, 0x30F7)))  # katakana block
subsetter.subset(font)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
subset.save_font(font, OUT, opts)
os.remove(tmp)
print("wrote", OUT, os.path.getsize(OUT), "bytes")
