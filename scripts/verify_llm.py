#!/usr/bin/env python3
"""Optional: let an LLM re-check stale editions against their official pages.

Used by .github/workflows/verify.yml, which opens a pull request with the result.
It NEVER merges anything: a maintainer reviews every PR.

Safety rules enforced here (not left to the model):
  * only editions listed by check_stale.py are touched; nothing is deleted
  * the model only sees the official page text we fetched (no browsing, no tools)
  * every changed field must come with a verbatim quote that is found again in the fetched page
    text; otherwise the change is dropped and only `checked:` is NOT written either
  * every changed edition keeps (or gets) an http(s) `source`
  * the result must still validate (build_data.py --strict runs afterwards in the workflow)

Env
  OPENAI_API_KEY or OPENROUTER_API_KEY   (one is required)
  LLM_BASE_URL   default https://api.openai.com/v1 (or https://openrouter.ai/api/v1 with OpenRouter)
  LLM_MODEL      default gpt-4o-mini (OpenRouter: openai/gpt-4o-mini)
  VERIFY_LIMIT   max editions per run (default 12)

    python scripts/verify_llm.py --report verify-report.md [--dry-run]
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import re
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from check_stale import scan  # noqa: E402
from confmap.model import ROOT  # noqa: E402

UA = "Mozilla/5.0 (compatible; OiOiConfMapVerifier/1.0; +https://github.com/2023anita/oioi-confmap)"
FIELDS = ("start", "end", "city", "country", "venue", "format")

PROMPT = """You check one academic conference edition against text copied from its official web page.
Today is {today}. Current data (YAML-like JSON):
{current}

Official page text ({url}):
<<<
{page}
>>>

Reply with JSON only:
{{"status": "unchanged" | "update" | "cannot_verify",
  "changes": {{"start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "city": "...", "country": "ISO2", "venue": "...",
              "format": "in_person|hybrid|virtual"}},
  "deadlines": [{{"type": "abstract|paper|late_breaking|early_bird_registration|registration",
                 "date": "YYYY-MM-DD", "time": "HH:MM", "timezone": "IANA zone or AoE", "quote": "..."}}],
  "evidence": {{"<field>": "<verbatim quote from the page text proving it>"}},
  "reason": "one sentence"}}
Rules: only include fields that differ from the current data AND are stated on this page for THIS year's
edition. Copy quotes verbatim (no paraphrase). Include a deadline only if the page states its time zone
(or says all deadlines use one zone). If the page is about another year or unclear, use "cannot_verify".
Never guess."""


def fetch_text(url: str, limit: int = 24000) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=25) as r:
        ctype = r.headers.get("content-type", "")
        if "html" not in ctype and "text" not in ctype:
            return ""
        raw = r.read(2_000_000).decode(r.headers.get_content_charset() or "utf-8", "replace")
    raw = re.sub(r"(?is)<(script|style|noscript|svg).*?</\1>", " ", raw)
    txt = html.unescape(re.sub(r"(?s)<[^>]+>", " ", raw))
    return re.sub(r"\s+", " ", txt).strip()[:limit]


def squash(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip().lower()


def ask_llm(prompt: str) -> dict:
    key = os.environ.get("OPENAI_API_KEY") or os.environ.get("OPENROUTER_API_KEY")
    if not key:
        sys.exit("error: set OPENAI_API_KEY or OPENROUTER_API_KEY")
    openrouter = not os.environ.get("OPENAI_API_KEY")
    base = os.environ.get("LLM_BASE_URL") or ("https://openrouter.ai/api/v1" if openrouter else "https://api.openai.com/v1")
    model = os.environ.get("LLM_MODEL") or ("openai/gpt-4o-mini" if openrouter else "gpt-4o-mini")
    body = json.dumps({"model": model, "temperature": 0, "response_format": {"type": "json_object"},
                       "messages": [{"role": "user", "content": prompt}]}).encode()
    req = urllib.request.Request(base.rstrip("/") + "/chat/completions", data=body, headers={
        "Authorization": f"Bearer {key}", "Content-Type": "application/json",
        "HTTP-Referer": "https://github.com/2023anita/oioi-confmap", "X-Title": "OiOi ConfMap verify"})
    with urllib.request.urlopen(req, timeout=120) as r:
        out = json.load(r)
    text = out["choices"][0]["message"]["content"]
    m = re.search(r"\{.*\}", text, re.S)
    return json.loads(m.group(0)) if m else {"status": "cannot_verify", "reason": "no JSON"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--report", default="verify-report.md")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limit", type=int, default=int(os.environ.get("VERIFY_LIMIT", "12")))
    a = ap.parse_args()
    try:
        from ruamel.yaml import YAML
    except ImportError:
        sys.exit("error: pip install ruamel.yaml (keeps YAML comments when writing)")
    yml = YAML()
    yml.preserve_quotes = True
    yml.width = 4096
    today = dt.date.today()
    items = [i for i in scan(today=today) if i.get("year") and i["reason"] in ("deadline_near", "tbd", "no_deadlines", "tz_unknown")]
    seen, todo = set(), []
    for i in items:
        k = (i["file"], i["series"], i["year"])
        if k not in seen:
            seen.add(k)
            todo.append(i)
    todo = todo[: a.limit]
    report = [f"# LLM verification {today.isoformat()}", "",
              "Each change below carries a verbatim quote that was found again in the fetched official page. "
              "**Review every line against the source before merging.**", ""]
    docs = {}
    changed = 0
    for it in todo:
        path = os.path.join(ROOT, it["file"])
        doc = docs.get(path) or yml.load(open(path, encoding="utf-8"))
        docs[path] = doc
        series = next((s for s in doc["series"] if s.get("id") == it["series"]), None)
        if series is None:
            continue
        ed = next((e for e in series.get("editions") or [] if int(e.get("year") or 0) == it["year"]), None)
        if ed is None:
            continue
        url = ed.get("source") or ed.get("url") or series.get("url")
        try:
            page = fetch_text(url)
        except Exception as ex:  # noqa: BLE001
            report.append(f"- ⚠️ {it['name']} {it['year']}: could not fetch {url} ({type(ex).__name__})")
            continue
        if len(page) < 200:
            report.append(f"- ⚠️ {it['name']} {it['year']}: {url} has no readable text (PDF / script-rendered?)")
            continue
        current = {k: str(ed.get(k)) for k in (*FIELDS, "year") if ed.get(k) is not None}
        current["deadlines"] = [dict(d) for d in ed.get("deadlines") or []]
        res = ask_llm(PROMPT.format(today=today, current=json.dumps(current, ensure_ascii=False, default=str),
                                    url=url, page=page))
        status = res.get("status")
        ev = res.get("evidence") or {}
        page_sq = squash(page)
        applied, dropped = [], []
        if status == "update":
            for f, v in (res.get("changes") or {}).items():
                if f not in FIELDS or v in (None, ""):
                    continue
                q = ev.get(f)
                if q and squash(q) in page_sq:
                    if str(ed.get(f)) != str(v):
                        ed[f] = v
                        applied.append(f"`{f}` → `{v}` — “{q}”")
                else:
                    dropped.append(f"`{f}` → `{v}` (quote not found on page)")
            for d in res.get("deadlines") or []:
                q = d.get("quote")
                if not (q and squash(q) in page_sq and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(d.get("date"))) and d.get("timezone")):
                    dropped.append(f"deadline {d.get('type')} {d.get('date')} (no verifiable quote / time zone)")
                    continue
                dls = ed.setdefault("deadlines", [])
                if any(x.get("type") == d["type"] and str(x.get("date")) == d["date"] for x in dls):
                    continue
                dls.append({"type": d["type"], "date": d["date"], "time": d.get("time") or "23:59",
                            "timezone": d["timezone"], "note": "Added by LLM check; quote: " + q[:200]})
                applied.append(f"deadline `{d['type']}` `{d['date']} {d.get('time') or '23:59'} {d['timezone']}` — “{q}”")
        if status in ("unchanged", "update") and not dropped:
            ed["checked"] = today.isoformat()
        if applied:
            if not ed.get("source"):
                ed["source"] = url
            changed += 1
        line = f"- **{it['name']} {it['year']}** ({it['file']}) — {status}: {res.get('reason', '')} [source]({url})"
        report.append(line)
        report += [f"  - ✅ {x}" for x in applied] + [f"  - ❌ dropped {x}" for x in dropped]
    if not a.dry_run:
        for path, doc in docs.items():
            with open(path, "w", encoding="utf-8") as fh:
                yml.dump(doc, fh)
    report += ["", f"{changed} edition(s) changed, {len(todo)} checked."]
    open(a.report, "w", encoding="utf-8").write("\n".join(report) + "\n")
    print("\n".join(report))


if __name__ == "__main__":
    main()
