#!/usr/bin/env python3
"""List curated conference data that is due for a check against official pages.

Reasons
  deadline_near   a deadline within ±7 days of today (organisers extend them)
  tbd             an upcoming edition whose date, city or a deadline is still TBD
  no_next         every edition of a series has ended and no next one is listed
  no_deadlines    an upcoming edition (more than 30 days away) with no deadline at all
  tz_unknown      a deadline whose time zone was not stated

An item is skipped when it was `checked:` in the last 30 days (2 days for deadline_near).
CS is maintained upstream in ccf-deadlines and is not scanned.

    python scripts/check_stale.py              # markdown report (for the data-update issue)
    python scripts/check_stale.py --json       # machine-readable, used by verify_llm.py
    python scripts/check_stale.py --today 2027-01-01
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

from confmap.model import ROOT, is_tbd, load_yaml, normalise_doc  # noqa: E402

LABEL = {
    "deadline_near": "Deadline within ±7 days — check for extensions",
    "tbd": "Upcoming edition still has TBD fields",
    "no_next": "Series has ended with no next edition listed",
    "no_deadlines": "Upcoming edition lists no deadlines",
    "tz_unknown": "Deadline time zone not stated",
}


def _d(s):
    try:
        return dt.date.fromisoformat(str(s)[:10])
    except (TypeError, ValueError):
        return None


def fresh(checked, today, days):
    c = _d(checked)
    return c is not None and (today - c).days < days


def scan(data_dir: str | None = None, today: dt.date | None = None) -> list[dict]:
    today = today or dt.date.today()
    data_dir = data_dir or os.path.join(ROOT, "data")
    items = []
    for path in sorted(glob.glob(os.path.join(data_dir, "disciplines", "*.yml"))):
        if os.path.basename(path).startswith("_"):
            continue
        rel = os.path.relpath(path, ROOT)
        doc = normalise_doc(load_yaml(path), path, [])
        for s in doc.get("series") or []:
            eds = s.get("editions") or []
            ends = [_d(e.get("end")) or _d(e.get("start")) for e in eds]
            future = [e for e, en in zip(eds, ends) if en is None or en >= today]
            if eds and not future and not fresh(s.get("checked"), today, 30):
                items.append({"reason": "no_next", "file": rel, "series": s["id"], "name": s.get("name"),
                              "year": None, "url": s.get("url"), "source": None})
            for e in future:
                base = {"file": rel, "series": s["id"], "name": s.get("name"), "year": e.get("year"),
                        "url": e.get("url") or s.get("url"), "source": e.get("source")}
                checked = e.get("checked")
                near = []
                for x in e.get("deadlines") or []:
                    xd = _d(x.get("date"))
                    if xd and abs((xd - today).days) <= 7:
                        near.append(f"{x.get('type')} {x.get('date')}")
                if near and not fresh(checked, today, 2):
                    items.append(dict(base, reason="deadline_near", detail=", ".join(near)))
                if fresh(checked, today, 30):
                    continue
                tbd = [k for k in ("start", "city") if is_tbd(e.get(k))]
                tbd += [f"deadline {x.get('type')}" for x in e.get("deadlines") or [] if is_tbd(x.get("date"))]
                if tbd:
                    items.append(dict(base, reason="tbd", detail=", ".join(tbd)))
                st = _d(e.get("start"))
                if not (e.get("deadlines") or []) and st and (st - today).days > 30:
                    items.append(dict(base, reason="no_deadlines", detail=""))
                tzu = [x.get("type") for x in e.get("deadlines") or []
                       if _d(x.get("date")) and _d(x.get("date")) >= today
                       and (x.get("timezone") is None or is_tbd(x.get("timezone")))]
                if tzu:
                    items.append(dict(base, reason="tz_unknown", detail=", ".join(tzu)))
    order = list(LABEL)
    items.sort(key=lambda i: (order.index(i["reason"]), i["file"], i["series"], i["year"] or 0))
    return items


def markdown(items: list[dict], today: dt.date) -> str:
    if not items:
        return f"Nothing is due for a check ({today.isoformat()}). 🎉\n"
    out = [f"Automatically maintained by `scripts/check_stale.py` — {len(items)} item(s) on {today.isoformat()}.",
           "", "After checking an edition on its official page, set `checked: YYYY-MM-DD` on it "
           "(even if nothing changed). Every changed edition must keep an official `source`.", ""]
    for reason, label in LABEL.items():
        group = [i for i in items if i["reason"] == reason]
        if not group:
            continue
        out += [f"### {label} ({len(group)})", ""]
        for i in group[:80]:
            yr = f" {i['year']}" if i.get("year") else ""
            det = f" — {i['detail']}" if i.get("detail") else ""
            link = i.get("source") or i.get("url") or ""
            out.append(f"- [ ] **{i['name']}{yr}** (`{i['file']}` · `{i['series']}`){det} {link}".rstrip())
        if len(group) > 80:
            out.append(f"- … and {len(group) - 80} more")
        out.append("")
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--today")
    ap.add_argument("--out")
    a = ap.parse_args()
    today = dt.date.fromisoformat(a.today) if a.today else dt.date.today()
    items = scan(today=today)
    text = json.dumps(items, ensure_ascii=False, indent=1) if a.json else markdown(items, today)
    if a.out:
        open(a.out, "w", encoding="utf-8").write(text)
    else:
        print(text)


if __name__ == "__main__":
    main()
