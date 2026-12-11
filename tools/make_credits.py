#!/usr/bin/env python3
"""Write CREDITS.md from assets/js/photos.js (run from the repo root)."""
import json, os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, "assets/js/photos.js"), encoding="utf-8").read()
data = json.loads(re.search(r"window\.PHOTOS\s*=\s*(\{.*\});", src, re.S).group(1))
lines = ["# Photo credits", "",
         "All photographs are from Pexels and used under the Pexels licence (https://www.pexels.com/license/),",
         "which allows free use without attribution. They are listed here with a link to each original page.", "",
         "| File | Subject | Pexels page |", "|---|---|---|"]
for k, p in data.items():
    lines.append("| `assets/img/%s.jpg` | %s | https://www.pexels.com/photo/%d/ |" % (k, p["alt"], p["id"]))
open(os.path.join(root, "CREDITS.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
print("wrote CREDITS.md with", len(data), "photos")
