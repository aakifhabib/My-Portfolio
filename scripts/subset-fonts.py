"""Subset the site's font files to the exact glyphs used on the page.

Outputs to public/fonts so the files are committed (and served from /fonts),
replacing the multi-megabyte @fontsource packages at runtime.

Re-run after changing any visible copy:

    pip install fonttools brotli
    python3 scripts/subset-fonts.py
"""
import os, re, subprocess, sys, glob

from fontTools import subset

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'fonts')
os.makedirs(OUT, exist_ok=True)

# Collect every character the site can render.
texts = []
for path in glob.glob(os.path.join(ROOT, 'components', '*.tsx')) + [
    os.path.join(ROOT, 'app', 'layout.tsx'),
    os.path.join(ROOT, 'lib', 'content.ts'),
    os.path.join(ROOT, 'app', 'page.tsx'),
]:
    texts.append(open(path, encoding='utf-8').read())

# Include printable ASCII + common punctuation, plus whatever literal unicode is in the sources.
chars = set(chr(c) for c in range(0x20, 0x7F))
for t in texts:
    for ch in t:
        cp = ord(ch)
        if cp >= 0x20:
            chars.add(ch)

# Strip JSX/CSS punctuation that isn't content? Keep it: harmless, tiny.
URDU = set('ابتثجحخدذرزژسشصضطظعغفقکگلمنوهیےآأؤئءَُِّںٹپچڈڑکھہۂۃ‌ۓۀ')
urdu_chars = set(''.join([c for c in chars if '\u0600' <= c <= '\u06FF' or c in '\u200c\u200d']))

def subset_font(src, out, unicodes, extra=()):
    args = [src, f'--output-file={out}', '--layout-features=*', '--no-hinting', '--desubroutinize',
            '--flavor=woff2', '--unicodes=' + ','.join(f'U+{u:04X}' for u in sorted(unicodes))]
    if extra:
        args += ['--text=' + ''.join(sorted(extra))]
    subset.main(args)
    print(f'{os.path.basename(out):55s} {os.path.getsize(out)/1024:7.1f} KB  (from {os.path.getsize(src)/1024:.1f} KB)')

# --- Latin fonts: ASCII + the literal symbols actually used in components ---
latin = set(ord(c) for c in chars if ord(c) < 0x2E80 and not ('\u0600' <= c <= '\u06FF'))

NM = os.path.join(ROOT, 'node_modules')
subset_font(f'{NM}/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', f'{OUT}/instrument-sans-var.woff2', latin)
subset_font(f'{NM}/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2', f'{OUT}/geist-mono-var.woff2', latin)
subset_font(f'{NM}/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2', f'{OUT}/instrument-serif-italic.woff2', latin)
subset_font(f'{NM}/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2', f'{OUT}/instrument-serif.woff2', latin)

# --- Urdu: every Arabic-block character on the page (+ ZWNJ/ZWJ) ---
urdu = set(ord(c) for c in urdu_chars) | {0x200C, 0x200D, 0x0020}
subset_font(f'{NM}/@fontsource/noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-400-normal.woff2', f'{OUT}/noto-nastaliq-urdu.woff2', urdu)
print('urdu codepoints used:', len(urdu_chars))
