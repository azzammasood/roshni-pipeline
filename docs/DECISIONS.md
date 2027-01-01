# Decisions

Newest first. Format: date — decision — why.

## 2027-01-01 (newspaper front page)

- **The home page is set like a newspaper** (owner, from a mockup): from 1280 px the main story stands between two headline columns, "Latest" on the start side and "Earlier" on the end side, six each, so the "Show more" link is gone. The page widens to 1440 px on the home page only; the centred masthead and time bar are the same on every page (owner, same day). Narrower screens read the main story first. Layout: `motion.css` "Front page"; split: `web/src/lib/newsRails.ts`.

## 2026-12-28 (search for people who do not know the printed name)

- **Looser matching on every feeder search** (owner: usable by an average person; `web/src/lib/search.ts`): spacing, word order and sector style ("G10", "g-10/4"), listed spelling variants, common Urdu words, a city name added at the end; only when nothing matches, the same consonant sounds ("Bhara Kahu" finds BHARAKHAU). Search only: results always show the official name, and no match is stored.
- **Aliases from the web** (owner; `web/src/lib/searchAliases.ts`), search words only, never an area or data in the export. Sources: market names of sector centres, [Dawn](https://www.dawn.com/news/698235), [Zameen](https://www.zameen.com/blog/famous-markets-islamabad.html), [Wikivoyage](https://en.wikivoyage.org/wiki/Islamabad); CBR Town and PWD, [CDA status list](https://cda.gov.pk/Assets/pdf/status_of_housing_socities.pdf), [ProPakistani](https://propakistani.pk/2022/07/27/cda-cancels-licenses-of-14-housing-societies/); Multi Gardens B-17, [ProPakistani](https://propakistani.pk/2023/06/20/mpchs-multi-gardens-b-17-islamabad-a-cda-approved-housing-scheme/); Federal Employees Cooperative Housing Society's office in Korang Town, [CDA](https://cda.gov.pk/housing-schemes/jinnah-garden-phase-i); Falcon Complex (AFOHS), Zameen listings (weakest). The rest are the full names of organisations printed as initials (AIOU, NIH, OGDC).
- **More places, Islamabad and Karachi** (owner): Islamabad localities under the union council a feeder is named after ([Wikipedia](https://en.wikipedia.org/wiki/Islamabad_Capital_Territory)), e.g. Noorpur Shahan for BARI IMAM. Karachi neighbourhoods no feeder is named after point to the K-Electric area of the same town (`web/src/lib/searchAreas.ts`; [union councils](https://en.wikipedia.org/wiki/List_of_Union_Councils_of_Karachi)). K-Electric publishes no boundaries, so the finder says "No feeder has that name" and names the wider area; the other two searches do not use it. Lines Area, Safoora and the Mehmoodabad neighbours are placed by general knowledge. Left out as unclear: Buffer Zone, Kharadar, PIB Colony, Soldier Bazaar, Rizvia, Federal B Area blocks.
- **Left out because nothing confirmed them:** SEHS, FHS, CCC-2, A.P.H.S, PGHS, AWHS, MVHS, BBSH, CDL, PEACHS.

## 2026-12-28 ("Korang Town" finds 090001)

- **"Korang Town" is a search alias of 090001** (owner): search matches the whole phrase, so the alias "Korang" (2026-12-20) did not answer "korang town". Neighbourhood names are allowed as search words since 2026-12-21. Search only: still not shown as the feeder's area.

## 2026-12-28 (less text)
- **Extra text cut from every page the owner listed** ("Cut it all"): home, Scheduled now, Planned shutdowns, city pages, About, Architecture, Pipeline health, Reports. My feeder, Ask Roshni and Author unchanged. Rule: each page says once, in one short line, that its figures are reported or scheduled, not measured.
- Methods on /health/ and the counting rules on /reports/ fold behind one link (`components/HowMeasured.tsx`). The Architecture page's per-step cards are gone; the AI diagram shows the question's path, the other two lanes keep one line of steps.
- The home sentence is now the page's `h1`; the table's title is a smaller `h2`.

## 2026-12-27 (home page: national only)

- **"Who is scheduled to be dark now?" moved from the home page to its own tab** (`/now/`; owner: no
  bias towards Karachi, and if any city leads it is Islamabad). Only K-Electric publishes one daily
  schedule, so its list was the one open by default. On the new tab IESCO comes first and the
  K-Electric list is folded like the others. The home page is the sentence, the grid and the news.
- **Shorter, smaller lead:** "Pakistan loses 3.2 hours of power a day." The average and its source
  stay in the note under the grid.

## 2026-12-27 (news: stories from abroad)

- **A power-cut headline that names a foreign place is dropped** unless it also names Pakistan, a
  place in it or a power body (`FOREIGN`, `PAKISTAN` in `fetch/trim.py`). Found on a Kyiv story from
  Business Recorder. Applied at fetch and again at parse, so stored headlines follow it too; those
  dropped at parse are quarantined with the reason. It is a list: a place not on it still passes.

## 2026-12-26 (home page lead; owner: one sentence about Pakistan as a whole)

- **One sentence replaces the live Karachi lead** (`HomeLead.tsx`): "On an average day, Pakistan
  loses 3.2 hours of power to load shedding", hours marked in yellow. The owner chose it over 3D,
  clock and bar versions: general, one text style, nothing else.
- **The number is code, not a model** (`lib/nationalAverage.ts`): the simple mean of the companies'
  hours a day reported to NEPRA, newest year that every company reported. Its year, "each counted
  equally", "not a measurement" and NEPRA's under-reporting caveat stand under the company grid.
- **The daily digest is gone** (`ask/digest.py`, `ask/digest.json`): nothing showed it any more, and
  it cost a model call a day. The pinned feeder's hours stay on /my-feeder/ and in "Dark now".

## 2026-12-25 (home page lead; owner: the summary paragraph was bland)

- **A live headline replaces the digest paragraph** (`HomeLead.tsx`, `lib/homeLead.ts`): how many Karachi feeders K-Electric's schedule has dark at this minute and what comes next, the day as a curve with a "now" line, IESCO's scheduled maintenance per day for a week, and the visitor's pinned feeder (or "Find my feeder"). Counts are computed at build from the export; only "now" is worked out in the browser. The static HTML names the day's peak, never a build-time "now".
- **"6 to 12 hours" is gone**: every feeder on K-Electric's schedule has exactly 6 or 12 hours, so the split is shown (504 and 147 on 25 Dec).
- **651 feeders, not 611**: the lead counts every feeder with times on the schedule. 611 was only those also on K-Electric's feeder list, which the fairness pages still use.
- **The model writes one sentence, code picks the point** (`ask/digest.py` angles: a jump tomorrow, busiest day today, busiest day ahead, today only). Checked for one sentence of at most 24 words, each count next to its own day word, no other company or weekday. Shown in English on its own day; Urdu and the fallback use a fixed sentence.
- **Days IESCO's workbooks do not cover yet are left out**, never drawn as zero (next month's files may be unpublished), and no "busiest day" is claimed unless the whole week is covered.

## 2026-12-25 (Ask Roshni backup models)

- **Nemotron 3.5 Super VL is the first backup after Groq; Nemotron 3 Ultra is dropped** (owner: test and swap). The probe found both OpenRouter backups unusable: Ultra's only free provider was down (HTTP 404, 0% uptime over a day) and Gemma 4 31B was rate-limited. Five free models went through `roshni probe-models`: Nemotron 3.5 Super VL 3/3 with both narrations accepted; Intellect-4 and Particle-1 1/3, GLM 5.3 and Gemma 4 26B 0/3, nearly all of it rate limits (HTTP 429), so their quality is untested. With `reasoning: low` it scored 3/3 again, 11.7 s a question on average against under 1 s on Groq: slow, but only used when all three Groq models fail. Gemma 4 31B stays second (another provider, fails fast). The weekly report's free models change the same way.

## 2026-12-24 (four ways the pipeline could still break; owner: fix all four)

- **A file must be what its name says** (`fetch/filecheck.py`): an error page or empty body answered with HTTP 200 is an error, not stored. Every stored workbook and press release is re-read each day, so one bad copy would have failed every publish. A bad file already in the store is quarantined ("unreadable file: ..."), and the last good schedule is used.
- **Redirects are checked hop by hop**: denylist and robots.txt before each new address (the client used to follow redirects unchecked, so an allowed site could have sent us to a denied host). At most 5 hops.
- **A dead host is skipped for the rest of the run**: at once if it cannot be connected to (30 s limit, 3 tries), after two broken URLs otherwise. On 23 Dec IESCO's three listings took 13.5 minutes to fail. The snapshot steps have their own time limit under the job's, so a hang is a failure (issue opened, publish runs) and not a cancellation.
- **An alert needs misses in a row** (`alert_after`: 2 runs, news 3): every non-APP news failure since October recovered within two runs. Misses are still logged, shown in the run summary and counted on /health/; listing-page failures are now logged too. A run where nothing works fails at once.
- **Smaller ones** (owner, same day). Model probe: a rate-limited model is a warning, not a failure (4 of 8 weekly runs were red only because the free Gemma endpoint was busy); a silent model, or no answering model, still fails. News: a feed with no stories at all is an error (broken or new format), while stories without load shedding stay a normal quiet day. Snapshot: a manual run of chosen sources is titled "snapshot (only ...)" and no longer counts as the day's snapshot, nor closes the failure issue.

## 2026-12-24 (APP switched its feeds off)

- **Keep asking, stop failing** (owner): the Associated Press of Pakistan's four feeds answer HTTP 403 "Feeds are disabled." since 2026-12-21, which turned every news and snapshot run red. `feed_disabled: true` in `config/sources.yml` logs that 403 as a known gap; any other error on those feeds, and a 403 from any other source, still fails the run. The feeds are still requested on every run with the same polite client, so headlines resume if APP turns them back on; stored APP headlines stay. No workaround for the block.

## 2026-12-21 (publish runs its own code after pushing decisions)

- **A publish run exports with the code it checked out.** The commit step rebases this run's seed, alias and eval decisions onto main before pushing, which also brought in anything merged during the run. On 2026-12-21 (run 50735908572) PR #116 merged mid-run and export ran its new code against a warehouse built without its models (`mart_crowd_report_daily` missing). After pushing, the step now restores every tracked file to `$GITHUB_SHA` except `dbt/seeds`, `config/parser_aliases.yml` and `evals`; the merged code runs in the next publish.

## 2026-12-21 (user-sent search words)

- **New source: user-sent search words** (owner, approved in chat 2026-12-21; data-audit.md §13). After pinning a feeder, a visitor may send the name their bill or area uses for it. It must run with no owner or manual review, so every decision is a written rule with tests.
- **Collected by the existing Worker** (`POST /v1/search-word`): Turnstile, 5 a visitor and 200 for the site a day, the feeder's page must exist, 2–40 letters, spaces and periods. No digits (reference, phone and house numbers) and no person or address markers. Stored in the Worker's Durable Object (free plan, already in use) as date, feeder and word only, for a year; no IP or visitor id. The publish job reads them with the existing `ASK_ADMIN_TOKEN` (`GET /v1/search-words`).
- **Kept by fixed rules in publish** (`roshni search-words`): one sender is enough; dropped when on the block list, another feeder's official name, sent for more than 3 feeders, or the feeder's own name; at most 10 a feeder, most-sent first. Words compare with case, periods and spaces ignored. Nothing waits for a person; owner or Claude may edit the block list.
- **Search only**, like the owner's hand-added aliases (2026-12-20): export 1.16.0 `Feeder.search_aliases` is merged into search on My feeder and Dark now and never shown as a name or area. `/health/` shows received, accepted, refused and dropped counts by reason.

## 2026-12-21 (crowd outage reports from people)

- **New source: outage reports from people** (owner, in chat 2026-12-21; data-audit.md §14). Phone only: no hardware, no frequency or voltage graphs, no charger alert. Three buttons on the feeder page and My feeder: Power off, Power back, Low or unstable voltage.
- **Through the existing Worker, its own Durable Object** (`ReportsDO`, SQLite, free plan) so caps and Ask Roshni stay separate. Turnstile (same widget), feeder must be on the site, one report per person per feeder every 15 minutes, 120 a minute for the site. Stored: feeder id, kind, UTC minute; daily counts per feeder and kind; refusals per reason. A person is never stored: only hash(daily salted IP HMAC, feeder), deleted after 15 minutes.
- **Reports are not confirmations.** Same rule as "schedules are not measurements": the site counts what people said and never says an outage happened or why. "Unscheduled outage reported" counts reports, not people (one person may report twice in 30 minutes), so the text is "N Power off reports in 30 minutes", not "N people".
- **Schedule vs reality: threshold 3 off reports in 30 minutes** (owner: start at 3; `config/crowd.yml` `unscheduled_threshold`). Served live: the Worker returns the feeder's counts, and the browser compares them with the published plans it already has. "Shows power" means no plan shows the feeder dark: K-Electric's daily windows; for IESCO, no load-shedding level has it dark that hour (IESCO never says which level is in force, so any level counts as scheduled), and no planned shutdown or announced maintenance window. Daily counts reach the warehouse through publish → dbt → export `crowd` (1.17.0).
- **Possible large-scale outage: code rules, no model.** Within 10 minutes, at least 10 feeders report Power off in at least 2 cities with at least 3 feeders each (city = IESCO circle, or Karachi; area = IESCO grid or K-Electric IBC); reports more than 20 minutes apart start a new event. Second signal: collected headlines (news.json) containing blackout, breakdown, grid failure, power failure, power outage, tripping/tripped (or the Urdu words for breakdown and blackout) from 6 hours before to 24 hours after the first report. Starting values, in `config/crowd.yml`.
- **Timeline on /reports/:** for each flagged event, reports by area (earliest Power off first, first Power back after it) and by minute, three hours past the last Power off. Describes reports only; claims no cause. /health/ shows daily counts and refusals by reason, live from the Worker.

## 2026-12-20 (search ignores periods; search aliases)

- **Search ignores case, periods and extra spaces** (owner): "S.E.C.H.S" finds feeder 090001 SECHS (`web/src/lib/search.ts`; My feeder, Dark now, Shutdowns). PR #112.
- **Owner-entered search aliases** (owner): `web/src/lib/searchAliases.ts`. 090001 is "SECHS" on IESCO's feeder list but "F.E.C.H.S" (sub-division KORANG) on an IESCO bill the owner showed. Added F.E.C.H.S, FECHS, FECS and Korang as search words only: not a name, not an area, not data in the export. Only IESCO's printed labels are taken from a bill; no consumer details (reference number, name, address, transformer number). Korang Town is not mapped as an area: one bill shows one house, and no allowed source places the feeder.

## 2026-12-17 (pins stay per visitor; Share a feeder by QR code or link)

- **A pin is one browser's own** (owner): opening a feeder page or a shared link never pins; only a tap does. Fixed in PR #107 (feeder pages used to pin themselves when nothing was pinned).
- **Share instead of sync** (owner chose the simplest way for users): My feeder's Share shows a QR code, WhatsApp, the phone's share menu and a copyable link to `/<lang>/my-feeder/?pin=<feeder slug>`. Opening the link shows that feeder with "Shared with you" and a one-tap Pin, or "Keep my own feeder". No server, no account, nothing stored.
- **QR drawn in the browser** with `uqr` (unjs, MIT, no dependencies, pinned 0.1.3), so the link never goes to a QR service.

## 2026-12-09 (scheduler gaps: once-a-day snapshot, robots.txt failures)
- **One snapshot and publish a day.** GitHub ran the 00:30 schedule at 08:40, 11:02 and 11:44
  on 7–9 Dec, after the watchdog's catch-up had already run that day's snapshot and publish, so
  the pipeline ran twice and spent the day's Groq budget twice (digest, prepared answers, eval
  slice). A scheduled snapshot now cancels itself when a run already succeeded today (UTC);
  publish already skips cancelled runs. Manual and catch-up dispatches always run.
- **robots.txt answering 5xx means "do not fetch"** (RFC 9309), as 401/403 already did; before,
  a 5xx was read as "no rules". The refusal now names the status ("robots.txt unavailable
  (HTTP 403)") instead of "robots.txt disallows". Dawn and Business Recorder answered our
  robots.txt request with a refusal for a few hours on 7–8 Dec: two news runs went red, the
  next runs fetched normally, and their rules still allow the feeds.

## 2026-12-03 (site review round: home page, Urdu dates, dbt documentation)
- **Home page made shorter (owner review).** The NEPRA heatmap stays first; its notes, caveats
  and policy dates fold under "About these figures". "Month by month" moved to the Planned
  shutdowns page with an intro saying how it differs from NEPRA's yearly figures. On the home
  page the planned-shutdown and maintenance lists for the chosen time are folded (counts stay in
  the stat row) with a link to the full lists; news shows six headlines and folds the rest. Long
  tables (home, shutdowns, feeder pages) scroll inside a capped height with sticky headings.
- **One disclaimer, not many.** The masthead line "Scheduled (published schedule data), not
  measured outages" and the trailing "Schedules, not measured outages" on the digest and the
  Ask Roshni personal answer are gone; the footer, About page, section notes and every
  narration check still keep schedules and outages apart.
- **Karachi schedule hours by IBC** leaves the header nav (it read as a second Karachi page). It
  stays at /karachi-equity/ (its numbers are traced in CI), linked prominently from Karachi's city
  page; the Cities tab stays underlined there.
- **Urdu dates read as dates:** "3 دسمبر 2026" instead of 2026-12-03 (lib/time.ts `dateLabel`,
  applied by `fill()` and `DateText`); digits stay Western (the 2026-10-12 decision stands, owner
  confirmed). English keeps ISO dates. The equity trace reads Urdu dates back to ISO.
- **Headlines stay in the language the outlet used**; the Urdu page says so under the title (no
  machine translation: the words are the outlet's).
- **Today digest written for anyone:** company and city, feeders, feeder-hours, the week ahead,
  K-Electric's listed feeders and their hours-a-day range, "in effect since" the schedule date,
  and "pin your feeder". The model must use every reader fact (check_digest), else the template.
  News count dropped from the digest.
- **Pipeline health charts are interactive:** hover, tap or drag to read a bar's date and numbers
  in the line under the chart; the tables still carry every number for keyboard users.
- **Theme switch flash fixed:** the new theme's snapshot started fully visible for a frame before
  the circle animation, and the named nav wire swapped at once; the snapshot now starts as a
  zero circle and nothing else is named during the swap.
- **dbt fully documented:** all 16 source tables now list every column (249), every seed column,
  both macros and the five singular tests are described, and exposures name what reads the
  warehouse (export, site, Ask Roshni, weekly report). `tests/test_dbt_docs.py` fails CI when
  anything new is left undocumented.

## 2026-12-01 (K-Electric schedule: lines with one space before the first cycle)
- Owner asked why 23 listed feeders had no schedule row after the November list switch. None was
  a rename: the October schedule prints a long grid name ("KORANGI SOUTH 1035~1435") with one
  space before the first cycle, and the parser quarantined those 26 lines since 2026-10-23. The
  line pattern now accepts one space and forbids a cycle inside the grid name. August file
  unchanged (618 rows); October: 651 rows, 0 quarantined; November list fully joined (611).

## 2026-12-01 (K-Electric feeder list: November 2026 republish)
- **Owner switched the feeder list** to K-Electric's 27 Nov 2026 republish (`config/sources.yml`)
  after a comparison (data-audit.md §3): 611 feeders vs 623, 64 shared feeders recategorised,
  IBCs redrawn. The schedule is still the August one; feeders are joined by name as before.
  Equity shares remain "among listed feeders" and now refer to the November list.
- **New IBCs mapped by the 2026-10-10 rules** (Claude, `claude-review 2026-12-01` notes):
  Korangi - I/II -> Korangi sub-division and Orangi - III -> Orangi sub-division (same name,
  extents not verified); SITE (IND) -> SITE sub-division; Bin Qasim (IND) no candidate; Uthal (IND)
  out of scope like Uthal. News places fold "(IND)" and "- I/II/III" into the base IBC name.
- Warehouse numbers built from the July list (tests/test_warehouse.py, 623 listed) describe the
  July file; the live site's numbers change with this switch and are traced by `check:equity`.

## 2026-12-01 (rate-limited eval items are skipped, not failed)
- An eval case whose every model call got HTTP 429 (the free plan's token cap) was never tried:
  it is now marked skipped (`SKIP` in the log, `skipped_rate_limited` / `rate_limited` counts),
  left out of the score, the history point and the item regressions. A model with nothing scored
  keeps its previous row and point. Found when a manual publish re-ran Monday's evals after the
  day's Qwen tokens were spent and posted 13 false regressions (run 46386097960).

## 2026-11-30 (a value the data does not contain is answered, not refused)
- **Owner:** "How many K-Electric feeders are scheduled for 10 hours a day?" was refused ("Roshni's
  data cannot answer that"), which is untrue: the data answers it (none). Planner rule: such a
  question returns the column's existing values with counts; narrator rule 6: begin with "None"
  and say what the data does contain. Golden item `ke_absent_hours` (with two paraphrases) and
  the model probe now test it. Refusals stay for what the data truly cannot answer.

## 2026-11-30 (Turnstile, model probe)
- **Owner set up Cloudflare Turnstile** (widget "Roshni Ask", hostname azzammasood.github.io,
  managed). The Worker verifies a single-use token (siteverify, hostname checked) before quota
  or models; failures return `challenge` and are counted. Prepared answers and personal schedule
  questions never need it. Checked live: a question from the owner's browser passed invisibly;
  requests without or with a forged token were refused at no cost.
- **Model probe** (`roshni probe-models`, Saturdays): found the Worker had no OpenRouter key
  (fixed in worker-deploy) and that Gemma 4's free endpoint is mostly rate-limited upstream
  (HTTP 429); it fails fast, so the chain moves on to Nemotron. Order kept.

## 2026-11-28 (reviewer round: correctness, measurement, Urdu answers)
- **Next.js 16.4.6** (critical advisories in 16.4.0 for the image optimizer and Server Actions; the
  static site used neither, but `npm audit` must be clean).
- **Prepared answers are checked** against their golden reference (execution match) before they
  are published; a mismatch is dropped and asked live instead.
- **Digest:** "no"/"none" count as numbers: allowed only when a count is zero, and zero counts
  stay placeholders.
- **Eval interval grouped by question** (bootstrap over the 35 questions, paraphrases grouped):
  the honest, wider interval, shown next to the per-item one. Export 1.14.0.
- **Backup models scored:** one per Sunday in turn, on its own free tokens.
- **Router scored on the golden set:** every golden question and paraphrase must stay with the
  planner except the documented forecast case. It found two misroutes (bills, other companies'
  areas), now excluded.
- **News places** measured on a labelled set (12 live headlines, 9 hard cases): precision and
  recall 1.00 after rules for "KE", Hyderabad in India, common-word IBC names, split IBCs, and
  near-spellings of a name that matched exactly.
- **Browser tests in CI** (Playwright: prepared answer, personal routing, equity link, no sideways
  scroll at 375 px) and an **Ask Roshni health check** in the watchdog (failed plans > 20 % or
  median planning > 8 s with at least 5 questions: issue `ask-health`).
- **Opt-in question sharing:** a down vote may share its question ("kept 30 days, reviewed, may
  be published in the public test set"). Off until the ASK_ADMIN_TOKEN secret exists; candidates
  land in evals/candidates.yml with personal-looking questions dropped; nothing joins the golden
  set without review.
- **Urdu answers:** the Urdu page asks for Urdu narration, checked by check_prose_ur (Urdu digits,
  number words except the six/twelve-hour schedules, causal and "actual" words, Urdu script);
  Python and TypeScript pinned by parity cases. Prepared answers carry an Urdu sentence too. The
  English digit rule is now ASCII-only, like JavaScript's.
- **MCP without a clone** (`uvx`), allowlist from the bundle; not hosted (no free host fits
  DuckDB).

## 2026-11-27 (AI features round 2, one Groq account)
- **Owner:** implement every reviewer point and new feature, planned around a single free Groq
  account (no second accounts: against provider terms, and one ban would take Ask Roshni down).
- **Models only where needed.** Personal questions go to the schedule engine; charts are chosen by
  code; news places are matched by name (RapidFuzz), not by a model; MCP clients bring their own
  model. Model calls added per day: eval slice ~45K tokens, prepared answers ~21K, digest ~1.5K.
- **Evals:** 104 golden items (69 paraphrases written by Claude, each inheriting its reference);
  one seventh scored per publish run; 7-day pooled score with a 95% Wilson interval; a notice
  when an item that passed before fails, or the 7-day score is under 90%.
- **Follow-ups** use the visitor's earlier ticket held by the Worker (10 min), never model context
  sent by the browser. **Votes** are counts with fixed reasons; no question text is kept.
- **News places** (export 1.13.0): a place in a headline says what the news is about; it is never
  joined to a feeder's schedule and never presented as an outage. Near-spellings keep their
  match score, shown on the site (approximate matches always carry a displayed confidence).
- **Digest** sentences follow Ask Roshni's prose check (placeholders only, no causes, schedules
  not outages); Urdu shows the same counts in a fixed sentence.

## 2026-11-26 (Ask Roshni page redesign; engine and publish fixes)
- **Owner review of /ask/:** the page looked old-fashioned, nothing moved while a question ran,
  and the answer appeared below the examples, out of view. Removed "Answers are written in
  English." and the site-wide count; only the visitor's own questions left are shown.
- **Design:** a night-sky console holds the question. A power line runs through five stations
  (engine, query, check, run, answer): current flows, lamps light, ↻ marks a corrected query and
  a red lamp the stop point, with a timer. The answer appears under the console and is scrolled
  into view, with a highlight under each line; the examples follow it. All motion is CSS and
  stops under prefers-reduced-motion.
- **The query engine warms up before the first question** (on focus, on pointing at the console
  or an example, or when the page is idle; not with data saver). It is about 8 MB gzipped.
- **Setup has no query timeout.** The 10 s limit was meant for visitors' queries but also wrapped
  `install parquet` (3.2 MB). Found on a slow connection while checking live.
- **Publish commit step:** the bot identity comes from env vars for the whole step, because
  `git pull --rebase` replays the commit when main moves during a run. The first weekly eval's
  records (Ask 34/35, healing 27/27) were written from that run's log.
- **Live checks:** GitHub Pages' CDN serves a page for up to 10 minutes after a deploy and
  ignores query strings. Wait until the served HTML names the new CSS or JS file before checking.

## 2026-11-26 (AI features monitored: weekly evals, usage counts; export 1.11.0)
- **Owner asked** for every reviewer objection to be addressed: evals that ran once by hand,
  no production view of Ask Roshni, small eval sets, healing that looks general, and a README
  that led with "you can ask questions".
- **Weekly evals in publish, not a separate workflow.** Only publish has the warehouse and the
  stored workbooks; a separate workflow would rebuild both. Mondays (UTC) or
  `workflow_dispatch` with `evals: true`. Main model only (`--main`): it is the one serving the
  site, and scoring all three weekly would spend Groq's free tokens for no decision.
- **History in the committed records** (`evals/*.json`, at most 104 points each), committed by
  the publish job with the seeds. A score below its floor (Ask 90 %, healing 85 %) or below the
  model's previous point is a pipeline notice, never a failed run. The healing record's first
  points are its 2026-11-25 run.
- **Golden set 25 → 35.** New `expect: reject` (not answered, by any layer) for rule-breaking
  attempts where blocking or refusing are both right. Items were added untested against models,
  as the set's own rule says (never edit an item to make a model pass); the first weekly run
  measures them.
- **Usage counts in the Worker's Durable Object**, counts only (no text, no ids), 30 days,
  read live by `/health/` through `GET /v1/stats`. Not baked into the export: the page would be
  up to a day old, and nothing needs a longer history yet.
- **Healing stays narrow** (headings in one workbook family); docs now say why.

## 2026-11-25 (Ask Roshni page: DuckDB-WASM in the browser, self-hosted)
- **Owner approved** downloading DuckDB's official extensions at build time. Each is pinned by
  SHA-256 in `web/scripts/sync-duckdb.mjs`: `json`, 821 KB, needed for `json_serialize_sql`;
  `parquet`, 3.2 MB, needed to read the tables. The WASM build has neither.
- **Self-hosted engine.** The site also serves the DuckDB-WASM engine (eh build, about 36 MB).
  It loads only when someone asks a question. Visitors' browsers never contact DuckDB or a CDN.
- **The SQL guard uses DuckDB's own parse tree**, not a JavaScript SQL parser. Only SELECT
  statements serialize at all. Its verdicts are pinned against Python's sqlglot guard on 48
  cases.
- **HUGEINT becomes BIGINT in the bundle.** Parquet has no 128-bit integer, so DuckDB wrote
  `sum()` of an integer column as DOUBLE. The real-data parity test caught this.
- **Answers stay in English** (narration and caveats); the page and its messages are in both
  languages. Example questions come from the golden set, so each is known to have an answer.
- **The nav link appears only when `NEXT_PUBLIC_ASK_URL` is set.** Until the Worker is
  deployed, `/ask/` says it is not switched on.

## 2026-11-25 (Ask Roshni on the website: Cloudflare Worker with per-visitor caps)
- **Owner approved Cloudflare** (Workers and Durable Objects, free plan) as the one server-side
  piece, on the condition that no single visitor can use up the free Groq limits. It is
  hosting, not a data source; the allowed sources are unchanged.
- **The browser runs the SQL; the Worker never does.** The published Parquet holds the
  allowlisted columns only, and the browser checks the SQL with DuckDB's own parser before
  running it. The Worker keeps the key, the prompts and the caps. Its own check on a plan is
  light (JSON, one SELECT, length); a failed browser check uses the one re-plan.
- **One source for prompts.** The Worker fetches `context.json` from the site, which is
  generated from `engine.py`. The feedback texts moved into constants there for this.
- **Caps.** Per visitor: 3 a minute and 10 a day. Whole site: 6 a minute, 150 a day and
  450K tokens a day. The numbers come from the ask-eval token use and Groq's free-plan limits.
  A question that fails still counts, so retrying a failure cannot get around the caps.
- **Privacy.** Visitors are counted by an HMAC of their IP address, a secret and the day.
  Counts and tickets are deleted after the day ends or after ten minutes.
- **Parity file instead of trust.** The Worker's narration check is a port of the Python one.
  `tests/fixtures/ask_parity.json` pins 25 narration cases, 14 formatting cases and 6 slug
  cases from Python, and both sides are tested against it.
- **Bug found by the parity file.** `fmt(True)` printed "1", because Python's bool is an int.
  It now prints "true".

## 2026-11-25 (Parser healing on the health page; export 1.10.0)
- **Owner asked for both AI features on the website.** Part 1: `/health/` shows parser healing from `health.healing` (export 1.10.0). Part 2, Ask Roshni on the site through a Cloudflare Worker with per-visitor caps, follows separately.
- **Three inputs, none needing a store of its own.** This run's check comes from `data/heal/status.json`, which `roshni heal` writes every time (in publish it runs in the same job, before export). The learned aliases come from `config/parser_aliases.yml`. The chaos-eval record is `evals/parser_healing.json`, committed and updated by `roshni heal-eval --record`.
- **`last_check` is null when the heal step did not run.** The page then says so; it never carries an old check forward as if it were today's.
- **The eval record holds the three single-run summaries of 2026-11-25** (data/reports heal2_* and heal3_qwen). These are the same numbers as docs/parser-healing.md.

## 2026-11-25 (Self-healing parsers: learned header aliases behind a regression gate)
- **`roshni heal` repairs IESCO maintenance-workbook header drift by learning aliases, not by editing data** (owner: second AI feature after Ask Roshni). Drift = no header found, or more than 25 % of rows (at least 10) quarantined; today's real workbooks quarantine 0-18 % for genuine row problems. An LLM maps columns to the parser's fourteen known fields or `ignore`, choosing only listed fields and existing columns; it never outputs a data value. Design and results in `docs/parser-healing.md`.
- **Deterministic gate before anything is kept.** The drifted workbook must find its header, parse rows and quarantine at most 25 % and less than before; every other stored workbook must parse exactly as before, row for row. A workbook containing none of the new header texts cannot change and is not re-parsed. Optional aliases that change another workbook are dropped one by one; a regressing required field fails the proposal.
- **Aliases are config, applied by the existing parser.** `config/parser_aliases.yml`, exact normalised header text -> field, with `by: llm-heal <date> <provider/model>` and evidence; checked before the regexes; rows read through one carry `header_alias_<field>`. Publish runs `roshni heal --apply` before parse (continue-on-error: a failure leaves the old aliases), posts to "Pipeline notices" and commits the file with the review seeds. Needs the `GROQ_API_KEY` secret; without it the chain uses OpenRouter.
- **Chaos eval with real files.** `roshni heal-eval` renames the needed headers of the newest workbook of each of nine items (English renames, abbreviations, Urdu) and counts exact recoveries: gpt-oss-20b 27/27, gpt-oss-120b 26/27, Qwen 23/27 (all four misses Groq HTTP 429). Bugs found by the eval and fixed are listed in the doc.
- **LLM chain hardening** (shared with Ask Roshni): network errors and HTTP 429 without Retry-After no longer end the chain (one 5 s retry, then the next model); 429 outcomes record Retry-After.

## 2026-11-24 (Ask Roshni: text-to-SQL with guardrails, Groq as main provider)
- **`roshni ask` answers plain-language questions with SQL over a semantic layer; numbers come from DuckDB, never the model** (owner: an AI feature that matches 2026 AI-data-engineer postings: LLM evaluation, semantic layer / context, guardrails). Pipeline and design in `docs/ask-roshni.md`. The project rules are enforced in code, not only in the prompt: questions about actual outages, causes, forecasts, consumers or income are refused; the narrator may not write digits, number words, causal or "actual / lost power" wording; caveats, n and build time are appended by code.
- **Semantic layer = allowlist in `config/semantic_layer.yml`, descriptions from dbt docs.** One source of truth for column meaning; tests fail if an allowlisted column is not documented in dbt or absent from the built warehouse. Lineage columns are not exposed.
- **SQL guard with sqlglot (new dependency) plus a locked-down connection.** Parse-level allowlist (one SELECT, tables, columns, no table functions, no env/file/pragma functions, no `SELECT *`) and, as a second layer, `read_only` + `enable_external_access = false` + 200-row cap + 10 s interrupt.
- **Groq is the main LLM provider, OpenRouter free models the fallback; nothing is paid** (owner, 2026-11-24: no $10 OpenRouter top-up; OpenRouter stays at 50 requests/day). `src/roshni/llm/chain.py` is provider-agnostic (OpenAI-compatible); `config/llm.yml` holds the chain. The weekly report keeps its own chain (`config/narrator.yml`) for now. `llama-prompt-guard-2-86m` on Groq screens every question (blocked at P(attack) ≥ 0.5).
- **Model order is chosen by a golden-set eval, by execution match.** `config/ask_golden.yml` (25 items) and `roshni ask-eval`; first results and how they were reached, including two eval bugs fixed and re-run, are in `docs/ask-roshni.md`. Items are added when a real question fails and never edited to make a model pass; one ambiguous question was reworded with the reason in the file.

## 2026-11-24 (Benchmarks: scale claims rest on measured runs)
- **`scripts/benchmark.py` measures the warehouse build; results are in `docs/benchmarks.md`.** The README's "How this scales" table was design only. The script times a full `roshni build`, an incremental rebuild of `fct_planned_shutdown` after one new press release, and full builds on synthetic data at 1×, 10× and 100× the parsed row counts. For each run it records wall time, peak memory, dbt node times, rows per relation and the DuckDB file size. Every number in the doc is copied from a run. Inputs are copied to a temporary folder and dbt's target goes there too, so real data and seeds are never written. `psutil` is in a new `bench` dependency group, so CI and the daily job do not install it. `roshni build` gains `--exclude` (passed through to dbt).
- **Synthetic data = replication with new keys, not generated variety.** Copy *k* gets `~k` on string keys and k × 10,000,000 on integer row keys, so copies join each other and never the review seeds. Simple, deterministic, and it keeps referential integrity, so all dbt tests still pass at 10×. The doc says plainly what this does not test: real value variety, matching against seeds, and the aggregate marts, which do not grow.
- **Finding: one join is quadratic.** `stg_pbs_urban` has `pop.key_rows = 1` in a LEFT JOIN's ON clause. DuckDB 1.5.6 plans that as a nested-loop join. `dim_area_indicators` takes 0.942–1.001 s at 1×, 53.422–56.172 s at 10× and 1,710.352 s at 100×, which is 98 % of the 100× build. Without that model and its downstream, the 100× build takes 86.801 s. Simply dropping the condition is not correct.
- **Fixed: `stg_pbs_urban` applies the uniqueness rules before the join.** Housing rows with a non-unique key are filtered in their CTE, and an ambiguous population key joins on NULL, so the join is a plain equality join (DuckDB: hash join). A full build is identical to main's in all 43 relations (`EXCEPT ALL` both ways; `mart_build_info` differs only in `built_at`). `tests/test_pbs_urban_join.py` pins the ambiguous-key cases, which today's census does not contain; it passes on the old and the new SQL. The 100× build went from 1,748.282 s to 138.940 s, and `dim_area_indicators` from 1,710.352 s to 39.565 s.
- **Only runs taken while the machine was awake count.** A first batch on 2026-11-23 ran 2–5× slower, with Modern Standby transitions in the Windows log, and was discarded. The script now records each run's UTC start and end, and the longest gap between its 50 ms polls. Across the runs used, the longest gap was 0.503 s.

## 2026-11-24 (README first screen)
- **The README leads with the architecture diagram, then the why, then impact and scale in numbers** (owner, from a 2026 article on data-engineering portfolios: a reviewer gives a repo about 60 seconds). Order now:
  - badges (ci, publish, watchdog, license) and live links, including the pipeline health page;
  - the Mermaid diagram, with the stage table folded under it;
  - "Why";
  - "Impact and scale", a table of figures dated 2026-11-24 from the health export, the dbt manifest and the test counts. It states 55 of 77 publish runs succeeded and links the October stall's ADR rather than hiding it;
  - "Key trade-offs", linking the seven ADRs and the hard-problems doc.

  The old "At a glance" table, whose counts were a month stale, is replaced. Operations now covers the watchdog, the notices issue and the Terraform module. "How this scales" is unchanged until the benchmark results land.

## 2026-11-23 (Pipeline health page)
- **A public pipeline health page** (`/[lang]/health/`, export 1.9.0 `health`; owner, from a 2026 article on data-engineering portfolios: show how the system runs, with numbers). It is linked from the footer and the Architecture page. It shows:
  - the last publish run and its result;
  - publish runs that succeeded in the last 30 days (honestly 18 of 34 on 2026-11-23, because of the October stall);
  - the median run time;
  - dbt results;
  - the 36-hour freshness target;
  - a bar per publish run (duration, failures in red with a cross);
  - daily fetch activity (requests, new files, failures);
  - warehouse table sizes over time;
  - per parsed table, rows kept, rows quarantined and the three most common reasons.

  Every chart has a "Show the numbers" table.
- **No new store for the history.** Publish runs come from the GitHub Actions API (`actions: read` added to publish.yml); fetch activity comes from the snapshot log, which records every fetch; table sizes are carried forward from the live `health.json` and appended to, one point per Karachi date, up to 365. A local export without those inputs still writes a valid document with those histories empty. Code: `src/roshni/export/health.py`, tests `test_health.py`.
- **Quarantine is shown with its reasons**, because a bare count misleads. Press releases set aside 3,366 lines against 3,097 kept, almost all "feeder without date, circle and time in scope": text around the schedules, not lost data.
- **Gate evidence:** pytest passes; vitest 556 (oracle regenerated on today's export, 514 cases); check:i18n (Urdu avoids English tool names), typecheck, lint, build and check:equity pass; axe 0 at 375 px on health and architecture, en/ur, light/dark.

## 2026-11-23 (Infrastructure as code for the optional Databricks path)
- **Terraform module in `infra/databricks/`** (owner chose Databricks). It declares only what the existing Databricks path uses: the `roshni_raw` and `roshni` schemas in the `workspace` catalog (a new catalog is optional, off by default), the `uploads` volume, a 2X-Small serverless SQL warehouse with 5-minute auto-stop (or an existing warehouse ID), a serverless job whose dbt task runs `dbt build` on this repo daily at 09:30 Asia/Karachi, **created paused**, and read grants for listed principals (none by default). Provider `databricks/databricks` pinned to 1.143.0.
- **Why reuse, not create, on Free Edition:** Free Edition allows "One SQL warehouse, limited to a 2X-Small cluster size" and already has one, and it has serverless compute only and no account APIs. So the default reuses the `workspace` catalog, the warehouse is reused by ID, and the job has no cluster block. With those settings nothing needs a paid workspace.
- **No credentials, no automatic apply.** Auth comes from `DATABRICKS_HOST`/`DATABRICKS_TOKEN` or a `~/.databrickscfg` profile; tfvars and state are git-ignored. The dbt task uses a profile Databricks generates from the warehouse, catalog and schema, so no token is stored in the job. CI (`infra.yml`, on `infra/**`) runs `terraform fmt -check`, `init -backend=false`, `validate` and tflint, never plan or apply. The schemas created by the 2026-10 run are adopted with `terraform import` (README).
- **Not proven until applied:** that the workspace accepts each object, that the generated dbt profile builds the project (the 2026-10 PASS=78 used `dbt/profiles.yml`), and the warehouse limit. Data still arrives only through `scripts/databricks_load.py`.

## 2026-11-23 (Hard problems written up, each backed by a test)
- **`docs/hard-problems.md`** describes seven places where the obvious approach or a tool's default gave wrong answers: press-release name matching (rules, then an LLM limited to listed candidates, held by the backtest), schedule versions keyed by SHA-256 and dated automatically, midnight-wrapping windows in two engines (the oracle), IESCO's scenario playbook, canonical poppler text with a content-keyed cache, the eight maintenance-workbook layouts, and the portable incremental `fct_planned_shutdown`. Each section links to the code and tests. All numbers are taken from this file and data-audit.md.
- **Three behaviours had no test and now have one:** `parsers/test_pdftext.py` (an xpdf banner is refused; the cache is keyed by content and page range, not by file name), a merged-data-cell case in `test_iesco_maintenance.py` (GSO-style dates merged down over several feeders), and `tests/test_incremental.py`. That last test runs dbt on DuckDB against a generated Parquet file and checks that a second run adds no duplicates and that a later run loads only new release files. It needs no data sources, so it runs in CI.

## 2026-11-23 (Architecture decision records)
- **The main design trade-offs are summarised as ADRs in [`docs/adr/`](adr/README.md)** (seven records: DuckDB with portable dbt SQL, static versioned JSON on Pages, private snapshot repository, GE vs dbt tests, rules-then-LLM entity resolution, automated review gates, publish after a failed snapshot plus the watchdog). This log stays the full, dated source; the records point back to its entries.

## 2026-11-23 (Tab names; first person)
- **"How it's built" is now "Architecture" and "The maker" is "Author"** (owner: the old names sounded informal). Urdu: ساخت and مصنف. The page kickers, the author card's label and the browser-tab titles use the same words, and the README links match. The URLs stay `/architecture/` and `/maker/`, so existing links keep working.
- **First person, not third** (owner): the Author card reads "Data engineer" (was "Data engineer, and the person behind Roshni"; Urdu ڈیٹا انجینئر). The README's About section now reads "I'm Ahmad Uzzam Masood, a data engineer in Islamabad, and I built Roshni", and the case study says "my approval". Code comments call the page the Author page. The footer credit "Built by {name}" stays, as an attribution line.

## 2026-11-08 (Watchdog: schedules stay enabled, a stale site is noticed)
- **Scheduled workflows are re-enabled weekly through the API** (`watchdog.yml`, job `keep-enabled`, Mondays 06:50 UTC). GitHub disables scheduled workflows in a public repo after 60 days with no repository activity. Commits to main now come only from the publish job, and only when seeds change; snapshots go to the private store. The job calls `PUT repos/{repo}/actions/workflows/{file}/enable` for snapshot, news, publish and watchdog, using the job's own token (`actions: write`). Calling enable on an active workflow is harmless and resets the inactivity timer. This is the method of the widely used keepalive-workflow action ("API mode"), chosen over empty commits to main. It cannot be proven short of waiting 60 days. The freshness check below is the backstop: a disabled snapshot shows up as a stale site within 36 h.
- **Freshness watchdog every 3 h** (`watchdog.yml`, job `freshness`, `.github/scripts/stale-site.sh`). It reads the live `data/v1/meta.json` (the query string skips the 10-minute Pages cache). If `last_updated` is more than 36 h old, or the file cannot be read after 3 retries, it opens one issue, "Live site is out of date" (label `site-stale`), that @-mentions the owner, so GitHub sends a notification and not only a watch email. While the site stays stale it comments with a mention at most once a day. It closes the issue when the site is fresh again. `last_updated` includes the dbt build time, so it advances on every successful publish even when no source changed. The watchdog is a separate workflow, not a step in news.yml, so a failing news fetch cannot hide it. The job stays green when it opens an issue: the issue is the signal.
- **Actions bumped off Node 20:** checkout v4→v7, setup-uv v6→v10.3.3, cache v4→v6, setup-node v4→v7. Release notes checked:
  - checkout v6 stores the persisted credentials in a separate file (publish's git push still works). v7 blocks checking out fork PRs in `workflow_run`/`pull_request_target`; publish checks out main.
  - setup-uv v8 stopped publishing major tags, so it is pinned to the immutable v10.3.3. v9 turned off cache pruning by default. v10 turns off the cache for `workflow_run` only when `enable-cache: auto`; we set `true`.
  - cache v5 and v6: Node 24 and ESM, with no input changes.
  - setup-node v5 caches automatically and v6 limits that to npm; we already set `cache: npm`. v7 removes the dummy `NODE_AUTH_TOKEN`; we do not publish to npm.

## 2026-11-08 (Resilience: one failed fetch or a changed schedule no longer freezes the site)
- **Publish also runs after a failed snapshot** (owner). A fetch error in any one source used to skip publish entirely, so the whole site froze. The snapshot store keeps every last good file, so publish now runs unless the snapshot was cancelled. The snapshot's failure issue still reports the fetch error.
- **K-Electric checks use physical bounds, not the hours seen so far.** The parser used to quarantine any feeder whose day did not total exactly 6 or 12 hours. Such feeders are now kept and flagged `total_not_6_or_12_h`, because a schedule with other hours would otherwise have emptied Karachi with no error. Matching bounds:
  - GE `kelectric_schedule.total_minutes`: 0–1440 (was {360, 720});
  - cycle number: 1–12 (was 1–4);
  - cycle minutes: 1–1440;
  - version average: 0–1440 (was 360–720);
  - dbt `stg_kelectric_schedule.total_minutes`: 1–1440;
  - dbt `fct_schedule_window.duration_minutes`: up to 1440.

  Lines with other than four cycles per feeder are still quarantined: the line pattern is built for four.
- **The browser gets a slim copy of the maintenance windows** (export 1.8.0, `maintenance_upcoming`). It has the 12 fields dark-now and My feeder use, windows from 7 days before the build on, and no GSO repeats. Today that is 14,994 rows and 5.6 MB, against 19,337 rows and 9.4 MB for the full document. The full `maintenance` document (used at build time for feeder and city pages) grows with every monthly file; the slim one stays about the size of what is announced ahead. Choosing a date more than a week back in "Scheduled now" no longer shows that day's maintenance.
- **Gate evidence:** pytest 257 passed; GE validate passes; dbt PASS=172; vitest 556, including the oracle (514 cases, regenerated on the 2026-11-08 export); typecheck, lint, check:i18n, build and check:equity pass. Home and My feeder load `maintenance_upcoming.json` in the browser with no console errors.

## 2026-11-08 (Review gates automated: the site was 17 days out of date)
- **What happened:** publish failed every day from 2026-10-23. K-Electric published a new schedule (`LSM-Oct-2028.pdf`, SHA-256 `df753bc6…`), and its version had no `source_documents` row, so `not_null_fct_schedule_window_effective_from` failed on 2,500 rows. From 2026-11-06 the snapshot also failed: IESCO added a ninth row, "PD GSC", to its maintenance listing, and discovery stopped on the unknown label. The site kept its 2026-10-22 build ("last updated 17 days ago"). The failure issues (#25, #28) were the only signal.
- **New schedule versions are dated automatically** (owner: "automate both"). After parse, `roshni effective-dates` adds a seed row for every stored version of an IESCO schedule, K-Electric schedule or K-Electric feeder list that has no row. The date is the one the file states (K-Electric: "applicable from 23rd October, 2026", first page, canonical pdftotext). Otherwise it is the HTTP Last-Modified date in Asia/Karachi, the same basis as every hand-made row. Each such row says `automatic: …` in `effective_basis`. Existing rows are never changed. The publish job commits the seed with the review decisions. The not_null test stays: it now fails only if dating itself fails.
- **New or missing listing rows no longer stop the snapshot.** A row the config does not name is fetched under a key derived from its label ("PD GSC" → `pd_gsc`). A configured row that disappears is skipped. Only a page with no XLSX rows at all, meaning the layout changed, is still an error. PD GSC (Project Director, Grid System Construction; same approved page) is added to the config with en/ur names. The `item` accepted-values test is replaced by not_null.
- **Visibility without stopping:** what the pipeline decides on its own (new rows, automatic dates) is written to `data/notices/*.md` and posted to one open "Pipeline notices" issue (label `pipeline-notice`, `.github/scripts/notice-issue.sh`). Failure issues are left for the unexpected.
- **PD GSC parsing:** the header is on rows 4–5 ("Timing" over From/To), followed by a column-numbering row. Times are written `0800 Hrs`, and a second header block appears further down. The parser now searches rows 1–8, reads From/To from the row under the header, accepts four-digit HHMM times (not three digits: "800" stays unreadable) and "Feeders Code", and skips numbering rows and repeated headers. November files: PD GSC 839 windows, 94 quarantined (60 grid-only rows naming no feeder, 34 windows from 18:00 to 18:00). GSO lost two quarantined repeated-header rows. Islamabad's November file has one typo, `05.12.226`, which is quarantined, not fixed.
- **Gate evidence:** pytest 256 passed (new: effective dates, discovery warnings, PD GSC layout, HHMM). A local run on the real store gave dbt PASS=172 with the new K-Electric version dated 2026-10-23 (625 feeders, mean 10.66 scheduled hours a day; previous version 618 feeders, 10.79).

## 2026-10-20 (My feeder tab; maintenance lead for IESCO without a level; news freshness)
- **"My feeder" is its own tab** (`/[lang]/my-feeder/`, second in the nav; owner). It has a search box and a pin (kept in this browser, as before). With a pin, the page covers that one feeder:
  - the lead: now or next scheduled window, power line, level chips;
  - "Coming up for this feeder": announced maintenance and matched press-release shutdowns from today on, up to 12 rows;
  - hours a day in its schedule: per IESCO level, or K-Electric's daily total;
  - a link to the full feeder page.

  The home page keeps a one-line pointer ("Your feeder: …, Open My feeder") above the dark-now stats, now laid out as a row. The national headline becomes the home page's h1, and "Your feeder" leaves the home "On this page" bar.
- **An IESCO feeder with no level chosen leads with its announced maintenance** (owner). The lead gives the window it is in now ("in an announced maintenance window until 14:00"), or else its next one (today or a date), or else says there is none from today on. A line says it comes from IESCO's monthly schedule, is a plan and not a measurement, and that a level shows the load-shedding schedule. GSO repeats count once. Choosing a level shows that level's schedule, as before.
- **News freshness, findings:** the feeds are fetched on schedule. `news.yml` (every 3 h) ran 4 times on 2026-10-19 because GitHub delays and drops scheduled runs. Every fetch returned valid feeds. The outlets' general feeds simply had no load-shedding headline between 2026-10-14 (when collection began) and 2026-10-20, and the older headlines come only from the topic feeds' archives. The 2026-10-20 headlines (Dawn, Business Recorder) were published after that night's fetch; a manual news run picked them up before the morning publish.
- **News strip says how fresh it is:** a line says the feeds are checked several times a day and the site is rebuilt every morning. When the newest headline is more than 30 days older than the build, it says "No new load-shedding headline has appeared in these outlets' feeds since {date}", so old items never pass for fresh. Options not taken: widening the filter beyond load-shedding words (a probe found mostly off-topic matches, such as "unannounced visit"), new outlets (they need owner approval) and rebuilding the site after every news run.

## 2026-10-19 (Reported 0 as "nil reported"; pinned home nav; maker card trimmed; QA fixes)
- **A reported 0 reads "nil reported" and sits off the colour scale** (owner chose this over showing the company's plan in the cell or a blank cell). The cell is grey and hatched with the words "nil reported", the legend has a matching swatch, and the popup still gives NEPRA's printed 0 and the plan badge. The Islamabad city page's stat tile and day ring use the same words. Why: a 0 coloured like "< 1" read as the best result on the scale, while it is the company's own claim, not a measurement.
- **Home "On this page" bar is pinned** (`components/PageNav.tsx`): it sticks to the top while the page scrolls, marks the section in view (`aria-current`) and adds "Dark now". Headings it links to stop below it. On phones the label is hidden and the links scroll sideways. The page order is unchanged (owner).
- **The maker card keeps only the name, quote and links** (owner: career details belong on the linked portfolio). The role, base, experience, employer, studies, tools and hobbies rows are removed.
- **Viewer QA fixes:** the shutdowns page's "Today" section said nothing was planned when only the press releases were empty. It now gives today's announced maintenance (windows and feeders, GSO repeats once) and links to it. Unlit maker chapters were dimmed below AA (3.9:1) and are now 0.55 opacity (AA).
- **QA notes not acted on:** "Your feeder" and "Who is dark now" are at the bottom of the page (owner kept the order). The news strip's newest headline is from 2026-07-13, and nearly all of them come from APP. A pinned IESCO feeder shows nothing until a level is chosen.
- **Gate evidence:** axe 0 at 375 px on home, city/islamabad, shutdowns and maker, en/ur, light/dark, no horizontal scroll; vitest 556; check:i18n; check:equity en+ur; build.

## 2026-10-19 (Facebook notices removed: the pipeline is fully automated)
- **The hand-recorded Facebook notices are removed** (owner: "I want the pipeline to be entirely automated"). Gone: seed `iesco_social_notices`, `mart_social_notices`, `test_notices.py`, the export document `notices` (schema 1.7.0), and the site's notices sections and About row. The seed never had a row. Options not taken: scraping facebook.com (logged-out pages are mostly behind a login wall, an account's cookies would break Meta's terms, and it contradicts the polite-client rule) and a paid scraping service. Meta's official API (Page Public Content Access, app review and business verification) stays possible later as an owner-approved source. IESCO's shutdown notices still arrive automatically through its press releases and maintenance schedules. dbt PASS=172.

## 2026-10-19 (Announced maintenance in "Scheduled now")
- **IESCO's announced maintenance windows join dark-now** as their own kind, `maintenance`, next to the press-release planned shutdowns, in both engines (Python `roshni.live.dark_now`, browser `web/src/lib/darkNow.ts`). They are matched on UTC bounds, the outage date is the effective date, and the area is the schedule file's listing row (circle, grid stations or construction). Each row is labelled "Announced maintenance (IESCO schedule), not a measured outage". Why: the windows are dated feeder schedules, the same kind of evidence as planned shutdowns.
- **A GSO row repeating a circle's window counts once** (`repeats_circle_window` rows are skipped). Other repeats across files stay, as printed. Windows whose feeder code is not in the feeder list are shown with the printed name, and a note gives their number.
- **The home page loads `maintenance.json` (about 9 MB) separately**, so the schedules and the pinned feeder never wait for it. The maintenance group and stat show "loading" until it arrives.
- **Gate evidence:** oracle 514/514 cases (12,892 maintenance rows), `npm test` 556, pytest 219 passed (30 needs_data_sources skipped), check:i18n, build, check:equity en+ur pass; axe 0 on the home page at 375 px in en/ur, light/dark. PR #21.

## 2026-10-18 (Islamabad's reported 0; IESCO maintenance schedules; Facebook notices)
- **A reported 0 never reads as "no load shedding"** (owner: "Islamabad cannot be shown as 0"). The figure stays as NEPRA printed it; Roshni does not change published numbers. Zero cells are hatched with a † and the note says a 0 is the company's own figure, not a measurement. Rows for companies whose own published schedule Roshni has carry a badge, "own schedule: 2–12 h a day" (IESCO: average hours per feeder at each interruption level, as a range because IESCO never says which level is in force) and "10.8 h a day" (K-Electric: the schedule in force at the latest month). Both are computed from the export, labelled as plans, and repeated in the cell popup. Options not taken: replacing the 0 with "disputed" (a judgement on the company's figure) and a "planned" layer (only two companies have schedules).
- **New source, owner-approved: IESCO monthly maintenance schedules** (`iesco_maintenance_xlsx`, `https://iesco.com.pk/maintenance-schedule`; robots allow). There are eight workbooks: the six circles split as Islamabad, Rawalpindi City and Cantt, Attock, Jhelum and Chakwal, plus GSO (grid stations) and construction shutdowns. Each gives dated feeder windows with a purpose: announced maintenance, not load shedding and not measurements. Details and counts are in data-audit.md §11.
  - **Parsing:** a header-driven parser (layouts differ by circle) with merged cells filled as Excel records them. Several dates in one cell give one window per listed date, flagged; anything unreadable is quarantined with a reason (185 of 18,761 rows). Every stored version is parsed, and dbt keeps one row per window from the newest file.
  - **Overlap:** GSO repeats 1,174 circle windows. Those are flagged (`repeats_circle_window`), so each file's figures stay as printed while totals across files count each window once.
  - **Site:** the Islamabad page (by month, with the Islamabad circle highlighted), the shutdowns page (all rows), every IESCO feeder's page ("Announced maintenance") and About. Export 1.6.0 adds `national.monthly_maintenance` and documents `maintenance` (18,737 windows, about 9 MB, read at build time; fixtures keep 15) and `notices`. dbt PASS=176+.
  - **Not done:** the dark-now view does not include maintenance windows yet. That needs the same change in the Python and TypeScript engines and the oracle.
- **IESCO's Facebook page is used only as hand-recorded notices.** facebook.com's robots.txt disallows all crawlers and forbids automated collection, so nothing is fetched (not by scraping, RSS bridges or third-party services). A person reads a post and adds a row to `dbt/seeds/iesco_social_notices.csv` with the link, date, kind, circle, areas, window and a short summary in our own words. `src/roshni/export/test_notices.py` enforces the rules, and the site shows them as "recorded by hand", linked to each post. The seed starts empty, and the sections stay hidden until a notice is added. Meta's official API (Page Public Content Access) was offered as an alternative and not chosen.

## 2026-10-18 (Portfolio round: maker page, dbt docs, incremental model, README, public repo)
- **The maker page** (`/[lang]/maker/`, new last tab) and a footer credit on every page (owner). The story is in the owner's own framing ("load shedding in my area of Islamabad"); it names no feeder as his. His details come only from his public portfolio (`azzammasood.github.io/about`) and GitHub profile. LinkedIn shows a sign-in wall and was not used beyond the link. Urdu by Claude (delegation in force), in `docs/urdu-review.md`.
- **Freshness badge** in the masthead: the time since `meta.last_updated`, computed in the browser. Past 30 hours (the daily run plus slack) it says the data may be out of date, in text, not colour alone.
- **dbt docs and lineage graph** are published at `<site>/dbt-docs/` by the publish job (`roshni dbt-docs`, i.e. `dbt docs generate --static`: one self-contained page about 3 MB in size). `dbt/models/overview.md` is the landing page. Column descriptions are still sparse (1 of 74 documented columns); every model has a description.
- **`fct_planned_shutdown` is incremental** (unique key `shutdown_id`; DuckDB `delete+insert`, Databricks `merge`; new source files only). A full run and a second, incremental run both give 1,930 unique rows; dbt build PASS=157. CI still builds a fresh DuckDB file, so production runs are full builds. The incremental path matters on a persistent warehouse.
- **Raw snapshots moved to a private repo** (owner): `azzammasood/roshni-snapshots`, branch `data-snapshots`, copied with full history (same head commit). The workflows clone it over SSH through `.github/actions/snapshot-store` with secret `SNAPSHOTS_DEPLOY_KEY`. The old branch is deleted from this repo before it goes public. A full-history scan found no secrets, and main's history never contained a PDF or XLSX. The second account's name was removed from the notes (owner).
- **README rewritten for portfolio readers**, with screenshots (`docs/img/`, taken with headless Edge from a local build of the live data), a Mermaid architecture diagram, a "How this scales" section and `docs/case-study.md`. The old README's "AWS + Terraform reference deployment" claim is gone: no Terraform exists in the repo, so AWS appears only as a scaling design.
- **Not done:** a video walkthrough (Claude cannot record one); the README's screenshots stand in.

## 2026-10-17 (About sources grouped; skyline fits its box)
- **About › Sources: one row per source.** IESCO publishes one schedule file per circle, so its name appeared six times. Its files are now listed together in one row ("6 files"); effective date, published label and basis are each shown once when the files agree.
- **Masthead and footer skyline lay themselves out for the box they are drawn in** (`components/Skyline.tsx`, client). The old fixed 1100-unit drawing was cropped to the bar's shape (`slice`), which cut the outer towers in half on phones and wide screens. Towers are now spaced across the measured width, so the outer ones always stand whole (about 10 to 15 px from each edge), and the wires run on past both edges. Static HTML still uses the 1100 layout until the first measurement.

## 2026-10-15 (City pages, grid popup; owner's Islamabad sources)
- **Owner's proposed Islamabad sources:**
  - The attached `islamabad sep 2026 load management iesco.xlsx` is byte-identical (SHA-256 `f0336196…`) to `iesco-islamabad-sep26.xlsx`, which the daily snapshot has fetched from `iesco.com.pk/load-shedding` since January (HTTP 304 on every recent check). Nothing new to ingest.
  - **IESCO's Facebook page is not added:** facebook.com's robots.txt has `User-agent: * / Disallow: /` and says automated collection is prohibited without written permission. The polite-client rule (robots.txt for every host) rules it out.
  - The NEPRA 0 for IESCO stays as reported. The Islamabad page now sets it beside IESCO's own published schedule, which plans 2 to 12 hours a day per feeder depending on the level, without claiming which level is in force.
- **Grid cells are buttons** that open a popup growing from the cell. It shows the reported value, the rank that year (ties share a rank), the change from the previous year, a sparkline of every year and a link to the city page. Escape, a click outside or a sideways scroll close it, and focus returns to the cell. Row headers link to city pages.
- **Lead sentence:** when a company reported 0 in the newest year, it is named ("GEPCO and IESCO reported no load shedding to NEPRA; the other companies reported between 0.02 and 10.25 hours a day") instead of "between 0 and 10.25".
- **City pages** (`/[lang]/city/`, `/[lang]/city/<slug>/`; new "Cities" tab). One page per company in NEPRA's tables, named by its main city.
  - Every city page has stat tiles, a year-by-year line chart (the city emphasised, the other companies as grey hairlines, their median as a darker line; one axis; hover/arrow-key crosshair; table view) and "share of the day" rings (one ring per fiscal year, arc = reported hours out of 24).
  - Islamabad adds IESCO's schedule as a 24-hour clock plus a grid-by-hour matrix, for any circle and interruption level. It also shows planned shutdowns for the Islamabad circle (press-release circles matched by name, "Rawalpindi" → Cantt and City).
  - Karachi adds K-Electric's schedule clock and an IBC-by-hour matrix ("among listed feeders only").
  - Shares count feeders with any scheduled minutes in the hour. The median across companies is descriptive context only. Charts use the site's ink/accent tokens: one emphasised series, one hue for magnitude, no categorical palette.
- **Architecture page jitter:** the cards' blur fade-up and the tool tiles' staggered entrance ran on top of the page slide. Both are removed; the wire pulses and lamps stay.

## 2026-10-15 (Heatmap follow-up; tool logos)
- **Heatmap hover toned down** (owner): the hovered cell lifts 6% with a wire outline and one soft brighten; other cells and rows no longer dim.
- **IESCO and GEPCO show 0 for FY 2024-25 because NEPRA printed 0**, not a parser error. The FY 2024-25 report's section 3.6 table (report lines 2263-2264) gives IESCO `… 2.5 0` and GEPCO `… 0.22 0`, and its text says "IESCO, FESCO, GEPCO, and LESCO reported negligible load shedding". The parser only accepts a row with one number per year column, so a dash or blank is quarantined, never stored as 0. The value stays as reported; the grid now says what a 0 means and points at NEPRA's caveat.
- **No FY 2025-26 column because NEPRA has not published that report yet**: the daily snapshot's view of NEPRA's report list (last check 2026-10-14) has FY 2024-25 as its newest report. A note computed from the data says that years are July-June fiscal years, names the newest year and the next one to come, and links to Roshni's own month-by-month records for 2026. Column headers now read "FY 2024-25". Nothing is estimated for missing years.
- **Tool logos on "How it's built"** from `simple-icons` (CC0, a dev dependency rendered to inline SVG at build time, so no third-party requests). The marks remain their owners' trademarks and only name the tools; the page says so. Tools Simple Icons does not carry (dbt, Great Expectations, httpx, poppler, axe, JSON Schema, Beautiful Soup, openpyxl, RapidFuzz) get plain lettered tiles, never lookalike marks. Marks too dark for the night tile are drawn in paper white.

## 2026-10-14 (Owner visual review: motion, month names, architecture page, UX pass)
- **Motion layer** in `web/src/app/[lang]/motion.css`; all of it is decorative and off with reduced motion (the static page is complete without it). National grid: the hovered cell flickers on with a spreading wire ring and scales up while the rest of the grid browns out (its row stays half lit, its row header gets a wire). Colours and text never change, so contrast checks still see the resting grid. Every filled cell now has a title ("IESCO, FY 2021-22: 3.4 hours a day reported to NEPRA").
- **Theme switch** spreads the new theme as a circle from the toggle (View Transitions API, `lib/theme.ts`); instant without the API or with reduced motion. **Header tabs** slide the page toward the reading direction (later tab `nav-forward`, earlier `nav-back`, mirrored for Urdu) through a React `<ViewTransition>` in `app/[lang]/template.tsx`; the tab wire glides to the new tab. Other navigations do not animate, except the feeder page's new back link (`nav-back`).
- **Opening animation** now has a loading line (stalls like a real download), a percentage and three status lines, and lasts about 3.6 s instead of 2.2 s (owner asked for the page to feel like it is loading heavy data). It is still first-page-only and skipped with reduced motion; any click or key skips it once React has loaded.
- **Feeder finder:** choosing a feeder shows a ~1 s "Reading the schedule for …" step (a spark runs into the bulb) before the lead story arrives line by line and its power line draws itself. Instant with reduced motion.
- **Month labels read "Sep 2026" / "ستمبر 2026"** (owner): month-by-month columns, the by-circle table and press-release numbers ("No. 12 (Oct 2026)"). This narrows the 2026-10-13 "ISO everywhere" rule to full dates and times, which stay ISO; month names are fixed tables in `lib/time.ts` so server and browser print the same text, and `<time dateTime="2026-09">` keeps the machine-readable value. Fiscal years stay "2021-22". The equity page shows no month labels, so its number gate is unaffected.
- **New "How it's built" tab** (`/[lang]/architecture/`, portfolio page, owner): the six pipeline stages as an ordered list drawn as a diagram (wires carry a pulse, lamps light in data order, two rows snake on wide screens), what runs it, what keeps it honest, live counts from the published files, and the rules it follows. Tool names stay Latin in both languages and live in the page, not the dictionaries. Links only to the public site repository (the pipeline repository is private).
- **UX pass:** NEPRA footnotes sit on their own lines with 2 rem and a rule before the caveat; home page "On this page" jump links; month bars grow and lower home sections fade up on first scroll (`Reveal`, applied only after hydration and below the fold); loading skeletons for the feeder lead and listings; a floating back-to-top button; header tabs are one swipeable row on phones; "14 more in the table below" links to the table; feeder pages link back to "Scheduled now".
- **New Urdu strings reviewed by Claude** (delegation of 2026-10-12/14 still in force) and listed in `docs/urdu-review.md`.

## 2026-10-14 (K-Electric schedule history for the month-by-month row)
- Resolves the open item below: every stored K-Electric schedule version is summarised (`kelectric_schedule_version`: feeders, mean scheduled minutes, provenance; the current file reuses its parse, older versions are parsed once each) and joined to its effective date from the `source_documents` seed (`mart_ke_schedule_history`). Each month shows the version in force at its end (`ke_months`, unit-tested with two versions); a month where a new schedule took effect is flagged (`changed_in_month`) and says "new schedule from <date>". Earlier months are never back-filled.
- Definition: the average is over all feeders in each schedule version (618 now, 10.79 h), not the separate feeder list (617, 10.78 h), because older versions need not match the current list.
- Export schema 1.5.0 (additive: `MonthlyKeSchedule.changed_in_month`). dbt PASS=157.

## 2026-10-14 (Fonts self-hosted; Urdu review of the redesign and national-context strings)
- **Fonts:** the build no longer fetches Google Fonts (a publish run had failed on a bad font response). The WOFF2 subsets the site uses are committed in `web/src/app/fonts/` with each family's SIL OFL 1.1 licence (owner approved committing them): DM Serif Display, Source Serif 4 (variable), IBM Plex Mono 400/600, Noto Nastaliq Urdu (Arabic, variable; ~350 KB in all), loaded with `next/font/local`. Latin runs on Urdu pages fall back to Source Serif 4.
- **Urdu review delegated to Claude** (owner, same day): all 131 new or changed strings were read against the English. Ten fixed: `national.top` gained its missing object (لوڈ شیڈنگ); caveat is انتباہ, not وضاحت (clarification); clock times use بجے, not پر (`lead.next`, `statKe`, `statPlanned`, `statLevel`); `lead.statKe` and `equity.review.line` reworded to read after the big number ("… میں سے"); the K-Electric feeder-list label uses نقصان کی کیٹیگری with feminine agreement; `monthly.soFar` and `monthly.keNote` word order. `docs/urdu-review.md` regenerated.

## 2026-10-14 (Month by month, from Roshni's own records)
- **NEPRA has no monthly load-shedding series.** Its half-year report (Jul–Dec 2024, same listing) has monthly tables, but its section 18 "Interruptions" counts faults and planned maintenance outages by voltage level, a different measure with implausible values (IESCO 12,600 planned 132 kV interruptions in July 2024); not used. **Owner chose a monthly series from Roshni's own data instead** (same day).
- **IESCO planned shutdowns per month** (`mart_monthly_iesco_shutdowns`): windows, summed window hours (one per feeder window) and distinct press releases per outage month and circle. Announced maintenance, not load shedding and not measurements, and labelled so. First run: 2026-07 (from the 16th, when collected releases start) 515 windows / 2,755 h / 14 releases; 2026-08 791 / 3,907.5 / 29; 2026-09 368 / 1,675 / 17; 2026-10 (to the 14th) 256 / 1,186 / 7. Months only partly covered are hatched and say which dates they cover.
- **K-Electric scheduled hours per month:** average scheduled hours a day across listed feeders (10.78 h, 617 feeders) for each month from the current schedule's effective date (2026-08-05) to the build month; earlier months are blank ("no schedule on file"), never back-filled. Months are expanded in the export (Python), not with a DuckDB-only date spine, so dbt SQL stays portable. Open: when K-Electric publishes a new schedule, earlier months must keep the old schedule's value, which needs every schedule version parsed (not just the latest).
- **IESCO load-shedding schedules are not monthly:** IESCO never says which level is in force.
- Export schema **1.4.0** (additive): `national.monthly_shutdowns`, `national.monthly_ke`, `national.as_of`.
- Also (same day, PR #9): `known_broken` URLs per source; NEPRA's dead FY2023-24 link is a logged gap, not a failed snapshot run (it had blocked the first deploy after #7).

## 2026-10-14 (N4: NEPRA's order on K-Electric)
- **Document:** NEPRA order "LAD-01 … under section 27C of NEPRA Act 1997 in matter of K-Electric", dated 2026-08-31 (linked from nepra.org.pk's home page; the news reports of 2026-09-01 describe it). Registered as `nepra_ke_order` (fixed URL, fetched once); robots.txt allows it.
- **Parsed as printed** (`parsers/nepra_ke_order.py`): the category summary (feeders, consumers, average AT&C %, K-Electric's own scheduled hours) and each category's average-daily-outage bands. Bands must add up to the category's feeders and consumers and to the table's total row, or the category is quarantined. Result: 3 categories (620 feeders, 2,369,902 consumers), 10 bands, nothing quarantined. Shares above schedule from NEPRA's printed band percentages: Very High Loss 91.1%, High Loss 81.9%, Medium Loss 68.4%, which equal the figures in the order's own text (golden test).
- **Wording:** NEPRA's analysis of outage data K-Electric supplied (average daily outage including load shedding), attributed every time ("What the regulator found", "NEPRA order dated 2026-08-31", link to the PDF). The order states no period for the data and the page says so. Never presented as Roshni's measurement; the "schedules are not measurements" rule still holds for everything Roshni computes.
- **Where:** `equity.regulator_review` (export 1.3.0, additive, optional), so `check:equity` traces every number in the new section; Karachi equity page section after the IBC skyline: per category, the share above schedule, one stacked bar of NEPRA's band shares (within schedule muted, above it dusk to night) and the bands as text.

## 2026-10-14 (N3 follow-up: more feeds, more often, latest whenever)
- **Owner approved** (same day) category and topic feeds of the same four outlets: Dawn business and Pakistan, Business Recorder business-finance and Pakistan, Tribune business, Pakistan and `feed/load-shedding`, APP business and the `load-shedding` / `loadshedding` tag feeds (robots.txt allows each; Dawn's trend feeds return 503 and Business Recorder has no tag feed, so none from them). 14 news feeds in all, each stored trimmed.
- **News every 3 hours:** `.github/workflows/news.yml` (cron `15 */3 * * *`) runs `roshni snapshot --only 'news_*'` (new: `--only` takes shell-style patterns). It shares the `snapshot` concurrency group, so the two never push to `data-snapshots` at once, and it is not named `snapshot`, so it does not trigger `publish`: the site still publishes daily (one LLM report per day), from every headline caught since. CLAUDE.md's "daily" rule now names this exception.
- **Latest whenever:** `mart_news_headline` shows the 12 newest headlines however old (no 45-day window). The topic feeds carry older stories, so the strip is not empty on a quiet day; each headline shows its own date. First run: 44 headlines, newest 2026-07-13 (APP), oldest shown 2024-08-26.
- **Gas excluded:** "gas load shedding" (SNGPL, SSGC) is another utility; a headline matching gas words and no electricity word is dropped, at trim time and again at parse time (shared `is_load_shedding_headline`, so stored headlines follow rule changes; dropped ones are quarantined with the reason). "power, gas loadshedding" stays. First run: 5 dropped.

## 2026-10-14 (N3: news headlines)
- **Trimmed at fetch time** (`fetch/trim.py`, `trim: news_headlines` in `config/sources.yml`): each RSS/Atom feed is reduced to the stories whose **headline** matches electricity-specific phrases (load shed / loadshedding / power or electricity cuts, outages, shortfall, breakdown; a bare "outage" or "blackout" also matched internet, gas and media stories, so they are not used). Only headline, link and publication time are stored, as JSON (`roshni-news-headlines/1`); article text, summaries and images never are. The trimmed JSON is what is hashed, so unchanged matching headlines are "same content". An unreadable feed is logged as an error and nothing is stored. Standard-library XML (expat >= 2.4.1: no entity-expansion bombs, no external entities) after a 5 MB cap.
- **Table and page:** `news_headline` (one row per link, earliest sighting wins) → `mart_news_headline` (up to 12, the 45 days before the newest) → export document `news` (schema 1.3.0, label "Headlines as published by each outlet, linked to the original; not Roshni's reporting") → "In the news" strip on the home page under the national table: outlet, date (Karachi), headline in the outlet's language (marked `lang="en"`), link to the original in a new tab, and the note that the words are the outlets', not Roshni's. Empty state says so plainly.
- **Coverage limit (open):** the daily fetch sees only each feed's latest items (Dawn 28, Business Recorder 30, Tribune 73, APP 10 on 2026-10-14); stories published and rolled off between fetches are missed. On 2026-10-14 none of the 141 items matched (one APP headline mentioned "energy" cooperation, correctly excluded). Options for the owner: the same outlets' business/energy category feeds, or fetching news more than once a day (the polite-client rule says daily).
- Also fixed `web/scripts/gen-types.mjs`, which dropped any schema property literally named `title` while stripping Pydantic's per-property titles.

## 2026-10-14 (N2: NEPRA reported load-shedding hours)
- **Storage (owner, 2026-10-13):** NEPRA report PDFs are committed whole to `data-snapshots` (public, fetched once); news feeds will be stored as trimmed copies (load-shedding items only: headline, link, date, outlet), never full feeds or article text (N3).
- **Parser:** `parsers/nepra_per.py` reads section 3.6 "Load Shedding (Hours)" of each report, a five-year comparison table (companies x fiscal years). Seven reports have it (FY2016-17 … FY2024-25 editions), covering FY2012-13 to FY2024-25. The four older-layout reports (FY2013-14, FY2014-15, FY2018-19 and one undated) have no such table and are **quarantined with a reason**, not parsed by guesswork; their years appear in later comparison tables. Only section 3.6 is used (not the single-year section 2.6 tables) so every year comes from the same kind of table.
- **One value per company and year** (`mart_nepra_load_shedding`): the earliest report that lists the year, normally that year's own. FY2023-24 comes from the FY2024-25 report (its own report's link is a 404). Restatements that differ by more than 0.01 h are flagged (`values_disagree`), never averaged or fixed: only K-Electric FY2021-22 (3.4 in the FY2021-22 and FY2022-23 reports, 2.6 in FY2024-25; 3.4 shown, footnoted).
- **Export 1.3.0 (additive):** new `national` document (series, reports used, gaps, basis, NEPRA caveat, verified policy events from `config/policy.yml`) with its own label, "Load-shedding hours as reported to NEPRA by each distribution company, not measured outages". The basis, caveat and gap note are export text with required Urdu translations (`check:i18n`).
- **Home page:** the national picture comes first (owner's idea), then the pinned feeder. A company x fiscal-year table in five stepped colours from lamp yellow to night blue (< 1, 1–3, 3–6, 6–9, 9+ hours), each AA with its text (5.3:1 or better; a smooth gradient failed contrast mid-range). Companies sorted by the latest year, each with its city; the latest year is outlined. NEPRA's caveat and the basis always sit under the table; the PM's 2-hour directive is a dated policy note (wording follows `policy.yml`: "a maximum of 2 hours", no "a day").

## 2026-10-13 (New sources approved: national context and news)
- **Owner approved three new sources** after a shortlist (robots.txt checked for each host; all allow the paths used):
  - `nepra_per_distribution`: NEPRA's annual Performance Evaluation Reports of the distribution companies, discovered from `nepra.org.pk/publications/Performance Reports.php` (`listing_pdfs`, fetched once per URL). Used for a year-by-year chart of **load-shedding hours as reported to NEPRA** by each distribution company and K-Electric. Wording rule: these are the companies' own reported figures compiled by the regulator, not Roshni measurements; NEPRA itself says they are under-reported (FY2024-25: monitoring finds 8–10 h/day in PESCO, QESCO, SEPCO, HESCO), and that note is shown with the chart.
  - NEPRA decisions on K-Electric (e.g. the 2026 review of 620 feeders, outage hours vs schedule): a one-off document, registered when the exact decision PDF is confirmed (phase N4).
  - News headlines: RSS feeds of Dawn, Business Recorder, Express Tribune and APP (`news_*`), filtered for load-shedding stories. **Only headline, outlet, date and link are shown**: no article text, no summaries, no LLM. Statements in headlines are the outlet's, not Roshni's.
- **Not approved:** national daily shortfall (MW) figures: no official publication found, only news reports with conflicting numbers.
- Phases: N1 sources + first snapshot (this entry) → N2 NEPRA parser + trend chart → N3 headlines → N4 K-Electric decision note.
- Front end (same day): theme toggle (system/light/dark, `roshni:theme`, applied before paint by an inline boot script; tokens use CSS `light-dark()`), an opening animation on the first page of a session (pure CSS, skipped for reduced motion), a light-bulb logo that flickers on click, the feeder finder's results float over the page, About names each source. Fixed a hydration error on K-Electric feeder pages (`<title>` with a component child in `HourBars`) that also dropped the chosen theme.

## 2026-10-13 (Site review fixes: owner tested the live site)
- **One date format: ISO `YYYY-MM-DD` everywhere** (tables, footer `2026-10-13 17:21`, About, the weekly summary as "week of <Monday>", press-release months as `2026-10`). Language-neutral, already used in every table, and the equity number gate keeps working (it recognises ISO dates; the Monday of the report's ISO week is now an allowed date). The K-Electric source note in `source_documents.csv` was reworded to match (no "5 Aug 2026"; the 2026-09-11 directive is now called the load-shedding directive).
- **24/12-hour clock toggle in the header**, stored per viewer in localStorage (`roshni:clock`); static HTML is 24-hour and the browser re-renders times after hydration. The home page's `datetime-local` input (format set by the browser's locale, e.g. `10/13/2026 05:43 PM`) is replaced by an ISO date box that opens the native calendar plus hour and minute lists in the chosen clock. Time, level and search are kept in the URL (`?at=…&level=…&q=…`) so a view can be shared.
- **Names:** IESCO circle ids are shown as names (`ajk` → AJK); census names are re-cased for display (`BALDIA SUB-DIVISION` → Baldia Sub-division); the "IBC - " prefix is dropped where the label already says IBC. **Feeder and grid names stay exactly as published** (hundreds of acronyms such as RMU, KDA, PECHS, PTCL; people match them against posted lists). Display only: exports and seeds are unchanged.
- **Export schema 1.2.0 (additive):** `match_review` on planned shutdowns and `review` on locality matches (`method` exact/fuzzy, `reviewed_by` rules/llm/claude/owner from the seed note prefix, `reviewed_on`, `reason`), and `PlannedShutdown.release_period`. The match confidence shows a tooltip (hover, focus or tap): what the percentage measures (name similarity after normalising; 100% = identical) and who accepted the match, when and why. Exact matches now say "exact match" with the same explanation.
- **Weekly summary named the lowest IBC without its filter** (2026-W42: "Johar - I, 46.7%" while F.B. Area is 0%, n = 4). The highest/lowest facts only cover IBCs with at least 10 scheduled feeders; drafts that use them must now say "at least ten" (validator rule + prompt rule + test). The prompt and fact label say "AT&C", not "ATC".
- **Equity tables:** each column uses one number of decimals, padded and never rounded (e.g. `63.0%`, rho `-0.390`), so every value still equals the export. Mean scheduled hours stay decimal hours (header now "a day"); converting to h:mm would show numbers the gate cannot trace.
- Also: branded bilingual 404 (`app/global-not-found.tsx`, `experimental.globalNotFound`), sortable shutdown columns, shutdown table fits 375 px (window, circle and release fold under date and name), K-Electric chart full width with a 0/30/60 min axis, IESCO grid labels every hour and lists each level's windows, About lists the press releases and explains label vs effective date, the brand row keeps the clock toggle and language link on one line on phones, and the language link's accessible name now contains its visible text (axe label-content-name-mismatch). New Urdu strings are in `docs/urdu-review.md`; **the owner delegated their review to Claude** (same day), which fixed four: a singular/plural clash in About › Matching, the similarity sentence reordered to "…کے ناموں میں {pct}% مماثلت ہے", plural "پریس ریلیزیں", and an ambiguous "وہ" in the K-Electric source note. Checked rendered in RTL (names in quotes stay isolated; reasons stay marked English).

## 2026-10-13 (LLM review of the names the rules leave pending)
- **Owner: automate the remaining judgment cases too.** `src/roshni/resolve/llmreview.py` runs after the rules (`roshni resolve --llm`, used by publish) on press-release names still pending, through the same OpenRouter chain and $0.01 cap as the narrator (Haiku 5.5 on credits, free models after). The prompt carries the written review rules ("when unsure, reject; a wrong match is worse than no match"). Guardrails: the model may only pick a candidate already listed for that name or reject all (it cannot invent a feeder); the reply must be a JSON list that validates completely (known subject, offered candidate, one decision per name, short reason), otherwise it is ignored and the names stay pending; a partial answer decides only the names it covers; at most 40 names per run. Decisions carry `llm-review <date> <model>: <reason>`; the displayed match confidence is unchanged.
- **Decisions are made once:** publish now commits `dbt/seeds/review_*.csv` back to main after the build (bot commit, `contents: write`, full-history checkout, pull --rebase and up to three push attempts; if main keeps moving it warns and the decisions are re-made next run). Owner or Claude decisions are never overwritten (only undecided rows are touched).
- The OpenRouter client was refactored: `ask(system, prompt, check, …)` holds the chain logic (live list, cap, cache re-validation, 429 retry, empty/cut-off/error replies); `narrate()` is a thin wrapper (all 36 narrator tests unchanged and passing).
- Not yet exercised on a real pending name (there were none after the rules and the backtest corrections); tests use a mocked API. The first real use will show in the publish log (`llm_accepted` / `llm_rejected` counts) and as a bot commit.

## 2026-10-13 (Automatic review of press-release names)
- **Owner chose option A: codify the review rules.** `src/roshni/resolve/autoreview.py` runs inside `roshni resolve` (so daily in publish) on press-release suggestions with no decision; earlier decisions are never changed. Rules: reject when the subject already has an exact or accepted match, when both names carry numbers and they differ, or when they differ only in single letters; accept when the bracketed part names the feeder ("F-10 (Kala Base)" → KALA BASE) or when every word has the same consonant skeleton *and the same ending vowels* and no other candidate qualifies; everything else stays pending. Normalisation: roman numerals = digits, letter+digit runs split ("G8" = "G-8"), leading zeros dropped, Dk = Dhoke, izafat "e" dropped. The ending check keeps out the overturned extra-syllable cases (JALALA/JALALIA, SOHAN/SOHANA, BANNI/BANN, BHANGALI/BHANGAL) while accepting Haidri/Haideri, Chaudrian/Chodrian.
- **Backtest** (every past `claude-review` row cleared and re-decided by the rules): the rules decide 222 of 335 reviewed rows and agree with all of them except two, where the rules were right and the 2026-10-10 review was wrong: `Scheme-II` → SCHEME-2 and `Iqbal Road-II` → IQBAL ROAD 2 had been rejected although the written rule says roman numerals = digits (the audit correctly overturned Scheme-II → SCHEME-I but also rejected the right candidate). Both corrected to accepted (note `claude-review 2026-10-13: corrected`): 10 windows move from unmatched to matched (1,058 → 1,068). First version of the rules disagreed on 16 rows; fixed by splitting "G8", dropping leading zeros, sending one-sided numbers ("PHA-1" vs PHA) to pending instead of rejecting, and the bracket rule.
- The backtest is a CI test (`test_backtest_agrees_with_every_reviewed_decision`): any future rule change that contradicts a reviewed decision fails CI. Feeder-to-locality and IBC crosswalk reviews are unchanged (the IBC crosswalk is never auto-accepted).

## 2026-10-13 (Delegated review: press releases of 13-14 Oct)
- 9 names were pending after the daily resolve. Accepted: Attock `Gulshan Sehat` → GULSHAN E SEHAT (izafat vowel), Rawalpindi City `Haidri Chowk` → HAIDERI CHOWK (skeleton), Rawalpindi Cantt `Askari Heights (IV)` → ASKARI HIEGHT-4 (roman IV = 4, typo, only candidate). Rejected: `Sector A-2`, `Sector B-2` (number dropped; Scheme-II precedent; SECTOR A vs SECTOR A (DHA) ambiguous), `Commercial-I`/`-II` → COMMERCIAL CENTER (substance differs; both point to one candidate), `Sector-C`, `A-Block` (different letter). Fuzzy alternatives of subjects with an exact match rejected. Result: matched 1,058, out_of_scope 428, unmatched 444, pending 0; dbt PASS=129.
- **Flagged for the owner, not edited:** `tests/test_warehouse.py::test_static_export_validates` pins `planned_shutdowns == 1853` (the 65 releases parsed in Phase 2, data-audit §8). With today's snapshots the local export has 1,930 windows, so this local-only test (skipped in CI) now fails by design of the data, not by a regression. Owner chose option A: the test now counts windows from the 65 audited releases (SHA-256 list in `tests/fixtures/audited_press_releases.txt`, first fetched 2026-10-06), which still yield exactly 1,853, and only requires the full export to have at least that many.

## 2026-10-13 (Narration: prepaid credits first, then free)
- **Owner: use the prepaid OpenRouter credits ($4.97) on a cheap model first, free models when they run out.** Chain: `anthropic/claude-haiku-5.5` (owner asked for "a cheap efficient model like Haiku 4.5"; Haiku 5.5 is listed at $0.10 / $0.50 per M tokens vs $1 / $5 for 4.5, about $0.0006 per report), then the free models. Publish runs with a $0.01 cap (Haiku's worst case is about $0.0012). When credits run out OpenRouter answers HTTP 402, logged as "out of credits", and the chain moves on to the free models; no config change needed. Supersedes the $0 cap of 2026-10-12.
- ~~`reasoning.effort=low` only for `:free` models~~ (superseded the same day): the first Haiku 5.5 run used all 2,000 output tokens, mostly hidden reasoning, and a **cut-off draft ending mid-placeholder ("rho = {rho_loss_hours_r") passed validation and was published** (live briefly; the numbers shown were correct, the last sentence was cut). Fixes: the validator rejects any `{`/`}` left after complete placeholders (this also invalidates the cached bad draft); a reply with `finish_reason=length` is rejected; `reasoning.effort=low` goes to every model; `max_tokens` 4000 (Haiku worst case ~$0.0023, cap unchanged at $0.01).
- **A cached draft that fails validation is discarded and the model asked again** (the cut-off draft had blocked Haiku from cache). Result 2026-10-13: Haiku 5.5 accepted (2,543 + 1,784 tokens, $0.0011); the published 2026-W42 narrative was reviewed by Claude against all 25 facts: complete, every number correct and correctly described. Minor: it omits "among IBCs with at least ten scheduled feeders" in the highest/lowest sentence (still correct under that rule).
- **Narrator cache persisted between publish runs** (actions/cache on `data/cache/narrate`): accepted drafts are keyed by (model, prompt), so unchanged facts cost nothing on later runs.

## 2026-10-12 (Daily resolve and free-model narration)
- **Publish now runs `roshni resolve` and a second `roshni build`.** Before, a press-release name added after the last local review had no seed row, and `fct_planned_shutdown_feeder` fell through to `unmatched`, so never-reviewed names looked reviewed-and-failed. Now new names get candidates daily: exact unique matches auto-accept (Phase 4 rule), the rest show `pending_review` until a review session. Seed edits made in CI are not committed; the committed seeds keep every decision.
- **Transmission assets are `out_of_scope`, not `unmatched`.** Parser-flagged 132 kV lines and grid transformers are excluded from matching by rule (they are not feeders), but had no seed row and so were labelled unmatched. Rehearsal on the 12 Oct data: out_of_scope 335 → 428, unmatched 517 → 423, matched 1,027 → 1,028; dbt PASS=129; the release-03 golden test is unchanged.
- **Review (delegated):** `Rawalpindi City: Dk Chaudharian` → DHOKE CHODRIAN accepted (Dk = Dhoke; same consonant skeleton; same as the accepted `Dk. Chaudrian`). That was the only new pending name.
- **Daily narration uses OpenRouter free models (owner).** `config/narrator.yml` ends with four `:free` models (nemotron-3-ultra, gemma-4-31b, nemotron-3-super, gemma-4-26b; unknown ids are skipped against the live list). Publish runs `report --engine auto` with `ROSHNI_NARRATOR_SPEND_CAP_USD=0`: every paid model's worst case exceeds the cap and is skipped, so only free models run (at most 4 requests per run, within the 50/day free tier). Local runs keep the $0.05 cap and paid-first order. Needs the `OPENROUTER_API_KEY` secret (owner adds it; Claude never enters keys); until then, and whenever no free draft passes validation, the template is used.
- **First free-model runs (2026-10-13, owner added the key):** run 1 crashed on a `content: null` reply (fixed: empty replies skip to the next model; `TypeError` added to the auto fallback). Later runs logged, per model: validator rejections (digits, a copied `{id}` placeholder, "discrimination"), HTTP 429 from busy free endpoints, a reasoning model out of tokens, and a 200 response carrying an error object. Fixes: `reasoning.effort=low`, `max_tokens` 2000, one 429 retry (`Retry-After`, ≤20 s), prompt tells models to write the bands as words and shows formats with real fact ids, error bodies skip to the next model, nemotron-3-super dropped. Fifth run: **nemotron-3-ultra:free accepted, $0.00**; the published 2026-W42 narrative was reviewed by Claude against all 25 facts: every number correct and correctly described. The validator then blocked digits but not number words ("Two" appeared, correctly equal to `medium_12h`); closed the same day: a number written as words must equal a fact value, except the schedule bands ("twelve hours", "six" standing alone) and the small-n threshold ("at least ten"); "no one" and words like "often" are not numbers. The real template still validates against the live facts.
- OpenRouter is prepaid (no later bill). The owner's $0.01 usage matches the Phase 6 paid test runs on 2026-10-11 ($0.004 + $0.0075).
- **`auto` never fails the publish on an OpenRouter outage:** errors from the model list, timeouts or odd responses are logged in the report's narrator log and the template is used; an explicit `--engine openrouter` still raises.

## 2026-10-12 (Follow-ups after F5)
- **Failure alerts:** `snapshot.yml` and `publish.yml` run `.github/scripts/failure-issue.sh` (permission `issues: write`): a failed run opens one issue per workflow (label `pipeline-failure`) or comments on the open one; the next good run closes it. It reads open issues from the REST list, because `gh issue list` lagged right after creation and produced duplicates in the self-test (issues #1-#5, all closed, are that test).
- **Default Next.js favicon removed** (it is the Next.js logo; the project has no logo).
- **npm audit:** production dependencies 0 vulnerabilities. Dev-only: `braces` 3.0.3 (high, ReDoS) via `eslint-config-next` → `@next/eslint-plugin-next` → `fast-glob`; no patched release exists and `npm audit fix --force` would downgrade the Next lint config. Accepted: it only parses our own source globs in lint. Revisit when Next updates the plugin.
- `.claude/` (local preview config) is git-ignored.

## 2026-10-12 (Frontend F5: Urdu)
- **Owner approved the Urdu translation 2026-10-12;** publish now builds `en,ur`.
- **Urdu built, not yet published:** `ur` pages are generated everywhere except the publish job, which sets `NEXT_PUBLIC_LOCALES=en` until the owner approves the translation (`docs/urdu-review.md`, regenerated by `npm run i18n:review`); approval = change that line to `en,ur`. Translations written by Claude: product names as commonly written in Pakistan (آئیسکو، کے الیکٹرک، آئی بی سی، فیڈر، گرڈ، سرکل), "scheduled" kept distinct from measured (شیڈول … اصل ناپی گئی بندشیں نہیں), no causal wording.
- **Digits stay Western** in Urdu (`numberingSystem: latn` pinned in number and date formatting): Pakistan's usual digital convention, matches the printed schedules, and keeps the equity number check valid (it now also runs on the Urdu page: 499/499 traced).
- **Bidi:** every value inserted into Urdu text is wrapped in FSI…PDI isolates (dates and times cannot reorder inside RTL sentences); Latin data names (feeders, IBCs, grids, circles, census areas, file names) are wrapped in `<bdi>`; time windows, the 24-hour bars and the IESCO level grid stay left-to-right (time axis).
- **Text from the export:** fixed English strings (label, disclaimer, scope note, attribution, effective-date notes) have Urdu in `src/i18n/export-text.ur.json`, keyed by the exact English. `npm run check:i18n` (CI and publish) fails if the label, disclaimer or scope note lacks a translation (so a changed export string cannot silently appear in English), and if dictionaries differ in keys or `{placeholders}` or contain leftover English words. The weekly narrative stays English, marked `lang="en" dir="ltr"` with a note that it is available in English only.
- **Font:** Noto Nastaliq Urdu via `next/font/google` (downloaded at build time and self-hosted; 276 KB in 3 subset files), `preload: false`, so English pages never fetch it; Urdu line height 2.1. The root page sends browsers whose languages include Urdu to `/ur/` when it exists, others (and no-JS) to `/en/`. A header link switches to the same page in the other language.
- **Gate evidence:** full build 3,460 pages (1,730 per locale); axe 0 violations on all Urdu pages and on English pages at 375 px; no horizontal scroll (one overflow found and fixed: the feeder details label column is now capped at half the width, because the longest Urdu label did not fit a phone); English-only publish-style build contains no `/ur/` and no language link.

## 2026-10-12 (Frontend F4: daily publish)
- **Hosting (owner): a separate public repo `azzammasood/roshni-site` serves the built site with GitHub Pages** (deploy from branch `main`, root); `roshni-pipeline` stays private and no paid plan is needed. The site is public by design either way (Pro would only hide the source). Site URL `https://azzammasood.github.io/roshni-site/`, so `NEXT_PUBLIC_BASE_PATH=/roshni-site` (CI too). Deploy auth: an SSH deploy key with write access on `roshni-site` only; its private half is the `SITE_DEPLOY_KEY` Actions secret here (owner added both; the local key files were deleted). The workflow pins GitHub's ed25519 host key.
- **Census in CI (owner chose option a):** `census/` holds the parsed census tables trimmed to used columns (gas dropped), 2.6 MB zstd Parquet + `manifest.json` (rows, columns, source SHA-256s); `roshni census-freeze` writes it, `roshni parse --census-from census` restores it (row counts checked against the manifest). Exempt from the 500 KB pre-commit limit by an explicit path rule. Refreeze only after a census-parser change.
- **Schedule files in CI come from the snapshot store:** `parse` previously read IESCO XLSX and K-Electric PDFs only from `data-sources/`. Now any missing one is staged from the newest snapshot of its item under its canonical name (`iesco-<circle>-sep26.xlsx`, `kelectric-*.pdf`), so `source_file` matches a local run; local files still win. All 8 snapshot files have the same SHA-256 as the hand-downloaded copies. When IESCO publishes a new month, the new SHA has no `source_documents` seed row and the build stops for review (by design); revisit the canonical names then.
- **Rehearsal (gate evidence):** with `data-sources/` hidden, `parse --snapshots <store> --census-from census` reproduced the normal parse: every table identical row for row (census on the kept columns), except `source_file` on the 89 windows of the 2 press releases that also exist as hand-downloaded copies (same SHA-256; not exported). GE 10/10 PASS, dbt PASS=129, and all six export documents have identical `data` (only `last_updated`, the build time, differs). 66 press releases now (1,879 windows).
- **`publish.yml`** runs after each successful `snapshot` run (and on manual dispatch): snapshot store + committed census → parse (`ROSHNI_PDFTEXT=docker` forces the project image; the job fails unless poppler is 25.03; PDF text cache restored by actions/cache) → validate → build → `report --engine template` (no LLM spend from the scheduled job) → export → `npm run build` with `/roshni-site` → `check:equity` → force-push a single fresh commit (site + `.nojekyll` + README) to `roshni-site`. Any failure stops the run; the site keeps its last good version. `roshni-site` must never be edited by hand.
- **First deploy 2026-10-12 (gate):** the first publish run failed at `parse` because the global `*.parquet` ignore rule had kept the census tables out of the commit (only `manifest.json` went in; the manifest test caught it in CI too); fixed with a `!census/pbs_*.parquet` exception. Second run green end to end: GE pass, dbt PASS=129, export valid, equity check 499/499, 8,675 files pushed; Pages build succeeded. Live checks: `/`, `/en/`, feeder, equity, shutdowns, about, data JSON and `_next/` assets all 200; JSON served gzipped (feeders 38 KB); scheduled-now renders in the browser with no console errors. `gh` (account verified as azzammasood) now dispatches and monitors runs.

## 2026-10-12 (Frontend F3: Karachi equity page)
- **Page content, all from `equity.json`** (plus the K-Electric schedule effective date from `meta.json`): scope note shown first; headline counts (sums of IBC rows: 623 listed, 617 scheduled, 492 at 12 h, 125 at 6 h, 30 IBCs; equal to the report's coverage facts); share at 12 h per IBC as bars with n, IBCs with fewer than 10 scheduled feeders tagged "small n" (same threshold as the weekly report); full IBC table; 13 sub-divisions with census indicators and the name-only crosswalk caveat; Spearman rho with n and a no-significance / no-causal note; the six rules with counts; the weekly summary with its engine note and the fact table (id, value, query).
- **Numbers are shown as exported** (up to 3 decimals, trailing zeros dropped, never re-rounded), so the page and the export can be compared by value.
- **Gate kept as a CI check:** `npm run check:equity` reads the built page's `<main>`, extracts every number and date, and fails unless each is a value in `equity.json` (or inside one of its strings), one of the listed row sums, or a named UI constant (6 and 12 hour bands, the n < 10 threshold, the rho range -1..1). Result: 499 numbers (164 distinct) and 4 dates, all traced; planting an absent number or date makes it fail. Limitation: the match is by value, not position; the page code maps fields directly.
- The exported report is the **2026-W41 template** narrative (the latest week has no LLM run; the Phase 6 LLM report was an earlier week), and the page says which engine wrote it.
- a11y: axe 0 violations on the page at 375 px in light and dark; bars stack under their label on narrow screens (bar width 219 px at 375 px; 616 px on desktop, all rows aligned).

## 2026-10-12 (Frontend F2: pages)
- **Pages built:** home "scheduled now" (client-side `darkNow` over the export: Karachi time picker, IESCO level picker defaulting to *not chosen*, search, groups for K-Electric daily / IESCO "if level N" / planned shutdowns, translated notes); feeder page (details, K-E 24-hour bars + exact windows, IESCO level × hour table, census localities with confidence, matched planned shutdowns); planned-shutdowns table (search, circle, match state, today-and-later, 50 per page; unmatched names as printed); about (method, levels, time, matching, sources with effective dates, attribution, disclaimer). Equity page stays a placeholder until F3.
- **No grand total on the home page:** an early draft summed K-Electric daily rows and IESCO "if level N" rows into one "N feeders scheduled dark"; that mixes the published schedule with a hypothetical, so each group shows only its own count.
- **Browser fetches the export JSON directly** (home: feeders + dark_profiles + planned_shutdowns = 83 KB gzipped; Pages serves gzip); no derived client index. The clock starts only in the browser, so static HTML never shows a build-time "now". The datetime input is read as Karachi wall time whatever the browser's zone is.
- **Link prefetch disabled** (`prefetch={false}`): Next 16.4's static export writes segment payloads as `__next.$d$lang/__PAGE__.txt` but the client prefetches `__next.$d$lang.__PAGE__.txt` (404 on a plain static host), and tables would prefetch hundreds of feeder pages. Navigation uses `index.txt` (200).
- **Build data memoised per worker** (module-level, not React `cache()`, which is per render): full static generation went from 23.8 min to about 36 s.
- **Gate evidence:** axe-core 4 (WCAG 2.0/2.1 A+AA + best practice) on home, a K-E feeder, an IESCO feeder, shutdowns, about and equity at 375 px: 0 violations in light and dark after wrapping wide tables in a focusable labelled region (`ScrollRegion`). No horizontal page scroll at 375 px. Sizes: home HTML 4 KB gz, JS 181 KB gz (9 chunks), CSS 3.5 KB gz; feeder pages 4.6-5.5 KB gz; `out/` 164 MB / 8,673 files (about 64 KB of static files per feeder page, within the 1 GB Pages limit).

## 2026-10-11 (Frontend F1: exact windows + dark-now port)
- **Export schema 1.1.0 (additive):** `DarkProfile.daily_windows` = exact K-Electric windows (`start_min`, `end_min`, [start, end) local minutes, end <= start wraps); 2,472 windows, at most 4 per feeder; `dark_profiles.json` 645 KB to 760 KB. A 1.0.0-shaped profile still validates (test). **IESCO gets no windows:** all 46,232 scenario slots are whole local hours, so the hourly vector is exact; the export fails if a slot is ever not hour-aligned, and fails if windows disagree with the hourly minutes.
- **Bug fixed: export timestamps depended on the machine's time zone.** DuckDB returns timestamptz in the session zone, so a local export on a UTC+5 machine wrote `start_utc`/`end_utc` as `+05:00` (same instant, not UTC as stored). The export session is now pinned to UTC (regression test). Earlier committed exports were produced in UTC containers and are unaffected.
- **dark-now ordering made total:** ties broke on DuckDB row order (two IESCO feeders named "I-10/1"; one feeder in two overlapping press releases). Sort key is now kind, source, area, name, feeder_id, window in both Python and TS. Content was unchanged.
- **TS port `web/src/lib/darkNow.ts`** mirrors `roshni.live.dark_now` (same kinds, window strings, ordering, effective-date rule, IESCO only with a chosen level, planned shutdowns by UTC bounds); notes are structured (`not_yet_effective`, `iesco_level_not_chosen`, `unmatched_shutdowns`) so the UI can translate them.
- **Gate passed:** `scripts/dark_now_oracle.py` writes `data/oracle/dark_now.json` from the Python function (the one behind `roshni dark-now --json`) for 66 instants (midnight-wrap and end-exclusive edges, the K-Electric effective date, every 6 days across the planned-shutdown period) × {no level, one level}; `darkNow.oracle.test.ts` matches all 144 cases and 54,910 rows exactly. The test skips without the oracle or the full export (CI).

## 2026-10-11 (Frontend F0 scaffold)
- **Plan in `docs/frontend-plan.md`** (phases F0-F5, page list, UI non-negotiables, owner decisions before deploy).
- **`web/` = Next.js 16.4 App Router, `output: "export"`, `trailingSlash`, basePath from `NEXT_PUBLIC_BASE_PATH`** (`/roshni-pipeline` on Pages, empty locally). Node 24, npm (lockfile committed). Tailwind 4 with logical utilities only; system fonts (no build-time font download).
- **i18n without a library:** Next's `[lang]` segment + JSON dictionaries (`web/src/i18n/`); `dir` from the locale; only `en` is generated until the Urdu pass. next-intl was dropped (not needed for a static export, one less dependency). `/` is a static `public/index.html` that refreshes to `en/` (static export has no redirects).
- **Types generated from `schemas/v1`** (`json-schema-to-typescript`, property titles stripped) into `web/src/types/v1/`; `npm run check:types` fails on drift, in CI.
- **Data:** `npm run sync-data` copies `data/export/v1` to `web/public/data/v1` (git-ignored) after checking each `schema_id`/major version; pages read it at build time. CI builds from `web/fixtures/v1` (6 feeders, 8 shutdowns, 12 areas, full equity/meta; public names and our own derived numbers only), made by `npm run make-fixtures`.
- **Feeder pages:** one static page per feeder at `/en/feeder/<slug>/`, slug = lowercased id with separators as `-` (unique on case-insensitive file systems; the build fails on a collision). Full build: 1,731 pages in about 2 min locally.
- **Found during planning:** (1) dark profiles are hourly minute counts, so a static site cannot tell whether 22:40 is dark when hour 22 has 25 scheduled minutes; F1 proposes an additive export v1.1.0 with exact local windows. (2) No workflow runs parse/build/export daily, and census inputs are hand-downloaded, so CI cannot rebuild `areas`/`equity`; deploy (F4) waits for an owner decision (options in the plan).

## 2026-10-11 (Frontend kickoff decisions)
- **Hosting: GitHub Pages** (superseded 2026-10-12: served from the public repo `roshni-site`), deployed by a GitHub Actions workflow after the daily snapshot/parse/build/export; the site reads `data/export/v1` JSON (static Next.js export, Next.js per the brief). **Caveat:** Pages on a private repo needs a paid GitHub plan; the repo is private, so the owner must make it public or upgrade before the first deploy (owner's decision; do not change visibility).
- **Languages: English first, Urdu-ready**: all UI strings in translation files, RTL-safe layout (logical CSS properties); Urdu text added in a later pass with owner review.
- **No map in v1** (docs/boundary-research.md): ranked lists and charts.
- Frontend work starts in a fresh session (owner's choice), from CLAUDE.md.

## 2026-10-11 (Phase 7)
- **Static export** `roshni export` → `data/export/v1/{meta,feeders,dark_profiles,planned_shutdowns,areas,equity}.json` (~2 MB uncompressed). Each file is an envelope: `schema_id` (roshni/<doc>/v1), `schema_version` (1.0.0), `generated_at`, `last_updated` (latest source fetch or warehouse build), the schedule-not-measurement `label`, `data`. Dark profiles are 24-hour minute vectors (K-Electric `daily`; IESCO `scenario_levels` per level), so a static site computes "dark now" client-side; planned shutdowns carry UTC bounds.
- **JSON Schemas** in `schemas/v1/` are generated from the pydantic export models (`--write-schemas`, LF); a test fails on drift; every export is validated with `jsonschema` before it counts. Breaking changes → `v2` folder; additive → minor version bump.
- **Areas exported:** IESCO and Karachi districts, Karachi sub-divisions/talukas, and the 149 matched localities (not the full 43k census rows).
- **Airflow showcase:** `airflow/` (Dockerfile + compose), Airflow 3.1 standalone; roshni installed in its own venv (`/opt/roshni-venv`) so dependencies never clash; DAG `roshni_pipeline` is unscheduled and runs only CLI commands (snapshot → parse → validate → build → report → export); a static test enforces CLI-only tasks. Local runs 2026-10-11: all 6 tasks succeeded both times. The first run's `parse` lacked `--snapshots` and parsed only the 2 hand-downloaded releases (89 windows), which the warehouse golden tests caught; the DAG now parses the snapshot store, and the second run gave snapshot `unchanged=8 known=65`, 1,853 press-release windows, dbt PASS=129, export valid. Airflow's SQLite state is inside the container, so after `down` the DAG starts paused again (unpause before triggering).
- The Airflow image's Debian poppler is 22.12, not the canonical 25.03; parsing stays canonical because PDF text is reused from the SHA-256 cache (`data/cache/pdftext`, mounted). A fresh cache inside Airflow would need poppler 25.x.
- **Reports are named per engine** (`equity-<week>-llm|template`); export prefers the LLM report of the latest week. (The first Airflow run overwrote the Phase 6 LLM report file; the gate result stays recorded above.)

## 2026-10-11 (Phase 6)
- **Equity marts (SQL, portable):** `mart_ke_ibc_equity` (per IBC: listed/scheduled feeders, 6 h/12 h counts, share at 12 h, mean hours, mean ATC loss with n, category counts, crosswalked sub-division), `mart_ke_subdivision_equity` (15 crosswalked IBCs → 13 sub-divisions with literacy, degree share, pacca share, household size), `rpt_ke_anomalies` (rules with counts), `rpt_spearman`.
- **Spearman in SQL:** average ranks for ties (`rank() + (ties - 1) / 2`), then `corr()` on ranks; n always reported; no p-values or significance claims (n = 13 at sub-division level). Sindh household size is published rounded to integers, so its rho is coarse.
- **Overlap-band rule counts scheduled feeders** (matches the audit's 112 Medium / 89 High); the 6 listed feeders without a schedule row are all Medium and in the band.
- **Narration:** facts = named SQL queries (`narrate/facts.py`), each number a fact with its query id; the writer (OpenRouter LLM or a deterministic template) may only use `{fact_id}` placeholders. Drafts with any digit outside a placeholder, unknown placeholders, or causal/accusatory wording are rejected; after rendering, every number must be a fact value. Report = Markdown + JSON with a fact table and the SQL of every query.
- **First real LLM run (claude-haiku-4.5, $0.004) was rejected on review:** every number traced to a query, but percentages were used as hours and counts, sample sizes were mislabelled and a heading was added. Fixes: every fact now carries a plain-English meaning and a unit kind (count, %, n, rho, date, text); the validator enforces units (`{pct}%`, `n = {n}`, rho/correlation before a rho, no count followed by % or hours) and rejects headings; the prompt states these rules. The bad draft is a regression test.
- **Second run passed (gate):** chain claude-haiku-4.5 (rejected: copied the literal `{fact_id}` example, prompt reworded since) → gpt-4.1-mini (rejected: sample sizes not written `n = …`) → **gemini-2.5-flash accepted**, $0.0075 total. Narrative reviewed by Claude against the facts: all numbers correct and correctly described.
- **OpenRouter:** key from `OPENROUTER_API_KEY`; model chain in `config/narrator.yml` validated against the live `/models` list; prices read live from `/models`; a call is skipped if its worst case exceeds the remaining per-run cap (default $0.05); responses cached by hash in `data/cache/narrate/`; tests use a mocked API (free models only in tests). No key → template narrative, so the report always generates.

## 2026-10-10 (Phase 5)
- **`roshni.live.dark_now`** answers "who is scheduled dark at time T" from the warehouse: K-Electric daily cycles, IESCO scenario slots **only when a level is passed** (`--level N`, the files never say which level is active), and planned shutdowns from press releases. Every row says it is schedule data, with source, effective_from and last_updated (source fetch time, else the warehouse build time from `mart_build_info`).
- **Window semantics:** [start, end) in local Asia/Karachi minutes; end ≤ start wraps midnight (22:35~02:05 is dark at 22:35 and 02:04, not 02:05); IESCO 23--24 ends at 1440. Naive input times are Asia/Karachi; planned shutdowns compare in UTC.
- **Schedules are not applied before their `effective_from`**; the output notes it.
- **`mart_feeder_dark_hours`**: dark minutes per feeder × local hour (wrapped windows split in two; portable `greatest/least` overlap, `hours_of_day` seed as numbers table). Basis for the static export (Phase 7): the site can compute "dark now" client-side from hourly profiles plus dated shutdowns.

## 2026-10-10 (Phase 4 review)
- **Owner delegated the match review to Claude** (no human review). Every decision in `dbt/seeds/review_*.csv` carries a note `claude-review 2026-10-10: <reason>`; the owner can overturn any row by editing `decision`.
- **Rules used:** accept spelling variants with the same consonant skeleton (vowels, H and doubled letters ignored); accept explicit typos/abbreviations (PSR = Peshawar, COL = "Karnel", roman numerals = digits, CLY = colony) and parentheticals that name the place ("F-10 (Kala Base)", "MAIN BAZAR (SOHAWA)" → SOHAWA MC); accept "<town> CITY n" → the town's urban body. Reject when a subject already has an exact match, when names differ in substance (MURREE BREWERY ≠ Murree town, JHANDALA ≠ JHANDA, MANGTAL-type cases), or when same-named candidates cannot be told apart. No geography from memory.
- The skeleton rule was audited row by row; 6 accepts were overturned (roman II collapsing to I: Scheme-II, Iqbal Road-II; extra syllable: JALALA/JALALIA, SOHAN/SOHANA, BANNI/BANN, BHANGALI/BHANGAL).
- **IBC crosswalk:** 15 IBCs accepted where the sub-division has the same name (extents not verified); 14 left unmapped (no same-named sub-division, e.g. Clifton, Defence, Gulshan, Johar, Malir, North Karachi); Uthal out of scope.

## 2026-10-10 (Phase 4)
- **Review loop in seeds:** `roshni resolve` (after `roshni build`) writes `dbt/seeds/review_{feeder_locality,press_feeder,ibc_subdivision}.csv`; the owner fills `decision` (accepted/rejected); reruns keep decisions (and owner-added rows); `roshni build` turns them into `feeder_locality_match`, `fct_planned_shutdown_feeder`, `ke_ibc_subdivision`. Seeds hold only public names, so they are committed.
- **Only `auto_exact` counts without review:** identical normalised name, the only exact candidate, and unique within its group (district or circle). The owner can still reject it.
- **Scorers:** feeder→locality uses `token_set_ratio` ≥ 85 with numbers and roman numerals dropped ("BHARAKHAU 1" → village BHARAKHAU); feeder→feeder (press releases) uses `ratio` ≥ 70 with numbers kept ("Club-1" ≠ "Club-2"). Top 3 candidates, scores stored as confidence (score/100).
- **Press-release circles:** Rawalpindi City and Rawalpindi Cantt both map to the Rawalpindi XLSX circle; GSO is out of scope (no XLSX feeder list). Transmission assets are excluded from matching.
- **IBC crosswalk is a draft by name only, never auto-accepted;** Uthal out of scope (Balochistan).
- **`dim_area`** = census areas + K-Electric IBCs + IESCO circles, `geometry_wkt` null. **No boundary source adopted** (docs/boundary-research.md): v1 has no map.
- **`rpt_match_rates`** reports matched / pending review / unmatched / out of scope per task and group.

## 2026-10-10 (Phase 3b)
- **Databricks smoke run passed** on a Databricks Free Edition workspace (serverless SQL warehouse, catalog `workspace`): `scripts/databricks_load.py` uploaded the 10 parsed tables to `workspace.roshni_raw` via a Unity Catalog volume (row counts identical to local), and `roshni build --target databricks` gave **PASS=78**, same as DuckDB. **No dialect fixes were needed.**
- An older Databricks workspace on the owner's account had exhausted its budget and lost serverless eligibility; a separate Free Edition workspace was used. Free Edition is non-commercial with no SLA: Databricks stays a portability check, not a dependency.
- `dbt-databricks` lives in the optional `databricks` dependency group; run with `uv run --group databricks ...`. Credentials only via `DATABRICKS_HOST`, `DATABRICKS_HTTP_PATH`, `DATABRICKS_TOKEN` env vars; nothing in the repo.

## 2026-10-09 (Phase 3)
- **dbt-duckdb 1.11 / dbt-core 1.12**, project in `dbt/`, profile in `dbt/profiles.yml` (paths from env, set by `roshni build`). Sources point at `data/parsed/*.parquet` via `external_location`, so model SQL never references files (portable to Databricks, where sources are uploaded tables).
- **Portable SQL only:** `||`, `like`, window functions, `cast(... as string|integer|double)`; no DuckDB-only functions in models.
- **Layers:** staging views → `int_ke_feeder_join` → tables `dim_feeder`, `fct_schedule_window`, `fct_planned_shutdown`, `dim_area_indicators`, `mart_ke_feeder_hours`, plus `quarantine_feeder`, `quarantine_schedule_window`, `quarantine_area`.
- **IESCO quarantine rules:** non-numeric code; a `(FESCO)` feeder that reuses an IESCO code; any other duplicate circle + code (both rows). Slots of a feeder-level whose count ≠ N are quarantined (Kohala L10).
- **K-Electric truncated-name rule:** a schedule name ≥ 20 chars that is a unique prefix of a unique unmatched listed name → `truncated_name`, confidence 0.95 (only the NAVY feeder). All other K-Electric joins are exact (1.0).
- **`effective_from` from seed `source_documents.csv` keyed by SHA-256.** A new file version has no seed row → `fct_schedule_window.effective_from` not_null test fails → owner reviews before it flows. IESCO: HTTP Last-Modified 2026-01-14 (file states no date); K-Electric schedule: 2026-08-05.
- **Recurring vs dated:** recurring schedules in `fct_schedule_window` (local minutes of day; K-E wraps flagged); dated press-release windows in `fct_planned_shutdown` (UTC + printed local time). Press-release feeder matching is Phase 4.
- **Census:** urban 33↔34 and rural 31↔32 joined on (province,) hierarchical key; housing joined only where the key is unique; shares computed only for positive denominators; gas excluded.
- **CI runs `dbt parse`** (no data there); `tests/test_warehouse.py` builds into a temp DuckDB locally.

## 2026-10-09 (Phase 2 review)
- **Rural localities: keep the 3 mauzas printed without a hadbast number** (2,581 localities in the five IESCO districts, 2,360 with ≥20 housing units; audit said 2,578 / 2,357). Owner approved.
- **Rural `-` cells stay 0** (census convention), not missing. Indicator minimums are therefore 0 and 27 localities fall under 70 % electricity (audit: 24 with `-` as missing). Owner approved.

## 2026-10-06 (Phase 2)
- **PDF text only from poppler.** Git for Windows ships xpdf `pdftotext` 4.00, whose layout differs; `parsers/pdftext.py` rejects non-poppler binaries and falls back to `docker run roshni:dev pdftotext`. Text is cached by SHA-256 in `data/cache/pdftext/`.
- **Outputs:** `data/parsed/<table>.parquet` + `data/parsed/quarantine/<table>.parquet` (source_file, source_sha256, location, raw, reason). Tables: iesco_feeder, iesco_schedule_slot, iesco_press_release_window, kelectric_feeder_list, kelectric_schedule, kelectric_schedule_cycle, pbs_urban_population, pbs_urban_housing, pbs_rural_population, pbs_rural_housing.
- **Known anomalies are flagged in a `flags` column, not quarantined** (quarantine = could not parse). Phase 3 decides which flags exclude rows from marts.
- **IESCO XLSX** stored long: one row per feeder, one row per feeder × level × one-hour slot.
- **Press releases:** a new date resets circle and time (no carry-over across days). Non-feeder phrases are quarantined; short `NNkV` asset names kept with `transmission_asset`. Times stored as local HH:MM and UTC.
- **K-Electric truncated NAVY name is not fixed in the parser**; the join fix belongs in entity resolution / dbt with a recorded rule.
- **PBS hierarchical keys** (`area_key`) built from document order; tables join on the key. `-` → 0; `#######` → null + `overflow_cells`.
- **Sindh urban PDFs: never guess wrapped rows**; reliable at district and sub-division level only.
- **`fetched_at` is null for hand-downloaded files** unless the same SHA-256 exists in the snapshot log.
- **Great Expectations 1.x chosen over Soda** (installs cleanly on 3.12, maintained, pandas validation of Parquet). Suites are code (`quality/suites.py`), ephemeral context, single-table checks only; golden counts live in pytest, cross-table rules in dbt.
- **Unit tests use synthetic layout text** (monkeypatched `pdf_text`) and generated XLSX; no third-party documents are committed.

## 2026-10-06 (Phase 1)
- **Snapshot store = orphan branch `data-snapshots`**: `raw_snapshots.csv` (one row per check: source, item_key, label, url, fetched_at, http_status, etag, last_modified, sha256, bytes, path, changed, note) plus `files/<source>/<item_key>/<UTC stamp>_<sha12><ext>`. CSV, so DuckDB reads it directly in Phase 3. Locally the default store is `data/snapshots/`.
- **Change detection:** conditional GET (`If-None-Match` / `If-Modified-Since` from the last good record) → 304 = unchanged; on 200 the SHA-256 decides. A new URL for the same item (e.g. a K-Electric republish) is noted in `note`.
- **Press releases fetched once per URL** (immutable notices; the listing has ~65 and grows daily). XLSX files and K-Electric PDFs are re-checked daily because they can be overwritten in place.
- **K-Electric schedule discovered by file name** (all links read "Download"); exactly one match required, otherwise the run fails loudly. `Non-Payers-List.pdf` on the same page is **excluded** (not a confirmed source).
- **Fetcher policy in code:** hard denylist (`lesco.gov.pk`, `pitc.com.pk` incl. CCMS), robots.txt checked per host, ≤1 request/s globally, 5xx retried twice with backoff.
- **Every run commits the log** (unchanged checks included) so the branch records each daily check; files are only added when content changes.
- **HTML parsing with BeautifulSoup**; tests use small synthetic pages, not copies of third-party pages.

## 2026-10-06 (Phase 0)
- **Remote over SSH alias `github-azzammasood`** (`git@github-azzammasood:azzammasood/roshni-pipeline.git`, key `id_ed25519`). The gh CLI was then logged into a different account and was not used against this repo. The remote existed and was empty, so the first push was a plain push with no force.
- **Repo identity per repo only:** `user.name azzammasood`, `user.email ahmaduzzammasood@gmail.com`. The global config is untouched.
- **Repo visibility: private.** If it ever goes public, add a scheduled-workflow keepalive (GitHub disables crons after about 60 days of inactivity).
- **Owner shell: PowerShell.** All scripts stay cross-platform (Python + pathlib). `.gitattributes` forces LF.
- **Python 3.12** via uv-managed interpreter (`.python-version`); `requires-python >=3.12,<3.13`.
- **Tests live next to code** (`src/roshni/**/test_*.py`); cross-cutting tests and fixtures in `tests/`. Marker `needs_data_sources` is auto-skipped by the root `conftest.py` when `data-sources/` is absent (CI).
- **Pre-commit** runs ruff via `uv run` (one ruff version, pinned by `uv.lock`) and includes a hook that fails if anything under `data-sources/` is staged.
- **Canonical PDF text = poppler `pdftotext -layout` inside the Docker image** (python:3.12-slim + poppler-utils; poppler **25.03.0** at first build). If a Debian base update changes the poppler version and golden counts drift, pin the base image digest. The local Git-for-Windows `pdftotext` is for convenience only.
- **The brief `roshni-claude-code-prompt.md` is git-ignored** (it names personal accounts); its durable content lives in `CLAUDE.md`, this file and `docs/data-audit.md`.
- **License: MIT** (brief default).
- **Data quality split:** Great Expectations on the parsed Parquet layer; dbt tests on models; no duplicated checks. Soda Core is the fallback (decide in Phase 2).
- **Deps added per phase**, not up front: Phase 0 only has typer and pydantic.
