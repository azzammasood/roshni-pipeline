# Crowd outage reports

Owner approval 2026-12-21 (DECISIONS, data-audit.md §13). People say on a feeder page whether their
power is off, back, or weak. Roshni counts what they said. **A report is not a measurement and not
a confirmation**; the site never says an outage happened, or why.

## Pieces

| Piece | Where | What it does |
|---|---|---|
| Rules | `config/crowd.yml` (copy in `worker/src/crowd.json`, test keeps them equal) | Threshold, windows, caps, big-outage rule, news words, retention |
| Store and checks | `worker/src/reports.ts`, `reportsApi.ts`, `ReportsDO` in `index.ts` | Turnstile, feeder on the site, 1 per person per feeder per 15 min, 120/min site cap; refusals counted by reason |
| Buttons | `web/src/components/ReportPanel.tsx` (feeder page, My feeder) | Power off, Power back, Low or unstable voltage; live counts; "unscheduled outage reported" |
| Schedule check | `web/src/lib/crowd.ts` `scheduledDark` | Does any published plan show the feeder dark now? |
| Large outages | `findEvents` in `reports.ts`; `/reports/` (`CrowdEvents.tsx`) | Flag, cities, news signal, timeline by area and minute |
| Warehouse | `roshni crowd-pull` → `crowd_report_*` Parquet → `stg_crowd_report_*`, `mart_crowd_report_daily` → export `crowd.json` | Daily counts, refusals |
| Health | `/health/` (`CrowdHealth.tsx`, Worker `GET /v1/reports/stats`) | Counts per day, refusals by reason |

## Worker API

```
POST /v1/report          {feeder, kind: off|back|low, turnstile}   -> live counts for that feeder
GET  /v1/reports/live?feeder=<id>                                  -> last 30 min: off, back, low
GET  /v1/reports/events                                            -> flagged events, last 7 days
GET  /v1/reports/daily                                             -> daily counts per feeder (publish)
GET  /v1/reports/stats                                             -> daily totals, refusals (/health/)
```

Same origin rule as Ask Roshni (only the site's origin). The feeder list comes from the site's
`data/v1/crowd.json`, headlines from `news.json` (`DATA_URL` in `wrangler.toml`), cached per isolate.

## Privacy

Stored: feeder id, kind, UTC minute (8 days); daily counts per feeder and kind, refusals per
reason (400 days). The per-person limit keeps `hash(visitor, feeder)` for 15 minutes, where visitor
is the daily salted HMAC of the IP that Ask Roshni already uses for caps. No IP, identity, token,
text or location is stored.

## Rules (starting values, `config/crowd.yml`)

- **Unscheduled outage reported:** at least `unscheduled_threshold` (3) Power off reports in
  `unscheduled_window_min` (30) minutes, while no plan shows the feeder dark. Plans: K-Electric's
  daily windows; every IESCO load-shedding level (IESCO never says which is in force, so a feeder
  dark under any level that hour is "scheduled"); planned shutdowns; announced maintenance. The
  text counts reports, not people: "N Power off reports in 30 minutes".
- **Possible large-scale outage:** within 10 minutes, at least 10 feeders report Power off in at
  least 2 cities with at least 3 feeders each. City: IESCO circle, or Karachi. Area: IESCO grid or
  K-Electric IBC. A gap over 20 minutes starts a new event. The timeline runs to 3 hours after the
  last Power off.
- **News signal:** headlines with blackout, breakdown, grid failure, power failure, power outage,
  tripping, tripped (or Urdu بریک ڈاؤن, بلیک آؤٹ), 6 h before to 24 h after the first report.
  Shown next to the event; it never changes the flag.

To change a value, edit `config/crowd.yml` and `worker/src/crowd.json` together; the Worker
redeploys on merge and the export carries the new values the next publish.
