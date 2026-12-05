# SOURCES — medical disciplines (OiOi ConfMap)

Checked: 2026-12-03 (Asia/Shanghai). Curated by the medical-data agent; generator scripts in
`work/confmap/` (lib.py, build_anes.py, build_rest.py, build_cn_gen.py — rerun them to regenerate).

Files (all in `data/disciplines/`, `parent: medicine`, follow `data/SCHEMA.md` + `data/schema/discipline.schema.json`):

| file | series | editions | editions with machine deadlines | deadlines | deadlines still ahead (≥ 2026-12-03) |
|---|---|---|---|---|---|
| anesthesiology.yml | 24 | 54 | 17 | 22 | 8 |
| critical-care.yml | 8 | 20 | 6 | 8 | 2 |
| pain.yml | 5 | 10 | 3 | 5 | 1 |
| medical-ai.yml | 11 | 21 | 9 | 12 | 5 |
| general-medicine.yml | 12 | 19 | 9 | 17 | 7 |
| medicine-cn.yml | 20 | 40 | 0 | 0 | 0 |
| **total** | **80** | **164** | **44** | **64** | **23** |

Validation: every file loads with PyYAML, has 0 errors against `discipline.schema.json`, and
`python3 scripts/build_data.py --strict --out <scratch dir>` exits 0 (run to a scratch dir, `public/` untouched).

## Rules applied

* Every edition has `source` = an official society / congress page (or official PDF). `confidence: high` = date, place
  (and deadlines) read on that page; `medium` = official but indirect/partial, or part of the data from a secondary listing
  (always said in `notes`).
* Unknown → `TBD`, never guessed. Editions not yet announced are kept as TBD placeholders so the series still shows.
* **Deadlines without an officially stated time zone are NOT in `deadlines:`** (`--strict` rejects a null timezone and
  SCHEMA.md forbids guessing). They are kept verbatim in the edition `notes` starting with
  "Announced deadline(s), time zone not stated by organiser (needs check)". This applies to all Chinese (CMA/CMDA)
  deadlines: Asia/Shanghai is implied but never stated. 27 editions carry such a note.
* Two official pages disagreeing on a deadline → earlier date listed, the conflict written in `note`.
* `tags` = sub-filter code defined in `discipline.tags`; free-text keywords moved to `keywords`; `sub` kept (schema allows it).
* Upstream: series and some facts were cross-checked against xzx34/conference-map `disciplines/medicine.yml`
  (CC BY 4.0, https://github.com/xzx34/conference-map); ATS in critical-care.yml is adapted from it.

## De-duplication with medicine-specialties.yml (website agent's import)

ASCO, ESMO, AACR, ASH, AHA, ESC, ADA, EASD, ERS, DDW, UEG are **not** in general-medicine.yml (they live in
medicine-specialties.yml). ATS appears in both critical-care.yml (`ats-ic`) and medicine-specialties.yml (`ats`);
build_data.py keeps the critical-care copy and skips `ats-2026/2027/2028` from medicine-specialties (3 build notes).
General-medicine now holds ACC.27-WCC, AAN, IDWeek, ESCMID Global, ACS Clinical Congress, APA, plus (added 2026-12-03)
ACP Internal Medicine Meeting, ASN Kidney Week, EASL Congress, EULAR, AAOS, ESOC.

**Build-script issue for the website agent (not fixed here, outside my boundary):** `dedup_key()` in
`scripts/build_data.py` strips every non-ASCII character, so two all-Chinese/Japanese names in the same year collapse to
the same empty key and all but the first were silently dropped (27 medicine-cn editions). Worked around by giving every
CJK name an ASCII tag, e.g. "中华医学会内科学学术会议 (CMA Internal Medicine)", "日本内科学会講演会 (JSIM)". A future
CJK-only name would hit it again — suggest falling back to the series id when the key is empty.

The former `cma-sciconf-index` reference entry (no editions) was removed. CMA meeting calendar for reference:
https://www.sciconf.cn/cn/index/50 ; CMA 2026 annual plan: https://www.cma.org.cn/art/2026/1/8/art_31_60405.html

## Needs-check list (priority first)

1. **ESRA 2027** — Bologna confirmed by ESRA newsletter, dates 1–4 Sep only from secondary listings; Orbytel lists 10–13 Sep Oslo. medium.
2. **MEDINFO 2027** — congress site 29 Aug–2 Sep (used) vs IMIA page 30 Aug–4 Sep; track deadline only from a secondary source.
3. **ACC.27 late-breaking clinical trials** — 1 Dec (listed) vs homepage calendar 3 Dec 2026, 1 pm ET.
4. **PGA81 (2027-12-10/13)** — secondary source only (NYSSA future-dates page did not render). medium.
5. **WCICC 2027 (Delhi)** dates TBD; 2028 Dubai dates TBD.
6. **CAA 2027 / CSA 2027 / CASP 2027 / KoreAnesthesia 2027 / ML4H 2027** — not announced (TBD).
7. **CMA 2027 editions** — 17 of 20 medicine-cn series have a TBD 2027 placeholder; CMA usually publishes the year plan in January → recheck mid-Jan 2027. CSCCM 2027 "May, Suzhou" from an affiliated calendar only.
8. **Deadlines with no stated time zone** (kept in notes, not machine deadlines): ASA 2027 abstracts (Mar 30) & PBLD (Feb 2), CHIL 2027 (Feb 3), ISBI 2027 abstracts, SPIE MI manuscripts (Jan 27), STA, SPAQI, SCA early bird, WCRAPM, CAS, HIMSS, ACS, ESCMID late-breaking/early bird, EASL (19 Jan; early-fee 13 vs 25 Jan conflict), ESOC late-breaking, IASP 2026, ESICM 2026, all CMA/CMDA/CASP deadlines.
9. **CAA 2026 abstract deadline** — from a secondary listing (lingyuint.com). **CAS 2026** exact dates secondary. **SOAP 2026** dates/city secondary.
10. **AMIA 2027** symposium deadline not yet announced. **ASN 2027** abstract deadline not announced.
11. **CMA 内科 2026 / 神经外科 2026** — sciconf list / CMA plan PDF disagree with the meeting site (meeting site used, noted).

## Full flagged-edition list (generated)

```
## anesthesiology: series=24 editions=54 editions_with_deadlines=17 deadlines=22 future_deadlines=8 editions_with_tz_missing_deadlines=8
  - asa-anesthesiology 2027 [tz missing] 2027-10-15–2027-10-19 Boston :: Announced deadline(s), time zone not stated by organiser (needs check): abstract 2027-03-30 23:59 (Scientific abstracts & exhibits (window Jan 5 – Mar 30, 2027)); abstract 2027-02-02 23:59 (Problem-Based Learning Discussions (PBLD
  - euroanaesthesia 2028 [TBD date/place] 2028-05-20–2028-05-22 TBD :: 
  - wca 2030 [TBD date/place] TBD–TBD TBD :: 21st WCA, India; city TBD
  - csa-cma-anesthesiology 2026 [tz missing] 2026-09-17–2026-09-20 Beijing :: 中华医学会第31次麻醉学术年会 (CSA2026) Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-07-15 23:59 (征文截稿 (time/timezone not stated; Asia/Shanghai implied)).
  - csa-cma-anesthesiology 2027 [TBD date/place, medium] TBD–TBD TBD :: 32nd annual meeting expected; not yet announced as of 2026-12-03
  - caa-cmda-anesthesiology 2026 [medium, tz missing] 2026-04-09–2026-04-12 Hangzhou :: Dates/venue official; abstract deadline only from secondary source Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-02-28 23:59 (投稿截止 (from secondary listing lingyuint.com)).
  - caa-cmda-anesthesiology 2027 [TBD date/place, medium] TBD–TBD TBD :: CAA2027 not yet announced
  - koreanesthesia 2027 [TBD date/place, medium] TBD–TBD TBD :: Not yet announced
  - cas-annual 2026 [medium] 2026-06-05–2026-06-07 Ottawa :: Ottawa confirmed on cas.ca; exact dates from secondary listing
  - cas-annual 2027 [tz missing] 2027-06-11–2027-06-13 Winnipeg :: Abstract (poster) call dates not yet published Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-11-16 23:59 (Call for Content (session proposals; 'any time of day')).
  - pga-nyssa 2027 [medium] 2027-12-10–2027-12-13 New York :: PGA81; dates from MGB faculty list (nyssa-pga future-dates page did not render) — needs check
  - wcrapm 2027 [tz missing] 2027-03-10–2027-03-13 Santiago :: 7th WCRAPM; venue (Centro Parque) only from secondary listing Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-11-30 23:59 (Regular abstracts & videos (extended from Oct 31)); late_breaking 202
  - esra-congress 2027 [medium] 2027-09-01–2027-09-04 Bologna :: Bologna confirmed by ESRA newsletter; dates/venue from secondary listings — needs check
  - soap 2026 [medium] 2026-04-29–2026-05-03 Quebec City :: Abstract deadline from soap.org/2026-soap-annual-meeting; dates/city from secondary list
  - sca 2027 [tz missing] 2027-04-08–2027-04-11 Las Vegas :: 49th; Thoracic Anesthesia Symposium 8 Apr 2027 Announced deadline(s), time zone not stated by organiser (needs check): early_bird_registration 2027-02-04 23:59 (Early-bird registration).
  - periop-summit 2027 [tz missing] 2027-02-25–2027-02-27 Atlanta :: 22nd; pre-courses 24 Feb 2027 Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-11-25 23:59 (Abstracts (extended)); early_bird_registration 2027-01-24 23:59 (Early-bird registration (through Jan
  - sta 2027 [tz missing] 2027-01-14–2027-01-17 Scottsdale :: 21.5 AMA PRA Category 1 Credits Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-11-22 23:59 (Abstracts (extended deadline)).
## critical-care: series=8 editions=20 editions_with_deadlines=6 deadlines=8 future_deadlines=2 editions_with_tz_missing_deadlines=1
  - esicm-lives 2026 [tz missing] 2026-10-10–2026-10-14 Lisbon :: 39th; pre-congress courses 10–11 Oct Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-04-22 23:59 (Abstracts (closed)).
  - wcicc 2027 [TBD date/place, medium] TBD–TBD Delhi :: 18th; hosted by Indian Society of Critical Care Medicine; dates not announced
  - wcicc 2028 [TBD date/place] TBD–TBD Dubai :: 19th; Emirates Intensive Care Society
  - csccm-cma 2027 [TBD date/place, medium] TBD–TBD Suzhou :: '5月 江苏苏州 中华医学会重症医学分会2027年学术会议' per CSCCM-affiliated calendar (csccm.org.cn, 危重病专委会) — needs check
## pain: series=5 editions=10 editions_with_deadlines=3 deadlines=5 future_deadlines=1 editions_with_tz_missing_deadlines=2
  - iasp-wcp 2026 [tz missing] 2026-10-26–2026-10-30 Bangkok :: 21st Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-02-15 23:59 (Poster abstracts (closed)).
  - casp-cma-pain 2026 [tz missing] 2026-09-04–2026-09-06 Hangzhou :: 第二十二届; deadline from 中南大学期刊中心 reprint of the society notice Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-07-15 23:59 (截稿 (eventomeeting.com/casp2026)).
  - casp-cma-pain 2027 [TBD date/place, medium] TBD–TBD TBD :: Not yet announced
## medical-ai: series=11 editions=21 editions_with_deadlines=9 deadlines=12 future_deadlines=5 editions_with_tz_missing_deadlines=5
  - isbi 2027 [tz missing] 2027-05-25–2027-05-28 Lausanne :: Announced deadline(s), time zone not stated by organiser (needs check): abstract 2027-02-01 23:59 (1-page abstracts (not published)).
  - spie-mi 2027 [tz missing] 2027-02-14–2027-02-18 Vancouver :: Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-08-05 23:59 (Abstracts (closed)); paper 2027-01-27 23:59 (Manuscripts due).
  - medinfo 2027 [tz missing] 2027-08-29–2027-09-02 Dubai :: 21st; IMIA page states Aug 30 – Sep 4 — congress site dates used Announced deadline(s), time zone not stated by organiser (needs check): paper 2027-02-02 23:59 (Emerging Technologies & Agentic AI track (secondary: healthaicentral)
  - chil 2027 [tz missing] 2027-06-28–2027-06-30 Chicago :: 8th; venue TBA Announced deadline(s), time zone not stated by organiser (needs check): paper 2027-02-03 23:59 (Papers via OpenReview (time zone not stated)).
  - ml4h 2027 [TBD date/place, medium] TBD–TBD TBD :: Expected before NeurIPS 2027; not announced
  - himss 2027 [tz missing] 2027-04-05–2027-04-08 Chicago :: Announced deadline(s), time zone not stated by organiser (needs check): registration 2026-12-20 23:59 (Lowest pricing ends (advance pricing from Dec 21, 2026)).
## general-medicine: series=12 editions=19 editions_with_deadlines=9 deadlines=17 future_deadlines=7 editions_with_tz_missing_deadlines=5
  - acc-ss 2027 [tz missing] 2027-04-10–2027-04-12 Houston :: Announced deadline(s), time zone not stated by organiser (needs check): early_bird_registration 2026-12-02 23:59.
  - escmid-global 2027 [tz missing] 2027-04-09–2027-04-13 Stockholm :: Announced deadline(s), time zone not stated by organiser (needs check): late_breaking 2027-02-12 23:59 (Late-breaking abstracts (window 1–12 Feb 2027)); early_bird_registration 2027-02-10 23:59.
  - acs-cc 2027 [tz missing] 2027-10-16–2027-10-19 San Diego :: Announced deadline(s), time zone not stated by organiser (needs check): abstract 2027-03-01 23:59 (Scientific Forum abstracts/videos/posters (call mid-Dec 2026 – Mar 1, 2027)).
  - easl-congress 2027 [medium, tz missing] 2027-06-16–2027-06-19 London :: Deadline times not stated on the official pages. Announced deadline(s), time zone not stated by organiser (needs check): abstract 2027-01-19; early_bird_registration 2027-01-13 (Early fee; one official page says 13 Jan, another 25
  - esoc 2027 [medium, tz missing] 2027-05-19–2027-05-21 Vienna :: 13th ESOC; onsite only, no online CME. Late-breaking date from the A-Z page. Announced deadline(s), time zone not stated by organiser (needs check): late_breaking 2027-02-25 (Late-breaking / ongoing trials (time not stated)).
## medicine-cn: series=20 editions=40 editions_with_deadlines=0 deadlines=0 future_deadlines=0 editions_with_tz_missing_deadlines=6
  - csc-cma 2026 [tz missing] 2026-11-12–2026-11-15 Guangzhou :: 第二十八次 (CSC2026) Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-07-31 23:59 (投稿截止 (info page; homepage says 2026-08-07 — earlier listed)).
  - csc-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - css-cma-surgery 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - csim-cma 2026 [tz missing] 2026-12-04–2026-12-06 Shenzhen :: 第二十七次; sciconf list still shows 09-17~19 Guangdong — meeting site (Dec 4–6, Shenzhen) used Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-08-05 23:59 (征文截稿).
  - csim-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - cts-cma 2026 [tz missing] 2026-09-16–2026-09-20 Guangzhou :: 第二十七次呼吸病学学术会议 Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-06-21 23:59 (征文投稿截止).
  - cts-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - csgd-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - cse-cma 2026 [tz missing] 2026-08-19–2026-08-22 Changsha :: 第二十三次 Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-06-07 23:59 (征文投稿截止).
  - cse-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - cmancn-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - cns-cma-neurosurgery 2026 [tz missing] 2026-09-11–2026-09-13 Dalian :: 第二十三次; CMA plan PDF says 沈阳 — meeting site (大连) used Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-07-21 23:59 (征文投稿截止).
  - cns-cma-neurosurgery 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - csem-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - csp-cma-pediatrics 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - csog-cma 2026 [tz missing] 2026-11-05–2026-11-08 Wuhan :: 第十七次 Announced deadline(s), time zone not stated by organiser (needs check): abstract 2026-10-09 23:59 (征文投稿截止).
  - csog-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - coa-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - ccr-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - ccsn-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - cmacsh-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - cmacra-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
  - ccos-cma 2027 [TBD date/place, medium] TBD–TBD TBD :: 2027 edition not yet announced (CMA 2027 plan usually published in January)
TOTAL series,editions,ed_w_dl,deadlines,future,tzmissing [80, 164, 44, 64, 23, 27]
```

## Sources per series (* = medium confidence)

### anesthesiology.yml — 麻醉学 / Anesthesiology

| series | editions | official source(s) |
|---|---|---|
| asa-anesthesiology (ANESTHESIOLOGY (ASA)) | 2026, 2027, 2028 | https://www.asahq.org/annualmeeting/attend/futuredates<br>https://www.asahq.org/annualmeeting/education/submissions<br>https://www.asahq.org/meetings/anesthesiology-annual-meeting |
| euroanaesthesia (Euroanaesthesia) | 2026, 2027, 2028 | https://esaic.org/events/<br>https://euroanaesthesia.org/2026/congress-information<br>https://euroanaesthesia.org/2027/abstracts |
| iars-socca (IARS & SOCCA Annual Meeting) | 2026, 2027, 2028 | https://meetings.iars.org/abstracts/submissions<br>https://meetings.iars.org/past-future-meetings/future<br>https://meetings.iars.org/past-future-meetings/past/ |
| wca (WCA (World Congress of Anaesthesiologists)) | 2026, 2028, 2030 | https://wfsahq.org/our-work/world-congress<br>https://wfsahq.org/wp-content/uploads/8.2_WCA2026-update-Jun-2025-GA-v1.0.pdf |
| anzca-asm (ANZCA ASM) | 2026, 2027, 2028 | https://asm.anzca.edu.au/<br>https://asm.anzca.edu.au/wp-content/uploads/2026/09/2027-ASM-call-for-abstracts-guidelines-v2.pdf<br>https://www.anzca.edu.au/events-and-courses/2026-anzca-annual-scientific-meeting |
| jsa (JSA Annual Meeting) | 2026, 2027, 2028 | https://anesth-74thmeeting.org/files/pdf/74_poster.pdf<br>https://anesth.or.jp/users/english/meetings_activities/annual_meeting<br>https://anesth.or.jp/users/person/academic_information/annual |
| csa-cma-anesthesiology (CSA Annual Meeting (中华医学会全国麻醉学术年会)) | 2026, 2027* | http://www.cmacsa.org/<br>https://cmacsa2026.sciconf.cn/cn/web/index/35623 |
| caa-cmda-anesthesiology (CAA Annual Meeting (中国医师协会麻醉学医师分会年会)) | 2026*, 2027* | https://caa2026.cnconf.com/msite/main/cn |
| koreanesthesia (KoreAnesthesia) | 2026, 2027* | https://www.koreanesthesia.org/<br>https://www.koreanesthesia.org/about/02.html |
| cas-annual (CAS Annual Meeting) | 2026*, 2027 | https://congressagenda.com/series/cas-annual-meeting<br>https://www.cas.ca/en/Annual-Meeting/CAS-Annual-Meeting/Venues |
| aoa-wsm (WSM (Association of Anaesthetists Winter Scientific Meeting)) | 2027, 2028 | https://anaesthetists.org/CPD-and-events/Conferences |
| aoa-gasfest (GasFest (Association of Anaesthetists)) | 2026, 2027, 2028 | https://anaesthetists.org/CPD-and-events/Conferences<br>https://anaesthetists.org/CPD-and-events/Educational-events/Abstracts/Abstract-submission-timetable<br>https://anaesthetists.org/Home/Education-events/Annual-Congress |
| pga-nyssa (PGA (PostGraduate Assembly in Anesthesiology)) | 2026, 2027* | https://anesfacdev.massgeneralbrigham.org/national-meetings-and-presentations/<br>https://www.nyssa-pga.org/events/80th-postgraduate-assembly-in-anesthesiology-pga |
| asra-raapm (ASRA Spring Meeting (RAAPM)) | 2027, 2028 | https://asra.com/events-education/annual-meetings<br>https://asra.com/events-education/ra-acute-meeting |
| wcrapm (WCRAPM (World Congress of Regional Anesthesia & Pain Medicine)) | 2027 | https://lasraworld2027.com/poster-sessions |
| esra-congress (ESRA Congress) | 2026, 2027* | https://esracongress.com/call-for-abstracts<br>https://esraeurope.org/newsletter/article-posts/lisbon-2026-a-congress-in-full-flight/ |
| spa-aap (SPA-AAP Pediatric Anesthesiology) | 2026, 2027, 2028 | https://pedsanesthesia.org/education-and-meetings/upcoming-meetings/<br>https://pedsanesthesia.org/education-and-meetings/upcoming-meetings2<br>https://www2.pedsanesthesia.org/meetings/2027winter/abstracts |
| spa-annual (SPA Annual Meeting) | 2026, 2027, 2028 | https://pedsanesthesia.org/education-and-meetings/past-meetings<br>https://pedsanesthesia.org/education-and-meetings/upcoming-meetings/ |
| soap (SOAP Annual Meeting) | 2026*, 2027 | https://anesfacdev.massgeneralbrigham.org/national-meetings-and-presentations/<br>https://www.soap.org/2027-annual-meeting |
| sca (SCA Annual Meeting & Workshops) | 2027, 2028 | https://scahq.org/upcoming-event/sca-annual-meeting-and-workshops-2027<br>https://scahq.org/upcoming-events/category/annual/list |
| snacc (SNACC Annual Meeting) | 2026, 2027 | https://snacc.org/meetings/future-meetings |
| samba (SAMBA Annual Meeting) | 2026, 2027 | https://www.sambahq.org/events/samba-2027-annual-meeting<br>https://www.sambahq.org/upcoming-meetings |
| periop-summit (Perioperative Medicine Summit (SPAQI)) | 2027 | https://www.spaqi.org/2027/abstracts.php |
| sta (STA Annual Meeting) | 2027 | https://www.stahq.org/events/annual-meeting/call-for-abstracts |

### critical-care.yml — 重症医学 / Critical Care Medicine

| series | editions | official source(s) |
|---|---|---|
| sccm-congress (SCCM Critical Care Congress) | 2026, 2027, 2028 | https://sccm.org/annual-congress/future-congress-dates<br>https://sccm.org/annual-congress/program |
| esicm-lives (ESICM LIVES) | 2026, 2027 | https://www.esicm.org/events/39th-annual-congress-lisbon<br>https://www.esicm.org/events/40th-annual-congress-copenhagen |
| isicem (ISICEM Brussels) | 2027 | https://www.isicem.org/practical-info |
| chest-annual (CHEST Annual Meeting) | 2026, 2027, 2028 | https://info.chestnet.org/chest-call-for-abstracts<br>https://www.chestnet.org/learning-and-events<br>https://www.chestnet.org/learning-and-events/events/chest-annual-meeting |
| ats-ic (ATS International Conference) | 2026, 2027, 2028 | https://site.thoracic.org/conference/attendees/future-conferences<br>https://site.thoracic.org/conference/program/call-for-scientific-abstracts-and-case-reports<br>https://site.thoracic.org/events/ats-2026-international-conference |
| wcicc (WCICC (World Congress of Intensive & Critical Care)) | 2027*, 2028, 2029 | https://www.jsicm.org/news/news251104.html<br>https://www.wficc.com/news/future-world-congress-hosts-and-locations-announced |
| csccm-cma (CSCCM 全国重症医学大会) | 2026, 2027* | https://csccm.org.cn/?p=22461<br>https://csccm2026.sciconf.cn/ |
| jsicm (JSICM Annual Meeting) | 2026, 2027, 2028 | https://www.jsicm.org/meeting/annual.html<br>https://www.jsicm.org/meeting/index.html<br>https://www.jsicm.org/meeting/jsicm54 |

### pain.yml — 疼痛医学 / Pain Medicine

| series | editions | official source(s) |
|---|---|---|
| iasp-wcp (IASP World Congress on Pain) | 2026, 2028 | https://www.geneve.com/fileadmin/user_upload/B2C/Pages/What_s_on/CVB_link-in-bio/Flyer_IASP28_web.pdf<br>https://www.iasp-pain.org/event/iasp-2026-world-congress-on-pain |
| efic-congress (EFIC Congress (Pain in Europe)) | 2027 | https://europeanpainfederation.eu/efic2027/efic2027-abstract-submission |
| aapm-painconnect (AAPM PainConnect) | 2027, 2028 | https://painconnect.org/about-painconnect<br>https://painconnect.org/call-for-poster-abstracts |
| asra-pain-meeting (ASRA Pain Medicine Meeting (Fall)) | 2026, 2027, 2028 | https://asra.com/events-education/annual-meetings<br>https://asra.com/events-education/event-item/2027/11/18/events/26th-annual-pain-medicine-meeting<br>https://asra.com/events-education/pain-medicine-meeting |
| casp-cma-pain (CASP 中华医学会疼痛学分会学术年会) | 2026, 2027* | http://casp.ijournals.cn/<br>http://casp.ijournals.cn/zgttyx/news/view/20260824155238001 |

### medical-ai.yml — 医学人工智能与信息学 / Medical AI & Informatics

| series | editions | official source(s) |
|---|---|---|
| miccai (MICCAI) | 2026, 2027, 2028 | https://conferences.miccai.org/2026/en/IMPORTANT-DATES.html<br>https://conferences.miccai.org/2027/en/IMPORTANT-DATES.html<br>https://miccai.org/upcoming-conferences |
| isbi (IEEE ISBI) | 2026, 2027, 2028 | https://biomedicalimaging.org/2026<br>https://biomedicalimaging.org/2027/papers<br>https://signalprocessingsociety.org/event-names/isbi |
| midl (MIDL) | 2027 | https://2027.midl.io/important-dates |
| spie-mi (SPIE Medical Imaging) | 2027 | https://spie.org/conferences-and-exhibitions/medical-imaging/presenters/abstract-submission-guidelines |
| rsna (RSNA Annual Meeting) | 2026, 2027, 2028 | https://www.rsna.org/annual-meeting/abstract-submission<br>https://www.rsna.org/annual-meeting/future-and-past-meetings |
| amia-annual (AMIA Annual Symposium) | 2026, 2027 | https://amia.org/about-amia/leadership-and-governance/bylaws-and-policies/amia-conference-oversight<br>https://amia.org/education-events/upcoming-events |
| amia-amplify (AMIA Amplify Informatics Conference (incl. Informatics Summit)) | 2026, 2027 | https://amia.org/education-events/informatics-summit<br>https://amia.secure-platform.com/amplify |
| medinfo (MEDINFO) | 2027 | https://submissions.medinfo-2027.org/ |
| chil (CHIL) | 2027 | https://chil.ahli.cc/submit/call-for-papers |
| ml4h (ML4H Symposium) | 2026, 2027* | https://ml4h.ahli.cc/ |
| himss (HIMSS Global Health Conference) | 2026, 2027 | https://www.himssconference.com/FAQs<br>https://www.himssconference.com/himss26-highlights/ |

### general-medicine.yml — 临床医学综合（大型国际专科年会） / General & Clinical Medicine

| series | editions | official source(s) |
|---|---|---|
| acc-ss (ACC Scientific Session (ACC.27-WCC)) | 2027 | https://accscientificsession.acc.org/Submit-Your-Science |
| aan-annual (AAN Annual Meeting) | 2027, 2028 | https://www.aan.com/events/annual-meeting/abstracts<br>https://www.aan.com/events/upcoming-events |
| idweek (IDWeek) | 2026, 2027 | https://www.abstractscorecard.com/cfp/submit/login.asp?EventKey=LRYXMDGG<br>https://www.idweek.org/faqs |
| escmid-global (ESCMID Global) | 2027 | https://www.escmid.org/congress-events/escmid-global/about/yearly-plan |
| acs-cc (ACS Clinical Congress) | 2026, 2027, 2028 | https://www.facs.org/for-medical-professionals/conferences-and-meetings/clinical-congress-2026/cc2026-news/mark-your-calendar-with-clinical-congress-2027-dates<br>https://www.facs.org/for-medical-professionals/conferences-and-meetings/future-clinical-congress/<br>https://www.facs.org/for-medical-professionals/news-publications/news-and-articles/bulletin/2026/october-november-2026-volume-111-issue-9/clinical-congress-2026-highlights/ |
| apa-annual (APA Annual Meeting) | 2027 | https://www.psychiatry.org/psychiatrists/education/meeting-submission-and-guidelines/annual-meeting-submission-guidelines |
| acp-imm (ACP Internal Medicine Meeting) | 2027, 2028 | https://annualmeeting.acponline.org/about/future-meetings<br>https://annualmeeting.acponline.org/about/internal-medicine-meeting-2027-frequently-asked-questions |
| asn-kidney-week (ASN Kidney Week) | 2026, 2027 | https://www.asn-online.org/education/kidneyweek/<br>https://www.asn-online.org/education/kidneyweek/2026/important-dates.aspx |
| easl-congress (EASL Congress) | 2027* | https://www.easlcongress.eu/abstracts/ |
| eular (EULAR Congress) | 2027 | https://congress.eular.org/abstractgeneralinfo |
| aaos-annual (AAOS Annual Meeting) | 2027, 2028 | https://www.aaos.org/annual/attend/future-meetings |
| esoc (ESOC) | 2027* | https://eso-stroke.org/esoc2027/abstracts/ |

### medicine-cn.yml — 中国及东亚全国性医学会议 / China & East Asia National Medical Congresses

| series | editions | official source(s) |
|---|---|---|
| csc-cma (中华医学会心血管年会 (CSC)) | 2026, 2027* | http://csc2026.cnconf.com/msite/channel/cn/19494.html |
| css-cma-surgery (中华医学会外科学分会学术年会 (CMA Surgery)) | 2026, 2027* | https://cmacss2026.tiemeeting.com/CN/Contents/47845.html |
| csim-cma (中华医学会内科学学术会议 (CMA Internal Medicine)) | 2026, 2027* | https://csim2026.sciconf.cn/ |
| cts-cma (中华医学会呼吸病学年会 (CTS)) | 2026, 2027* | https://cts2026.sciconf.cn/ |
| csgd-cma (中华医学会消化系病学术会议 (CMA Gastroenterology)) | 2026, 2027* | https://csgd2026.sciconf.cn/ |
| cse-cma (中华医学会内分泌学学术会议 (CMA Endocrinology)) | 2026, 2027* | https://cse2026.sciconf.cn/ |
| cmancn-cma (中华医学会神经病学学术会议 (CMA Neurology)) | 2026, 2027* | https://cmancn2026.sciconf.cn/ |
| cns-cma-neurosurgery (中华医学会神经外科学分会学术会议 (CMA Neurosurgery)) | 2026, 2027* | https://cns2026.sciconf.cn/ |
| csem-cma (中华医学会急诊医学学术年会 (CMA Emergency Medicine)) | 2026, 2027* | https://csem2026.sciconf.cn/ |
| csp-cma-pediatrics (中华医学会儿科学术大会 (CMA Pediatrics)) | 2026, 2027* | https://www.cma.org.cn/art/2026/1/8/art_31_60405.html |
| csog-cma (中华医学会妇产科学学术会议 (CMA Obstetrics & Gynecology)) | 2026, 2027* | https://csog2026.sciconf.cn/ |
| coa-cma (中华医学会骨科学术会议暨COA学术大会) | 2026, 2027* | https://coa2026.sciconf.cn/cn/web/index/37163_3235728 |
| ccr-cma (中华医学会放射学学术大会 (CCR)) | 2026, 2027* | https://ccr2026.sciconf.cn/ |
| ccsn-cma (中华医学会肾脏病学分会学术年会 (CMA Nephrology)) | 2026, 2027* | https://ccsn2026.sciconf.cn/ |
| cmacsh-cma (中华医学会血液学学术会议 (CMA Hematology)) | 2026, 2027* | https://cmacsh2026.sciconf.cn/ |
| cmacra-cma (中华医学会风湿病学学术会议 (CMA Rheumatology)) | 2026, 2027* | https://cmacra2026.sciconf.cn/ |
| ccos-cma (中华医学会眼科学术大会 (CMA Ophthalmology)) | 2026, 2027* | https://ccos2026.sciconf.cn/ |
| jsim-naika (日本内科学会講演会 (JSIM)) | 2027, 2028 | https://www.naika.or.jp/info/next_lecture |
| jss-geka (日本外科学会定期学術集会 (JSS)) | 2027, 2028 | https://www.jssoc.or.jp/jss127/outline.html<br>https://www.jssoc.or.jp/modules/meeting/index.php?content_id=3 |
| jcs (JCS Annual Scientific Meeting) | 2026, 2027 | https://www.congre.co.jp/jcs2027/outline/index.html<br>https://www.j-circ.or.jp/annual |
