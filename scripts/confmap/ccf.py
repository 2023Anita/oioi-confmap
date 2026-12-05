"""Convert ccfddl/ccf-deadlines (MIT) into OiOi ConfMap series/editions.

Keeps the CCF / CORE / Tsinghua TH-CPL ranks of every series. The upstream
licence is copied next to the generated cs.json on every build; the build stops
when that licence is gone or no longer MIT (same rule as xzx34/conference-map).
"""
from __future__ import annotations

import glob
import os
import re
import sys

import yaml

from .geoparse import Geocoder, parse_event_dates, split_place

CS_TAGS = {
    "AI": {"zh": "人工智能", "en": "AI", "ja": "人工知能"},
    "CG": {"zh": "图形与多媒体", "en": "Graphics & Multimedia", "ja": "グラフィックス"},
    "CT": {"zh": "计算理论", "en": "Theory", "ja": "計算理論"},
    "DB": {"zh": "数据库与数据挖掘", "en": "Databases & Data Mining", "ja": "データベース"},
    "DS": {"zh": "体系结构与并行计算", "en": "Architecture & Parallel", "ja": "アーキテクチャ"},
    "HI": {"zh": "人机交互", "en": "HCI", "ja": "HCI"},
    "MX": {"zh": "交叉与综合", "en": "Interdisciplinary", "ja": "学際"},
    "NW": {"zh": "计算机网络", "en": "Networking", "ja": "ネットワーク"},
    "SC": {"zh": "网络与信息安全", "en": "Security", "ja": "セキュリティ"},
    "SE": {"zh": "软件与系统", "en": "Software, Systems & PL", "ja": "ソフトウェア"},
}

LICENSE_HEAD = """\
public/api/v1/cs.json (and the CS records in all.json / ics/cs.ics) are converted from
the conference data of ccfddl/ccf-deadlines (https://github.com/ccfddl/ccf-deadlines)
and keep its MIT licence. The text below is copied from that repository at build time.

---

"""


def copy_license(src: str, out_dir: str):
    text = ""
    for name in ("LICENSE", "LICENSE.md", "LICENSE.txt"):
        p = os.path.join(src, name)
        if os.path.exists(p):
            text = open(p, encoding="utf-8").read()
            break
    if "Permission is hereby granted, free of charge" not in " ".join(text.split()):
        sys.exit(f"error: the licence of {src} is missing or no longer MIT. Read the new terms "
                 "before syncing computer science again.")
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "ccf-deadlines-LICENSE.txt"), "w", encoding="utf-8") as fh:
        fh.write(LICENSE_HEAD + text.rstrip() + "\n")


def _tz(name: str | None) -> str:
    n = (name or "UTC").strip()
    if n.upper() in ("UTC-12", "UTC-12:00", "AOE", "GMT-12"):
        return "AoE"
    return n


def _split_dt(raw: str):
    m = re.match(r"(\d{4}-\d{2}-\d{2})(?:[ T]+(\d{1,2}):(\d{2}))?", raw or "")
    if not m:
        return None, None
    return m.group(1), (f"{int(m.group(2)):02d}:{m.group(3)}" if m.group(2) else None)


def load(src: str, min_year: int, geo: Geocoder, unresolved: dict) -> list[dict]:
    """Return a list of series dicts in our (normalised) schema."""
    out = []
    files = sorted(glob.glob(os.path.join(src, "conference", "*", "*.yml")))
    for f in files:
        if os.path.basename(f) == "types.yml":
            continue
        for s in yaml.safe_load(open(f, encoding="utf-8")) or []:
            r = s.get("rank") or {}
            rank = {
                "ccf": r.get("ccf") if r.get("ccf") in ("A", "B", "C") else "N",
                "core": r.get("core") if r.get("core") in ("A*", "A", "B", "C") else "N",
                "thcpl": r.get("thcpl") if r.get("thcpl") in ("A", "B") else "N",
            }
            sid = re.sub(r"[^a-z0-9]+", "-", str(s.get("dblp") or s.get("title")).lower()).strip("-")
            eds = []
            for c in s.get("confs") or []:
                year = int(c.get("year") or 0)
                if year < min_year:
                    continue
                parts, hybrid, online = split_place(str(c.get("place") or ""), geo.names_country)
                loc = None
                if parts:
                    loc = geo.locate(parts[0])
                    if loc is None:
                        unresolved.setdefault(parts[0], []).append(str(c.get("id")))
                start, end = parse_event_dates(str(c.get("date") or ""), year)
                tz = _tz(c.get("timezone"))
                dls = []
                for t in c.get("timeline") or []:
                    for k_in, k_out in (("abstract_deadline", "abstract"), ("deadline", "paper")):
                        raw = t.get(k_in)
                        if raw is None or str(raw).strip().upper() == "TBD":
                            continue
                        d, tm = _split_dt(str(raw))
                        if d:
                            dls.append({"type": k_out, "date": d, "time": tm or "23:59", "timezone": tz,
                                        "note": t.get("comment") or None})
                venue = None
                if loc and parts:
                    segs = [x.strip() for x in parts[0].split(",")]
                    if len(segs) > 2 and segs[0].lower() != loc["city"].lower():
                        venue = segs[0]
                eds.append({
                    "year": year,
                    "start": start or "TBD", "end": end or start or "TBD",
                    "city": loc["city"] if loc else ("Online" if online else "TBD"),
                    "country": loc["cc"] if loc else ("TBD"),
                    "venue": venue,
                    "lat": loc["lat"] if loc else None, "lon": loc["lon"] if loc else None,
                    "format": "virtual" if online else ("hybrid" if hybrid else "in_person"),
                    "url": c.get("link") or s.get("link"),
                    "deadlines": dls,
                    "source": c.get("link") or "https://github.com/ccfddl/ccf-deadlines",
                    "confidence": "medium",
                    "_id": str(c.get("id") or f"{sid}{year}"),
                    "_place": str(c.get("place") or ""),
                })
            if eds:
                out.append({
                    "id": sid, "name": s.get("title"), "full_name_en": s.get("description"),
                    "full_name_zh": None, "url": None, "organizer": None,
                    "tags": [s.get("sub")] if s.get("sub") else [], "rank": rank, "editions": eds,
                })
    return out
