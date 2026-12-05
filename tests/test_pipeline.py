import datetime as dt
import glob
import json
import os
import sys

import pytest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts"))

from confmap import ics  # noqa: E402
from confmap.geoparse import Geocoder, parse_event_dates, split_place  # noqa: E402
from confmap.model import deadline_utc, load_yaml, norm_time, normalise_doc, validate  # noqa: E402

import build_data  # noqa: E402
import check_stale  # noqa: E402


@pytest.fixture(scope="module")
def geo():
    import yaml
    return Geocoder(yaml.safe_load(open(os.path.join(ROOT, "data", "geo_overrides.yml"))) or {})


# ---------------------------------------------------------------- geocoding
@pytest.mark.parametrize("city,cc,lat,lon", [
    ("San Francisco", "US", 37.77, -122.42),
    ("Kobe", "JP", 34.69, 135.18),
    ("Hangzhou", "CN", 30.29, 120.16),
    ("Vienna", "AT", 48.21, 16.37),
    ("Cambridge", "GB", 52.2, 0.12),
    ("Cambridge", "US", 42.37, -71.11),
])
def test_locate_city(geo, city, cc, lat, lon):
    r = geo.locate_city(city, cc)
    assert r and r["cc"] == cc
    assert abs(r["lat"] - lat) < 0.3 and abs(r["lon"] - lon) < 0.3


def test_locate_city_tbd_and_online(geo):
    assert geo.locate_city("TBD", "US") is None
    assert geo.locate_city("Online", None) is None


def test_override_wins(geo):
    r = geo.locate_city("Bali", "ID")
    assert r and r["city"].startswith("Bali")


def test_free_text_places(geo):
    assert geo.locate("IFEMA Madrid, Madrid, Spain")["cc"] == "ES"
    assert geo.locate("San Juan, Puerto Rico, USA")["cc"] == "PR"
    assert geo.locate("Hong Kong, China")["cc"] == "HK"
    assert geo.locate("Atlanta, Georgia, USA")["cc"] == "US"
    assert split_place("Online") == ([], False, True)
    parts, hybrid, online = split_place("Vienna, Austria (hybrid)")
    assert parts == ["Vienna, Austria"] and hybrid and not online


def test_event_dates():
    assert parse_event_dates("June 29-July 1, 2026", 2026) == ("2026-06-29", "2026-07-01")
    assert parse_event_dates("December 28 - January 3, 2027", 2027) == ("2026-12-28", "2027-01-03")
    assert parse_event_dates("TBD", 2027) == (None, None)


# ---------------------------------------------------------------- time zones
def test_deadline_utc():
    assert deadline_utc("2027-03-31", "23:59", "America/Chicago") == "2027-04-01T04:59:00Z"
    assert deadline_utc("2027-01-15", "23:59", "AoE") == "2027-01-16T11:59:00Z"
    assert deadline_utc("2027-01-15", None, "UTC+8") == "2027-01-15T15:59:00Z"
    assert deadline_utc("2027-07-01", "12:00", "Europe/Paris") == "2027-07-01T10:00:00Z"  # CEST
    # unknown zone: earliest possible end of that date (UTC+14)
    assert deadline_utc("2027-01-15", "23:59", "TBD") == "2027-01-15T09:59:00Z"
    assert deadline_utc("TBD", "23:59", "UTC") is None


def test_norm_time_sexagesimal():
    assert norm_time(1439) == "23:59"      # YAML 1.1 reads unquoted 23:59 as 1439
    assert norm_time("11:59 PM") == "23:59"
    assert norm_time("09:00") == "09:00"


# ---------------------------------------------------------------- schema
def test_all_curated_files_validate():
    files = [p for p in glob.glob(os.path.join(ROOT, "data", "disciplines", "*.yml"))
             if not os.path.basename(p).startswith("_")]
    assert files
    for p in files:
        doc = normalise_doc(load_yaml(p), p, [])
        assert validate(doc, p) == [], p


def test_schema_rejects_bad_edition(tmp_path):
    bad = {"discipline": {"slug": "x", "name_en": "X"},
           "series": [{"id": "s", "name": "S", "editions": [
               {"year": 2027, "start": "2027-05-02", "end": "2027-05-01", "country": "usa",
                "format": "in person", "deadlines": [{"type": "abstract", "date": "2027-01-01"}]}]}]}
    p = str(tmp_path / "x.yml")
    errs = validate(normalise_doc(bad, p, []), p)
    text = "\n".join(errs)
    assert "source" in text            # every edition must keep a source
    assert "end before start" in text
    assert "timezone" in text
    assert "pattern" in text or "USA" in text


def test_every_edition_has_official_source():
    for p in glob.glob(os.path.join(ROOT, "data", "disciplines", "*.yml")):
        doc = normalise_doc(load_yaml(p), p, [])
        for s in doc["series"]:
            for e in s["editions"]:
                assert str(e.get("source", "")).startswith("http"), (p, s["id"], e.get("year"))


# ---------------------------------------------------------------- build
def test_build_outputs(tmp_path):
    out = tmp_path / "api"
    res = build_data.main(["--out", str(out), "--src", str(tmp_path / "no-ccf"), "--min-year", "2026"])
    assert res["errors"] == []
    meta = json.load(open(out / "meta.json"))
    slugs = [t["slug"] for t in meta["tabs"]]
    assert slugs[0] == "medicine" and "life" in slugs
    med = json.load(open(out / "medicine.json"))
    assert med["conferences"], "medicine tab must contain its children"
    assert {c["parent"] for c in med["conferences"]} <= {"medicine", None}
    for c in med["conferences"]:
        assert c["source"].startswith("http")
        for d in c["deadlines"]:
            assert d["utc"] is None or d["utc"].endswith("Z")
    countries = json.load(open(out / "countries.json"))["countries"]
    assert all(len(c["code"]) == 2 for c in countries)
    assert (out / "ics" / "medicine.ics").read_text().startswith("BEGIN:VCALENDAR")
    # second run with identical input changes nothing (stable `generated`)
    before = (out / "meta.json").read_text()
    build_data.main(["--out", str(out), "--src", str(tmp_path / "no-ccf"), "--min-year", "2026"])
    assert (out / "meta.json").read_text() == before


def test_ics_writer():
    c = {"id": "x-2027", "name": "X Congress", "year": 2027, "start": "2027-05-01", "end": "2027-05-03",
         "city": "Kobe", "country_name": "Japan", "url": "https://x.org", "source": "https://x.org",
         "full_name_en": "X, the congress; with commas", "deadlines": [
             {"type": "abstract", "utc": "2027-01-15T14:59:00Z", "note": None}]}
    out = ics.calendar("t", [c])
    assert "DTSTART;VALUE=DATE:20270501" in out and "DTEND;VALUE=DATE:20270504" in out
    assert "DTSTART:20270115T145900Z" in out
    assert "X\\, the congress\\; with commas" in out
    assert all(len(line.encode()) <= 75 for line in out.split("\r\n"))


# ---------------------------------------------------------------- stale check
def test_check_stale(tmp_path):
    d = tmp_path / "data" / "disciplines"
    d.mkdir(parents=True)
    (d / "t.yml").write_text("""
discipline: {slug: t, name_en: T}
series:
  - id: near
    name: Near
    editions:
      - {year: 2027, start: 2027-06-01, end: 2027-06-03, city: Kobe, country: JP, source: https://a.org,
         deadlines: [{type: abstract, date: 2027-01-12, timezone: Asia/Tokyo}]}
  - id: old
    name: Old
    editions:
      - {year: 2026, start: 2026-03-01, end: 2026-03-02, city: Kobe, country: JP, source: https://a.org}
  - id: tbd
    name: Tbd
    editions:
      - {year: 2028, start: TBD, end: TBD, city: TBD, country: TBD, source: https://a.org}
  - id: fresh
    name: Fresh
    editions:
      - {year: 2028, start: TBD, end: TBD, city: TBD, country: TBD, source: https://a.org, checked: 2027-01-05}
""")
    items = check_stale.scan(str(tmp_path / "data"), today=dt.date(2027, 1, 10))
    reasons = {(i["series"], i["reason"]) for i in items}
    assert ("near", "deadline_near") in reasons
    assert ("old", "no_next") in reasons
    assert ("tbd", "tbd") in reasons
    assert not any(s == "fresh" for s, _ in reasons)
    assert "Deadline within" in check_stale.markdown(items, dt.date(2027, 1, 10))
