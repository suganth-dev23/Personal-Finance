#!/usr/bin/env python3
"""WCAG contrast gate for live CSS tokens.  python scripts/contrast-check.py [src/index.css]   (exit 1 on any failure)
Follows local @import statements from src/index.css and merges all `:root{}` (light) and `.dark{}` (dark = root overlaid by .dark) blocks in cascade order."""
import os, re, sys
args = [a for a in sys.argv[1:] if not a.startswith("-")]
path = args[0] if args else "src/index.css"
def load_css(filepath, seen=None):
    if seen is None: seen = set()
    abspath = os.path.abspath(filepath)
    if abspath in seen or not os.path.exists(abspath): return ""
    seen.add(abspath)
    text = open(abspath, encoding="utf-8").read()
    # Strip CSS comments so commented @imports or rules are ignored
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    base = os.path.dirname(abspath)
    def repl(m):
        target = m.group(1).strip()
        if target in ("tailwindcss",) or target.startswith(("http://", "https://")):
            return ""
        cand = os.path.join(base, target)
        return load_css(cand, seen) if os.path.isfile(cand) else ""
    return re.sub(r'@import\s+["\']([^"\']+)["\']\s*;', repl, text)
css = load_css(path)
def block(sel):
    out = {}
    for m in re.finditer(r"(?:^|[\s,}])" + re.escape(sel) + r"\s*\{(.*?)\}", css, re.S):
        out.update(re.findall(r"--([a-z0-9-]+)\s*:\s*(#[0-9A-Fa-f]{6})", m.group(1)))
    return out
light = block(":root"); dark = {**light, **block(".dark")}
print(f"Checking live tokens resolved from {path} ({len(light)} light, {len(dark)} dark)")
def lum(h):
    h = h.lstrip("#"); f = lambda c: c/12.92 if c <= 0.03928 else ((c+0.055)/1.055)**2.4
    r, g, b = (f(int(h[i:i+2], 16)/255) for i in (0, 2, 4)); return 0.2126*r + 0.7152*g + 0.0722*b
def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True); return (la+0.05)/(lb+0.05)
T, U = 4.5, 3.0   # text, UI component / input boundary / focus indicator
PAIRS = [(fg, bg, T, "text") for fg in ("ink-1", "ink-2", "ink-3") for bg in ("app", "surface", "sunken")]
PAIRS += [("primary", bg, T, "text") for bg in ("app", "surface", "sunken")] + [("primary", "primary-tint", T, "text"),
          ("on-primary", "primary", T, "text")]
for role in ("positive", "negative", "warning", "reward"):
    PAIRS += [(role, "surface", T, "text"), (role, "sunken", T, "text"), (role, f"{role}-tint", T, "text")]
PAIRS += [("line-input", bg, U, "input edge") for bg in ("surface", "sunken", "app")]
PAIRS += [("primary", bg, U, "focus ring") for bg in ("app", "surface", "sunken")]
bad = 0
for mode, pal in (("light", light), ("dark", dark)):
    print(f"\n== {mode} ==")
    for fg, bg, need, kind in PAIRS:
        if fg not in pal or bg not in pal: print(f"  MISSING token {fg} or {bg}"); bad += 1; continue
        r = ratio(pal[fg], pal[bg]); ok = r >= need; bad += (not ok)
        if not ok or "-v" in sys.argv: print(f"  {'ok  ' if ok else 'FAIL'} {r:5.2f} (>= {need}) {kind:10s} {fg} {pal[fg]} on {bg} {pal[bg]}")
    print(f"  {len(PAIRS)} pairs checked")
print(f"\n{'ALL PASS' if not bad else str(bad)+' FAILURES'}"); sys.exit(1 if bad else 0)
