"""Builds public/gps-demo: the Street GPS interactive example on the beta sign-up page.

Source: the redesign view of the in-game UI artifact (MSFS-Dev/ui-artifact/out/gps/proposal), which is a self-contained
mock-up (no network requests). That copy holds Jim's OWN saved places, routes, recent searches and the drive-test list,
so this script never copies it as it is. It:
  - replaces the saved places, saved routes and recent searches with neutral samples (well-known public spots),
  - empties the test list and takes the dev-only rows (Tests, Area Tool) out of the menu,
  - sets the driver name to "Driver",
  - minifies the script and the stylesheet, which also drops every comment,
  - then FAILS if any of the private words below is still in the output.
Run:  python scripts/build_gps_demo.py   (after the artifact was rebuilt: python ui-artifact/build.py)
"""
import json, re, subprocess, sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
SRC = SITE.parent / "ui-artifact" / "out" / "gps" / "proposal"
OUT = SITE / "public" / "gps-demo"

PRIVATE = ["Upstate -", "Upstate House", "Upstate Field", "Conesville", "Windham", "Stryker", "Potter", "Gilboa", "Jewett",
           "Rensselaerville", "Losito", "Lacidos", "Primrose", "Jimmy", "Jim", "David", "Mike", "Ben J", "Great Neck",
           "Leonard Hill", "Testing Ground", "42.28", "42.29", "42.35", "42.36", "42.40", "-74.2"]

js = (SRC / "redesign.js").read_text(encoding="utf-8")
start = js.index("const D = ") + len("const D = ")
D, length = json.JSONDecoder().raw_decode(js[start:])

roads = D["roads"]
def piece(name, a, b):
    pts = roads[name]["pts"]
    return pts[int(len(pts) * a):int(len(pts) * b)] or pts[:2]

# [name, where, lat, lon, saved on, favorite]
D["places"] = [
    ["Corkscrew", "Laguna Seca, CA", 36.586630, -121.757230, "2026-12-24", True],
    ["Pikes Peak Summit", "Colorado, USA", 38.840560, -105.044230, "2026-12-22", True],
    ["Shibuya Crossing", "Tokyo, Japan", 35.659490, 139.700550, "2026-12-20", False],
    ["Nyhavn", "Copenhagen, Denmark", 55.679770, 12.590830, "2026-12-18", False],
    ["Chateau Frontenac", "Quebec City, QC", 46.811820, -71.204830, "2026-12-15", False],
    ["Salt Flat Speedway", "Bonneville, UT", 40.762470, -113.895560, "2026-12-12", False],
]
# [name, where, length in meters, saved on, time of day, points]
D["routes"] = [
    ["Summit run", "Pikes Peak, CO", 6200, "2026-12-22", "golden", piece("Pikes Peak Highway", 0.55, 0.9)],
    ["Coast road at sunrise", "Amalfi Coast, Italy", 4800, "2026-12-19", "sunrise", piece("Amalfi Coast", 0.1, 0.4)],
    ["Night lap", "Laguna Seca, CA", 3600, "2026-12-16", "night", piece("Laguna Seca", 0.0, 1.0)],
]
D["recent"] = [
    ["Tokyo Tower", "Tokyo, Japan", 35.658580, 139.745430],
    ["Stelvio Pass", "Lombardy, Italy", 46.528700, 10.453100],
    ["Old Quebec", "Quebec City, QC", 46.812300, -71.206400],
]
D["tests"] = []
D["bg"] = ""   # no cockpit picture behind the window (Jim, 2026-12-31)

js = js[:start] + json.dumps(D, separators=(",", ":"), ensure_ascii=False) + js[start + length:]

def swap(old, new, count=1):
    global js
    if js.count(old) != count:
        sys.exit(f"build_gps_demo: expected {count} x {old!r}, found {js.count(old)}. The mock-up changed: update this script.")
    js = js.replace(old, new)

swap('    ["tests", "flask", "Tests"],\n', "")
swap('    ["area", "flag", "Area Tool"],\n', "")
swap('name: "Jimmy"', 'name: "Driver"')
swap('["Main Street", "Windham, NY", 42.307, -74.252]', '["Main Street", "Aspen, CO", 39.1911, -106.8175]')
swap('where: "Conesville"', 'where: "Custom"')
swap('S.alt = localStorage.getItem("sgalt") === "1";', "S.alt = true;")   # always the Alt Redesign (Jim, 2026-12-31)
swap('if (!window.SG_HOST) $("stage").style.backgroundImage = `url(${D.bg})`;', "")
swap("sel: routes.find((r) => /^1/.test(r.n)).id", "sel: routes[0].id")   # the mock-up opens on Jim's route "1. ..."

OUT.mkdir(parents=True, exist_ok=True)
tmp_js, tmp_css = OUT / "_in.js", OUT / "_in.css"
tmp_js.write_text(js, encoding="utf-8")
tmp_css.write_text((SRC / "redesign.css").read_text(encoding="utf-8"), encoding="utf-8")
subprocess.run(["node", str(SITE / "scripts" / "minify.mjs"), str(tmp_js), str(OUT / "gps.js"), str(tmp_css), str(OUT / "gps.css")], check=True, cwd=SITE)
tmp_js.unlink()
tmp_css.unlink()

(OUT / "index.html").write_text("""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Street GPS: interactive example</title>
<link rel="stylesheet" href="gps.css">
<style>.stage{background:#14181a !important}.hud{display:none !important}</style>
</head>
<body>
<div class="lab"><div class="pick" id="vs"></div><div class="pick" id="ss"></div><p id="why"></p></div>
<div class="stage" id="stage">
  <div class="hud" id="gps"></div><div class="hud" id="sp"><div><b id="mph">0</b><br><span>mph</span></div></div>
  <div class="win" id="win"></div>
</div>
<script src="gps.js"></script>
</body>
</html>
""", encoding="utf-8")

bad = []
for f in ("gps.js", "gps.css", "index.html"):
    text = (OUT / f).read_text(encoding="utf-8")
    text = re.sub(r"data:image/[a-z]+;base64,[A-Za-z0-9+/=]+", "", text)   # pictures: letters only by chance
    bad += [f"{f}: {w}" for w in PRIVATE if re.search(r"(?<![A-Za-z])" + re.escape(w) + r"(?![a-z])", text)]
if bad:
    for f in ("gps.js", "gps.css", "index.html"):
        (OUT / f).unlink(missing_ok=True)
    sys.exit("build_gps_demo: private words left in the output, nothing was kept:\n  " + "\n  ".join(bad))
print("gps-demo built:", ", ".join(f"{f} {(OUT / f).stat().st_size // 1024} KB" for f in ("gps.js", "gps.css", "index.html")))
