#!/usr/bin/env python3
"""Download every photo listed in assets/js/photos.js from Pexels into assets/img/.
Usage: python3 tools/fetch_photos.py   (run from the repo root)"""
import json, os, re, subprocess, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, "assets/js/photos.js"), encoding="utf-8").read()
data = json.loads(re.search(r"window\.PHOTOS\s*=\s*(\{.*\});", src, re.S).group(1))
out = os.path.join(root, "assets/img")
os.makedirs(out, exist_ok=True)
missing = 0
for key, p in data.items():
    dest = os.path.join(out, key + ".jpg")
    if os.path.exists(dest) and os.path.getsize(dest) > 5000:
        continue
    url = "https://images.pexels.com/photos/%d/pexels-photo-%d.jpeg?auto=compress&cs=tinysrgb&w=1600" % (p["id"], p["id"])
    r = subprocess.run(["curl", "-sSL", "-m", "40", "-o", dest, "-w", "%{http_code}", url], capture_output=True, text=True)
    ok = r.stdout.strip() == "200" and os.path.getsize(dest) > 5000
    print(("ok   " if ok else "FAIL ") + key, p["id"])
    if not ok:
        missing += 1
        if os.path.exists(dest): os.remove(dest)
sys.exit(1 if missing else 0)
