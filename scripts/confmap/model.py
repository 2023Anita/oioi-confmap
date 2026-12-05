"""Load, normalise and validate curated discipline YAML files (data/disciplines/*.yml)."""
from __future__ import annotations

import datetime as dt
import json
import os
import re
from typing import Any

import yaml

from .geoparse import tz_of

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SCHEMA_PATH = os.path.join(ROOT, "data", "schema", "discipline.schema.json")

DEADLINE_TYPES = ("abstract", "paper", "late_breaking", "early_bird_registration", "registration")
DEADLINE_ALIASES = {
    "abstract_deadline": "abstract", "abstracts": "abstract", "abstract_submission": "abstract",
    "deadline": "paper", "full_paper": "paper", "paper_deadline": "paper", "manuscript": "paper",
    "late-breaking": "late_breaking", "late_breaking_abstract": "late_breaking", "lba": "late_breaking",
    "early_bird": "early_bird_registration", "early-bird": "early_bird_registration",
    "early_registration": "early_bird_registration", "earlybird": "early_bird_registration",
    "registration_deadline": "registration",
}
FORMAT_ALIASES = {
    "in-person": "in_person", "in person": "in_person", "onsite": "in_person", "on-site": "in_person",
    "offline": "in_person", "physical": "in_person", "online": "virtual", "remote": "virtual",
}
TBD = {"tbd", "tba", "tbc", "", "none", "null"}


class StringDateLoader(yaml.SafeLoader):
    """SafeLoader that leaves dates/timestamps as strings."""


StringDateLoader.yaml_implicit_resolvers = {
    k: [(tag, rx) for tag, rx in v if tag != "tag:yaml.org,2002:timestamp"]
    for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()
}


def load_yaml(path: str) -> Any:
    with open(path, encoding="utf-8") as fh:
        return yaml.load(fh, Loader=StringDateLoader)


def is_tbd(v) -> bool:
    return v is None or (isinstance(v, str) and v.strip().lower() in TBD)


def norm_time(v) -> str | None:
    """'23:59', 1439 (YAML 1.1 sexagesimal of unquoted 23:59), '11:59 PM' → 'HH:MM'."""
    if v is None or v == "":
        return None
    if isinstance(v, int):
        return f"{v // 60:02d}:{v % 60:02d}"
    s = str(v).strip()
    m = re.fullmatch(r"(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])?\.?m?\.?", s, re.I)
    if not m:
        return s  # left for the validator to reject
    h, mi = int(m.group(1)), int(m.group(2))
    if m.group(4):
        h = h % 12 + (12 if m.group(4).lower() == "p" else 0)
    return f"{h:02d}:{mi:02d}"


def norm_date(v) -> str | None:
    if is_tbd(v):
        return None if v is None else "TBD"
    s = str(v).strip()
    m = re.match(r"^(\d{4}-\d{2}-\d{2})", s)
    return m.group(1) if m else s


def deadline_utc(date: str | None, time: str | None, tzname: str | None, where: str = "") -> str | None:
    """Local deadline → ISO UTC string. A missing time means 23:59 local."""
    if not date or is_tbd(date):
        return None
    try:
        d = dt.date.fromisoformat(date)
    except ValueError:
        return None
    hh, mm = (time or "23:59").split(":")[:2]
    if is_tbd(tzname) or str(tzname).strip().lower() in ("unknown", "local"):
        # Time zone not stated: count down to the earliest moment the date can end anywhere (UTC+14),
        # so nobody is late because of us.
        tz = dt.timezone(dt.timedelta(hours=14))
    else:
        tz = tz_of(tzname or "UTC", where)
    local = dt.datetime(d.year, d.month, d.day, int(hh), int(mm), tzinfo=tz)
    return local.astimezone(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def normalise_doc(doc: dict, path: str, notes: list[str]) -> dict:
    """Apply tolerated aliases so slightly different spellings still validate."""
    doc = dict(doc or {})
    d = dict(doc.get("discipline") or {})
    if "name" in d and "name_zh" not in d:
        d["name_zh"] = d.pop("name")
    if "subs" in d and "tags" not in d:
        d["tags"] = d.pop("subs")
    if not d.get("slug"):
        d["slug"] = os.path.splitext(os.path.basename(path))[0]
    doc["discipline"] = d
    out_series = []
    for s in doc.get("series") or []:
        s = dict(s)
        if "editions" not in s and "confs" in s:
            s["editions"] = s.pop("confs")
        if "name" not in s and "title" in s:
            s["name"] = s.pop("title")
        for a, b in (("link", "url"), ("society", "organizer"), ("description", "full_name_en"),
                     ("title_zh", "full_name_zh")):
            if a in s and b not in s:
                s[b] = s.pop(a)
        if not s.get("id") and s.get("name"):
            s["id"] = re.sub(r"[^a-z0-9]+", "-", str(s["name"]).lower()).strip("-")
        if s.get("tags") is not None and not isinstance(s["tags"], list):
            s["tags"] = [str(s["tags"])]
        if s.get("checked") is not None:
            s["checked"] = norm_date(s["checked"])
        if "note" in s and "notes" not in s:
            s["notes"] = s.pop("note")
        eds = []
        for e in s.get("editions") or []:
            e = dict(e)
            for k in ("start", "end", "checked"):
                if k in e:
                    e[k] = norm_date(e[k])
            if isinstance(e.get("year"), str) and e["year"].isdigit():
                e["year"] = int(e["year"])
            if e.get("country") and isinstance(e["country"], str):
                e["country"] = "TBD" if is_tbd(e["country"]) else e["country"].strip().upper()
            fmt = e.get("format")
            if isinstance(fmt, str):
                f = fmt.strip().lower()
                e["format"] = FORMAT_ALIASES.get(f, f.replace("-", "_").replace(" ", "_"))
            if "link" in e and "url" not in e:
                e["url"] = e.pop("link")
            if "note" in e and "notes" not in e:
                e["notes"] = e.pop("note")
            if e.get("cme") is True:
                e["cme"] = "CME"
            elif e.get("cme") is False or is_tbd(e.get("cme")) or str(e.get("cme")).lower() in ("unknown", "n/a", "no"):
                e["cme"] = None
            dls = []
            for x in e.get("deadlines") or []:
                x = dict(x)
                t = str(x.get("type") or "").strip().lower()
                if t not in DEADLINE_TYPES and t in DEADLINE_ALIASES:
                    notes.append(f"{path}: deadline type {t!r} read as {DEADLINE_ALIASES[t]!r}")
                    t = DEADLINE_ALIASES[t]
                x["type"] = t
                x["date"] = norm_date(x.get("date"))
                if "time" in x:
                    x["time"] = norm_time(x.get("time"))
                if "tz" in x and "timezone" not in x:
                    x["timezone"] = x.pop("tz")
                if "comment" in x and "note" not in x:
                    x["note"] = x.pop("comment")
                dls.append(x)
            if "deadlines" in e or dls:
                e["deadlines"] = dls
            eds.append(e)
        s["editions"] = eds
        out_series.append(s)
    doc["series"] = out_series
    return doc


_validator = None


def validator():
    global _validator
    if _validator is None:
        import jsonschema
        with open(SCHEMA_PATH, encoding="utf-8") as fh:
            _validator = jsonschema.Draft202012Validator(json.load(fh))
    return _validator


def validate(doc: dict, path: str) -> list[str]:
    errs = []
    for e in sorted(validator().iter_errors(doc), key=lambda e: list(e.absolute_path)):
        loc = "/".join(str(p) for p in e.absolute_path)
        errs.append(f"{os.path.relpath(path, ROOT)}: {loc}: {e.message}")
    seen = set()
    for s in doc.get("series") or []:
        if s.get("id") in seen:
            errs.append(f"{os.path.relpath(path, ROOT)}: duplicate series id {s.get('id')!r}")
        seen.add(s.get("id"))
        for e in s.get("editions") or []:
            st, en = e.get("start"), e.get("end")
            if st and en and not is_tbd(st) and not is_tbd(en) and en < st:
                errs.append(f"{os.path.relpath(path, ROOT)}: {s.get('id')} {e.get('year')}: end before start")
            for x in e.get("deadlines") or []:
                if x.get("date") and not is_tbd(x.get("date")) and x.get("timezone") is None:
                    errs.append(f"{os.path.relpath(path, ROOT)}: {s.get('id')} {e.get('year')}: "
                                f"deadline {x.get('type')} has no timezone")
    return errs
