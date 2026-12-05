#!/usr/bin/env python3
"""Generate small static geo helpers from GeoNames (geonamescache, CC BY 4.0).

  scripts/iso-numeric.json   ISO 3166 numeric → alpha-2 (to tag world-atlas countries)
  public/geo/lights.json     [lon, lat, size] of cities ≥ 150k people: the "night lights" layer

Run once after upgrading geonamescache; outputs are committed.
"""
import json
import os

import geonamescache

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
gc = geonamescache.GeonamesCache(min_city_population=15000)
iso = {str(int(c["isonumeric"])).zfill(3): cc for cc, c in gc.get_countries().items() if c.get("isonumeric")}
iso.update({"-99": "XK"})
json.dump(iso, open(os.path.join(ROOT, "scripts", "iso-numeric.json"), "w"), indent=0, sort_keys=True)
pts = []
for c in gc.get_cities().values():
    p = c["population"]
    if p >= 150000:
        size = 3 if p >= 3_000_000 else 2 if p >= 800_000 else 1
        pts.append([round(c["longitude"], 2), round(c["latitude"], 2), size])
pts.sort()
os.makedirs(os.path.join(ROOT, "public", "geo"), exist_ok=True)
json.dump(pts, open(os.path.join(ROOT, "public", "geo", "lights.json"), "w"), separators=(",", ":"))
print(len(iso), "countries,", len(pts), "light points")
