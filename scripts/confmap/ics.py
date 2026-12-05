"""Minimal RFC 5545 writer (no dependency)."""
from __future__ import annotations

import datetime as dt

DL_LABEL = {
    "abstract": "Abstract deadline", "paper": "Paper deadline", "late_breaking": "Late-breaking deadline",
    "early_bird_registration": "Early-bird registration", "registration": "Registration deadline",
}


def esc(s: str) -> str:
    return (str(s or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
            .replace("\r\n", "\\n").replace("\n", "\\n"))


def fold(line: str) -> str:
    """Fold lines longer than 75 octets."""
    b = line.encode("utf-8")
    if len(b) <= 75:
        return line
    out, cur = [], b""
    for ch in line:
        cb = ch.encode("utf-8")
        if len(cur) + len(cb) > (75 if not out else 74):
            out.append(cur.decode("utf-8"))
            cur = b""
        cur += cb
    out.append(cur.decode("utf-8"))
    return "\r\n ".join(out)


def _d(s: str) -> str:
    return s.replace("-", "")


def calendar(name: str, confs: list[dict], stamp: str = "20260101T000000Z") -> str:
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//OiOi Academy//OiOi ConfMap//EN",
             "CALSCALE:GREGORIAN", "METHOD:PUBLISH", f"X-WR-CALNAME:{esc(name)}",
             "X-PUBLISHED-TTL:PT12H", "REFRESH-INTERVAL;VALUE=DURATION:PT12H"]
    for c in confs:
        where = ", ".join(x for x in (c.get("venue"), c.get("city"), c.get("country_name")) if x and x != "TBD")
        desc = "\n".join(x for x in (c.get("full_name_en"), c.get("full_name_zh"), c.get("url"),
                                     f"Source: {c.get('source')}" if c.get("source") else "") if x)
        if c.get("start") and c["start"] != "TBD":
            end = c.get("end") if c.get("end") and c["end"] != "TBD" else c["start"]
            end_ex = (dt.date.fromisoformat(end) + dt.timedelta(days=1)).isoformat()
            lines += ["BEGIN:VEVENT", f"UID:{c['id']}@confmap.oioi-academy.com", f"DTSTAMP:{stamp}",
                      f"DTSTART;VALUE=DATE:{_d(c['start'])}", f"DTEND;VALUE=DATE:{_d(end_ex)}",
                      fold(f"SUMMARY:{esc(c['name'] + ' ' + str(c['year']))}")]
            if where:
                lines.append(fold(f"LOCATION:{esc(where)}"))
            if c.get("url"):
                lines.append(fold(f"URL:{c['url']}"))
            lines += [fold(f"DESCRIPTION:{esc(desc)}"), "TRANSP:TRANSPARENT", "END:VEVENT"]
        for i, d in enumerate(c.get("deadlines") or []):
            if not d.get("utc"):
                continue
            t = dt.datetime.strptime(d["utc"], "%Y-%m-%dT%H:%M:%SZ")
            label = DL_LABEL.get(d["type"], d["type"])
            lines += ["BEGIN:VEVENT", f"UID:{c['id']}-{d['type']}-{i}@confmap.oioi-academy.com",
                      f"DTSTAMP:{stamp}", f"DTSTART:{t.strftime('%Y%m%dT%H%M%SZ')}",
                      f"DTEND:{t.strftime('%Y%m%dT%H%M%SZ')}",
                      fold(f"SUMMARY:{esc('⏰ ' + c['name'] + ' ' + str(c['year']) + ' · ' + label)}"),
                      fold(f"DESCRIPTION:{esc((d.get('note') or '') + chr(10) + (c.get('url') or ''))}"),
                      "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-P3D",
                      fold(f"DESCRIPTION:{esc(c['name'] + ' ' + label)}"), "END:VALARM", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"
