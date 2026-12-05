#!/usr/bin/env python3
"""One-off importer: xzx34/conference-map disciplines/*.yml (CC BY 4.0) → OiOi ConfMap schema.

    git clone --depth 1 https://github.com/xzx34/conference-map /tmp/conference-map
    python scripts/import_reference.py /tmp/conference-map/disciplines

Writes data/disciplines/{life,physics,math,earth,engineering,social,medicine-specialties}.yml.
Their `medicine.yml` becomes `medicine-specialties` (a chip under the Medicine tab) so it never
collides with OiOi's own medical files. Existing target files are NOT overwritten unless --force.
Every converted file carries an attribution header (CC BY 4.0 requires it).
"""
from __future__ import annotations

import argparse
import glob
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import yaml  # noqa: E402

from confmap.geoparse import Geocoder, parse_event_dates, split_place  # noqa: E402
from confmap.model import ROOT  # noqa: E402

SLUG_MAP = {"medicine": "medicine-specialties"}
DISC_NAMES = {
    "medicine-specialties": ("临床专科", "Clinical Specialties", "臨床専門領域", "medicine"),
    "life": ("生命科学", "Life Sciences", "生命科学", None),
    "physics": ("物理与天文", "Physics & Astronomy", "物理・天文", None),
    "math": ("数学与统计", "Mathematics & Statistics", "数学・統計", None),
    "earth": ("地球与环境", "Earth & Environmental Sciences", "地球・環境科学", None),
    "engineering": ("工程技术", "Engineering", "工学", None),
    "social": ("人文社科", "Social Sciences & Humanities", "人文・社会科学", None),
}
JA = {
    "Geology & Geochemistry": "地質・地球化学", "Atmosphere & Climate": "大気・気候", "Ocean Sciences": "海洋科学",
    "Ecology & Environment": "生態・環境", "Remote Sensing & Geography": "リモートセンシング・地理",
    "General Earth Sciences": "地球科学総合", "Circuits & Devices": "集積回路・デバイス",
    "Photonics, Microwaves & Communications": "光・マイクロ波・通信", "Power & Energy": "電力・エネルギー",
    "Control": "制御", "Neuroscience": "神経科学", "Cell & Molecular Biology": "細胞・分子生物学",
    "Genetics & Genomics": "遺伝学・ゲノム", "Immunology": "免疫学", "Microbiology": "微生物学",
    "Plant Biology": "植物科学", "Evolution & Ecology": "進化・生態", "Biophysics": "生物物理",
    "Pure Mathematics": "純粋数学", "Applied & Computational Mathematics": "応用・計算数学",
    "Statistics & Probability": "統計・確率", "Optimization & Operations Research": "最適化・OR",
    "General": "総合", "Oncology": "腫瘍学", "Hematology": "血液学", "Cardiology": "循環器",
    "Endocrinology & Metabolism": "内分泌・代謝", "Respiratory Medicine": "呼吸器", "Gastroenterology": "消化器",
    "Particle & Nuclear Physics": "素粒子・原子核", "Astronomy & Astrophysics": "天文・天体物理",
    "Atomic, Molecular & Optical Physics": "原子・分子・光物理", "Plasma Physics": "プラズマ物理",
    "Psychology": "心理学", "Sociology": "社会学", "Political Science & International Relations": "政治学・国際関係",
    "Communication": "コミュニケーション", "Education": "教育学", "Linguistics": "言語学", "Humanities": "人文学",
}

HEADER = """# Converted from xzx34/conference-map disciplines/{src} (CC BY 4.0)
# https://github.com/xzx34/conference-map — data © Conference Map contributors, CC BY 4.0
# https://creativecommons.org/licenses/by/4.0/ . Changes: converted to the OiOi ConfMap schema
# (data/SCHEMA.md); places split into venue/city/country; deadlines split into date/time/timezone.
# Edit here from now on; re-running the importer needs --force.
"""


def tz_name(tz):
    if not tz:
        return None
    t = str(tz).strip()
    return "AoE" if t.upper() in ("UTC-12", "AOE") else t


def convert(path: str, geo: Geocoder) -> tuple[str, dict, list[str]]:
    doc = yaml.safe_load(open(path, encoding="utf-8"))
    d = doc["discipline"]
    slug = SLUG_MAP.get(d["slug"], d["slug"])
    zh, en, ja, parent = DISC_NAMES[slug]
    tags = {k: {"zh": v["zh"], "en": v["en"], "ja": JA.get(v["en"], v["en"])} for k, v in d["subs"].items()}
    out = {"discipline": {"slug": slug, "name_zh": zh, "name_en": en, "name_ja": ja}}
    if parent:
        out["discipline"]["parent"] = parent
    out["discipline"]["tags"] = tags
    problems = []
    series_out = []
    for s in doc.get("series") or []:
        sid = None
        eds = []
        for c in s.get("confs") or []:
            cid = str(c.get("id") or "")
            sid = sid or re.sub(r"-\d{4}$", "", cid) or re.sub(r"[^a-z0-9]+", "-", s["title"].lower()).strip("-")
            year = int(c["year"])
            start, end = parse_event_dates(str(c.get("date") or ""), year)
            parts, hybrid, online = split_place(str(c.get("place") or ""), geo.names_country)
            e = {"year": year, "start": start or "TBD", "end": end or start or "TBD"}
            if online:
                e.update(city="Online", country="TBD", format="virtual")
            elif not parts:
                e.update(city="TBD", country="TBD", format="in_person")
            else:
                loc = geo.locate(parts[0])
                if loc is None:
                    problems.append(f"{cid}: cannot locate {parts[0]!r}")
                    e.update(city="TBD", country="TBD")
                else:
                    segs = [x.strip() for x in parts[0].split(",") if x.strip()]
                    idx = next((i for i, x in enumerate(segs) if loc["city"].lower() in x.lower()), None)
                    venue = ", ".join(segs[:idx]) if idx else None
                    e.update(city=loc["city"], country=loc["cc"])
                    if venue:
                        e["venue"] = venue
                    e["lat"], e["lon"] = loc["lat"], loc["lon"]
                if len(parts) > 1:
                    e["notes"] = "Also held in: " + "; ".join(parts[1:])
                e["format"] = "hybrid" if hybrid else "in_person"
            if c.get("link"):
                e["url"] = c["link"]
            dls = []
            for t in c.get("timeline") or []:
                for k_in, k_out in (("abstract_deadline", "abstract"), ("deadline", "paper")):
                    raw = t.get(k_in)
                    if not raw or str(raw).upper() == "TBD":
                        continue
                    m = re.match(r"(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2}))?", str(raw))
                    if not m:
                        continue
                    dl = {"type": k_out, "date": m.group(1),
                          "time": f"{int(m.group(2)):02d}:{m.group(3)}" if m.group(2) else "23:59",
                          "timezone": tz_name(c.get("timezone")) or "UTC"}
                    if t.get("comment"):
                        dl["note"] = " ".join(str(t["comment"]).split())
                    dls.append(dl)
            if dls:
                e["deadlines"] = dls
            e["source"] = c.get("source") or c.get("link") or s.get("link")
            if c.get("checked"):
                e["checked"] = str(c["checked"])
            e["confidence"] = "high" if c.get("source") else "medium"
            eds.append(e)
        so = {"id": sid or re.sub(r"[^a-z0-9]+", "-", s["title"].lower()).strip("-"), "name": s["title"],
              "full_name_en": s.get("description"), "full_name_zh": s.get("title_zh"),
              "url": s.get("link"), "organizer": s.get("society"), "tags": [s["sub"]] if s.get("sub") else [],
              "tier": int(s.get("tier") or 2)}
        if s.get("checked"):
            so["checked"] = str(s["checked"])
        so["editions"] = eds
        series_out.append(so)
    out["series"] = series_out
    return slug, out, problems


class Dumper(yaml.SafeDumper):
    pass


def _str(d, v):
    style = '"' if re.search(r": |^[\d\-]|#|^\W", v) and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v) else None
    if re.fullmatch(r"\d{2}:\d{2}", v):
        style = '"'
    return d.represent_scalar("tag:yaml.org,2002:str", v, style=style)


Dumper.add_representer(str, _str)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src", help="path to conference-map/disciplines")
    ap.add_argument("--out", default=os.path.join(ROOT, "data", "disciplines"))
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    ov_path = os.path.join(ROOT, "data", "geo_overrides.yml")
    geo = Geocoder(yaml.safe_load(open(ov_path)) if os.path.exists(ov_path) else {})
    for path in sorted(glob.glob(os.path.join(args.src, "*.yml"))):
        slug, out, problems = convert(path, geo)
        target = os.path.join(args.out, f"{slug}.yml")
        if os.path.exists(target) and not args.force:
            print(f"skip {target} (exists; use --force)")
            continue
        with open(target, "w", encoding="utf-8") as fh:
            fh.write(HEADER.format(src=os.path.basename(path)))
            yaml.dump(out, fh, Dumper=Dumper, allow_unicode=True, sort_keys=False, width=110)
        n = sum(len(s["editions"]) for s in out["series"])
        print(f"wrote {target}: {len(out['series'])} series, {n} editions")
        for p in problems:
            print("   ! " + p)


if __name__ == "__main__":
    main()
