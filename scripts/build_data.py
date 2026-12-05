#!/usr/bin/env python3
"""Build the OiOi ConfMap open API (public/api/v1/).

Inputs
  data/disciplines.yml           top-level tabs (order, names, colours)
  data/disciplines/*.yml         curated disciplines (see data/SCHEMA.md), validated against
                                 data/schema/discipline.schema.json
  vendor/ccf-deadlines           checkout of ccfddl/ccf-deadlines (computer science), optional:
                                 without it the existing cs.json is kept untouched
  data/geo_overrides.yml         manual coordinates for places GeoNames cannot resolve

Outputs (public/api/v1/)
  {slug}.json  all.json  countries.json  meta.json  ics/{slug}.ics  ccf-deadlines-LICENSE.txt

A file whose content is unchanged keeps its old `generated` stamp, so a daily
sync that finds nothing new leaves no git diff.

    python scripts/build_data.py --src vendor/ccf-deadlines [--strict]
"""
from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import yaml  # noqa: E402

from confmap import ccf, ics  # noqa: E402
from confmap.geoparse import WARNINGS, Geocoder  # noqa: E402
from confmap.model import (ROOT, deadline_utc, is_tbd, load_yaml, normalise_doc,  # noqa: E402
                           validate)

API_VERSION = 1


def record(series: dict, e: dict, slug: str, parent: str | None, geo: Geocoder, unresolved: dict,
           ids: set) -> dict:
    year = int(e.get("year") or 0)
    rid = str(e.get("_id") or e.get("id") or f"{series['id']}-{year}")
    n = 2
    base = rid
    while rid in ids:
        rid = f"{base}-{n}"
        n += 1
    ids.add(rid)
    cc = None if is_tbd(e.get("country")) else e.get("country")
    city = None if is_tbd(e.get("city")) else e.get("city")
    lat, lon = e.get("lat"), e.get("lon")
    if (lat is None or lon is None) and city and (e.get("format") != "virtual"):
        loc = geo.locate_city(city, cc, e.get("venue"))
        if loc:
            lat, lon = loc["lat"], loc["lon"]
            cc = cc or loc["cc"]
        else:
            unresolved.setdefault(f"{city}, {cc or '?'}", []).append(rid)
    dls = []
    for d in e.get("deadlines") or []:
        date = None if is_tbd(d.get("date")) else d.get("date")
        tm = d.get("time") or ("23:59" if date else None)
        tz = d.get("timezone") or None
        tz_unknown = tz is None or is_tbd(tz) or str(tz).lower() in ("unknown", "local")
        dls.append({"type": d.get("type"), "date": date or "TBD", "time": tm,
                    "timezone": None if tz_unknown else tz, "tz_unknown": tz_unknown,
                    "utc": deadline_utc(date, tm, tz if not tz_unknown else "TBD", f" ({rid})") if date else None,
                    "label": d.get("label") or None, "note": d.get("note") or None})
    dls.sort(key=lambda x: x["utc"] or "9999")
    start = None if is_tbd(e.get("start")) else e.get("start")
    end = None if is_tbd(e.get("end")) else e.get("end")
    return {
        "id": rid, "series_id": series["id"], "discipline": slug, "parent": parent,
        "name": series.get("name"), "full_name_en": series.get("full_name_en"),
        "full_name_zh": series.get("full_name_zh"), "full_name_ja": series.get("full_name_ja"),
        "url": e.get("url") or series.get("url"), "series_url": series.get("url"),
        "organizer": series.get("organizer"), "sub": series.get("sub"), "tags": series.get("tags") or [],
        "tier": series.get("tier"), "rank": series.get("rank"),
        "year": year, "start": start, "end": end or start,
        "city": city, "country": cc, "country_name": geo.country_name(cc) if cc else None,
        "venue": e.get("venue"), "lat": lat, "lon": lon,
        "format": e.get("format") or "in_person",
        "deadlines": dls, "cme": e.get("cme") or None, "source": e.get("source"),
        "checked": None if is_tbd(e.get("checked")) else e.get("checked"),
        "confidence": e.get("confidence") or "high", "notes": e.get("notes") or None,
    }


def write_if_changed(path: str, payload: dict):
    if os.path.exists(path):
        try:
            old = json.load(open(path, encoding="utf-8"))
            strip = lambda p: {k: v for k, v in p.items() if k != "generated"}  # noqa: E731
            if strip(old) == strip(payload):
                payload["generated"] = old.get("generated", payload.get("generated"))
        except (ValueError, OSError):
            pass
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))


def write_text_if_changed(path: str, text: str):
    if os.path.exists(path) and open(path, encoding="utf-8", newline="").read() == text:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as fh:
        fh.write(text)


def dedup_key(name: str | None, fallback: str = "") -> str:
    """Normalised name for cross-file de-duplication.

    Non-ASCII letters (Chinese/Japanese names) are kept, so names written only
    in CJK never collapse to an empty key; an empty key falls back to the id.
    """
    import re
    key = re.sub(r"[^\w]+", "", (name or "").lower().replace("annual meeting", "").replace("congress", ""))
    return key or f"id:{fallback}"


def sort_key(c):
    return (c["start"] or f"{c['year']}-12-31", c["name"] or "")


def names(d: dict) -> dict:
    return {"zh": d.get("name_zh") or d.get("name_en"), "en": d.get("name_en"),
            "ja": d.get("name_ja") or d.get("name_en")}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=os.path.join(ROOT, "vendor", "ccf-deadlines"))
    ap.add_argument("--data", default=os.path.join(ROOT, "data"))
    ap.add_argument("--out", default=os.path.join(ROOT, "public", "api", "v1"))
    ap.add_argument("--min-year", type=int, default=dt.date.today().year)
    ap.add_argument("--strict", action="store_true", help="fail on schema errors, unresolved places or warnings")
    args = ap.parse_args(argv)

    reg = yaml.safe_load(open(os.path.join(args.data, "disciplines.yml"), encoding="utf-8"))
    tabs = {t["slug"]: t for t in reg["tabs"]}
    overrides_path = os.path.join(args.data, "geo_overrides.yml")
    overrides = (yaml.safe_load(open(overrides_path, encoding="utf-8")) or {}) if os.path.exists(overrides_path) else {}
    geo = Geocoder(overrides)
    unresolved: dict[str, list[str]] = {}
    errors: list[str] = []
    notes: list[str] = []
    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    disciplines: dict[str, dict] = {}     # slug -> {meta, confs}
    ids: set[str] = set()
    for path in sorted(glob.glob(os.path.join(args.data, "disciplines", "*.yml"))):
        if os.path.basename(path).startswith("_"):
            continue
        try:
            raw = load_yaml(path)
        except Exception as ex:  # malformed YAML must not break the other disciplines
            errors.append(f"{os.path.relpath(path, ROOT)}: YAML error: {ex}")
            continue
        doc = normalise_doc(raw, path, notes)
        errs = validate(doc, path)
        errors += errs
        d = doc["discipline"]
        slug = d["slug"]
        parent = d.get("parent") or None
        if parent and parent not in tabs:
            errors.append(f"{os.path.relpath(path, ROOT)}: parent {parent!r} is not a tab in data/disciplines.yml")
            parent = None
        if not parent and slug not in tabs:
            notes.append(f"{slug}: no parent and not a tab; shown as its own tab")
        confs = []
        for s in doc["series"]:
            for e in s.get("editions") or []:
                try:
                    if int(e.get("year") or 0) < args.min_year:
                        continue
                    if not e.get("source"):
                        continue  # every edition must keep an official source
                    confs.append(record(s, e, slug, parent, geo, unresolved, ids))
                except Exception as ex:
                    errors.append(f"{os.path.relpath(path, ROOT)}: {s.get('id')} {e.get('year')}: {ex}")
        confs.sort(key=sort_key)
        disciplines[slug] = {"meta": {"slug": slug, "names": names(d), "parent": parent,
                                      "tags": d.get("tags") or {}, "source": f"data/disciplines/{os.path.basename(path)}"},
                             "confs": confs}

    # Computer science from ccf-deadlines
    cs_path = os.path.join(args.out, "cs.json")
    if os.path.isdir(os.path.join(args.src, "conference")):
        ccf.copy_license(args.src, args.out)
        cs_confs = []
        cs_unresolved: dict[str, list[str]] = {}
        for s in ccf.load(args.src, args.min_year, geo, cs_unresolved):
            for e in s["editions"]:
                cs_confs.append(record(s, e, "cs", None, geo, {}, ids))
        cs_confs.sort(key=sort_key)
        if cs_unresolved:  # upstream data: reported, never fatal (fix via data/geo_overrides.yml)
            print(f"note: {len(cs_unresolved)} CS place(s) not located: "
                  + "; ".join(f"{p!r} ({', '.join(r)})" for p, r in sorted(cs_unresolved.items())[:40]))
        disciplines["cs"] = {"meta": {"slug": "cs", "names": names(tabs["cs"]), "parent": None,
                                      "tags": ccf.CS_TAGS, "source": "https://github.com/ccfddl/ccf-deadlines"},
                             "confs": cs_confs}
    elif os.path.exists(cs_path):
        old = json.load(open(cs_path, encoding="utf-8"))
        print(f"note: {args.src} not found; keeping existing cs.json ({len(old['conferences'])} editions)")
        disciplines["cs"] = {"meta": old["discipline"], "confs": old["conferences"], "keep": old}
    else:
        print(f"warning: {args.src} not found and no cs.json yet: computer science is empty", file=sys.stderr)

    # Group into tabs
    tab_order = [t["slug"] for t in reg["tabs"]]
    for slug, info in disciplines.items():
        if not info["meta"].get("parent") and slug not in tabs:
            tabs[slug] = {"slug": slug, **{f"name_{k}": v for k, v in info["meta"]["names"].items()}, "color": "#4FF5FF"}
            tab_order.append(slug)
    tab_payloads = {}
    for t in tab_order:
        tab = tabs[t]
        children = [s for s, i in disciplines.items() if i["meta"].get("parent") == t]
        order = tab.get("children") or []
        children.sort(key=lambda s: order.index(s) if s in order else 99)
        confs = list(disciplines[t]["confs"]) if t in disciplines else []
        seen = {(dedup_key(c["name"], c["id"]), c["year"]) for c in confs}
        for ch in children:
            kept = []
            for c in disciplines[ch]["confs"]:
                k = (dedup_key(c["name"], c["id"]), c["year"])
                if k in seen:  # same meeting curated in two files: the earlier chip wins
                    notes.append(f"{ch}: {c['id']} duplicates a meeting already listed under {t}; skipped")
                    continue
                seen.add(k)
                kept.append(c)
            disciplines[ch]["confs"] = kept
            confs += kept
        confs.sort(key=sort_key)
        tab_payloads[t] = {"tab": tab, "children": children, "confs": confs}

    meta_tabs = []
    all_confs = []
    for t in tab_order:
        tp = tab_payloads[t]
        tab = tp["tab"]
        dmeta = {"slug": t, "names": names(tab), "parent": None, "color": tab.get("color"),
                 "children": [{"slug": ch, "names": disciplines[ch]["meta"]["names"],
                               "count": len(disciplines[ch]["confs"]), "tags": disciplines[ch]["meta"]["tags"]}
                              for ch in tp["children"]],
                 "tags": disciplines.get(t, {}).get("meta", {}).get("tags", {}),
                 "ranks": ["ccf", "core", "thcpl"] if t == "cs" else ["tier"]}
        if t == "cs" and disciplines.get("cs", {}).get("keep"):
            write_if_changed(os.path.join(args.out, "cs.json"), dict(disciplines["cs"]["keep"]))
        else:
            write_if_changed(os.path.join(args.out, f"{t}.json"),
                             {"api_version": API_VERSION, "generated": now, "discipline": dmeta,
                              "conferences": tp["confs"]})
        for ch in tp["children"]:
            cm = dict(disciplines[ch]["meta"], color=tab.get("color"))
            write_if_changed(os.path.join(args.out, f"{ch}.json"),
                             {"api_version": API_VERSION, "generated": now, "discipline": cm,
                              "conferences": disciplines[ch]["confs"]})
            write_text_if_changed(os.path.join(args.out, "ics", f"{ch}.ics"),
                                  ics.calendar(f"OiOi ConfMap · {cm['names']['en']}", disciplines[ch]["confs"]))
        write_text_if_changed(os.path.join(args.out, "ics", f"{t}.ics"),
                              ics.calendar(f"OiOi ConfMap · {tab['name_en']}", tp["confs"]))
        all_confs += tp["confs"]
        meta_tabs.append(dict(dmeta, count=len(tp["confs"]),
                              series=len({c["series_id"] for c in tp["confs"]}),
                              with_deadlines=sum(1 for c in tp["confs"] if any(d["utc"] for d in c["deadlines"]))))
    all_confs.sort(key=sort_key)
    write_if_changed(os.path.join(args.out, "all.json"),
                     {"api_version": API_VERSION, "generated": now, "conferences": all_confs})
    write_text_if_changed(os.path.join(args.out, "ics", "all.ics"), ics.calendar("OiOi ConfMap", all_confs))

    countries: dict[str, dict] = {}
    for c in all_confs:
        cc = c.get("country")
        if not cc:
            continue
        e = countries.setdefault(cc, {"code": cc, "name_en": geo.country_name(cc), "count": 0, "by_tab": {}})
        e["count"] += 1
        tab = c["parent"] or c["discipline"]
        e["by_tab"][tab] = e["by_tab"].get(tab, 0) + 1
        if "lat" not in e:
            p = geo.capital_point(cc)
            if p:
                e["lat"], e["lon"] = p
    write_if_changed(os.path.join(args.out, "countries.json"),
                     {"api_version": API_VERSION, "generated": now,
                      "countries": sorted(countries.values(), key=lambda x: (-x["count"], x["code"]))})

    write_if_changed(os.path.join(args.out, "meta.json"), {
        "api_version": API_VERSION, "generated": now, "name": "OiOi ConfMap",
        "count": len(all_confs), "tabs": meta_tabs,
        "endpoints": {"discipline": "api/v1/{slug}.json", "all": "api/v1/all.json",
                      "countries": "api/v1/countries.json", "ics": "api/v1/ics/{slug}.ics"},
        "sources": [
            {"name": "ccfddl/ccf-deadlines", "url": "https://github.com/ccfddl/ccf-deadlines", "license": "MIT",
             "covers": ["cs"]},
            {"name": "xzx34/conference-map", "url": "https://github.com/xzx34/conference-map", "license": "CC BY 4.0",
             "covers": ["life", "physics", "math", "earth", "engineering", "social", "medicine-specialties"]},
            {"name": "OiOi ConfMap curated data", "url": "https://github.com/2023anita/oioi-confmap",
             "license": "CC BY 4.0"},
            {"name": "GeoNames", "url": "https://www.geonames.org/", "license": "CC BY 4.0"},
        ],
    })

    for t in tab_order:
        print(f"{t:>22}: {len(tab_payloads[t]['confs']):4d} editions"
              + (f"  (children: {', '.join(tab_payloads[t]['children'])})" if tab_payloads[t]["children"] else ""))
    print(f"{'all':>22}: {len(all_confs):4d} editions, {len(countries)} countries")

    gha = bool(os.environ.get("GITHUB_ACTIONS"))
    if notes:
        print(f"\n{len(notes)} note(s):")
        for n in notes[:50]:
            print("  " + n)
    if unresolved:
        print(f"\n{len(unresolved)} unresolved place(s) — add them to data/geo_overrides.yml or give lat/lon:")
        for p, rids in sorted(unresolved.items()):
            print(f"  {p!r}: {', '.join(rids)}")
            if gha:
                print(f"::warning title=Unresolved place::{p} ({', '.join(rids)})")
    if WARNINGS:
        print(f"\n{len(WARNINGS)} warning(s):")
        for w in WARNINGS:
            print("  " + w)
    if errors:
        print(f"\n{len(errors)} schema error(s):", file=sys.stderr)
        for e in errors:
            print("  " + e, file=sys.stderr)
            if gha:
                print(f"::error title=Schema::{e}")
    if args.strict and (errors or unresolved):
        sys.exit(1)
    return {"errors": errors, "unresolved": unresolved, "warnings": list(WARNINGS)}


if __name__ == "__main__":
    main()
