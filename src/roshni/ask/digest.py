"""Today's digest ("What changed today", written with the prepared answers in publish): a few
counts for today, computed by SQL on the warehouse, and one or two sentences about them written
by the main model with placeholders only, checked by the same `check_prose` as Ask Roshni (no
numbers of its own, no causes, schedules never called outages). A template is used when no
model passes. One model call a day (~1.5K tokens).
"""

import re
from datetime import date, datetime, timedelta
from decimal import Decimal

import duckdb

from roshni.ask import engine
from roshni.llm.chain import ChainConfig, complete

QUESTION = "What does Roshni's published data say for today?"

# Owner, 2026-11-27: the digest says "scheduled". Every count is a scheduled or announced
# window, so wording that sounds like an event that happened or was measured is rejected.
# Owner, 2026-12-03: written for anyone, not only analysts: which company and city, how many
# feeders, how long, and what to do next (pin a feeder); no bare dates without meaning.
DIGEST_RULES = """
Digest rules, also mandatory:
6. Call every window and shutdown "scheduled" (for example "scheduled maintenance windows",
   "scheduled shutdowns"); the word "scheduled" must appear.
7. Never say reported, recorded, occurred, happened, took place, affected or affecting: these are
   plans published in advance, not events.
8. Write for a household reader. Name the company and its city: IESCO for Islamabad and
   Rawalpindi, K-Electric for Karachi. Use every one of these ids: {maint_feeders},
   {maint_hours}, {shutdowns_today}, {ke_feeders}, {ke_hours_min}, {ke_hours_max},
   {ke_effective}. Say K-Electric's schedule is "in effect since {ke_effective}".
   {maint_hours} is the total across all feeders: write it as "{maint_hours} feeder-hours",
   never plain "hours". K-Electric's {ke_hours_min} to {ke_hours_max} are hours of load
   shedding a day on its schedule: write "hours of load shedding a day"; K-Electric has no
   maintenance in these facts.
9. End with: "Pin your feeder to see its own hours." """
REQUIRED = ("maint_feeders", "maint_hours", "shutdowns_today", "ke_feeders", "ke_hours_min",
            "ke_hours_max", "ke_effective")  # fmt: skip
NOT_SCHEDULED = re.compile(
    r"\b(report(ed|s)?|record(ed|s)?|occur(red|s)?|happen(ed|s)?|took place|affect(ed|s|ing)?)\b",
    re.I,
)


ZERO_WORDS = re.compile(r"\b(no|none|nil|zero|nothing)\b", re.I)
FEEDER_HOURS = re.compile(r"\{maint_hours\}\s+feeder[- ]hours\b", re.I)
KE_HOURS = re.compile(r"\{ke_hours_max\}\s+hours\s+of\s+load[- ]shedding\s+(a|per)\s+day\b", re.I)
KE_SENTENCE = re.compile(r"K-Electric[^.]*", re.I)


def check_digest(text: str, facts: dict[str, str]) -> list[str]:
    problems = engine.check_prose(text, facts, QUESTION)
    # "no shutdowns" is a number: allowed only when some count really is zero, and then the
    # sentence must still carry each count as a placeholder.
    if ZERO_WORDS.search(text) and not any(v == "0" for v in facts.values()):
        problems.append('"no"/"none" stands for zero, and no count is zero')
    missing = [k for k, v in facts.items() if v == "0" and "{" + k + "}" not in text]
    if ZERO_WORDS.search(text) and missing:
        problems.append(f"write zero counts as placeholders, not words: {missing}")
    if not re.search(r"\bscheduled\b", text, re.I):
        problems.append('say "scheduled"')
    if m := NOT_SCHEDULED.search(text):
        problems.append(f'"{m.group(0)}" describes an event; these are scheduled windows')
    if absent := [k for k in REQUIRED if k in facts and "{" + k + "}" not in text]:
        problems.append(f"leaves out {absent}")
    # Owner, 2026-12-03: the summed window length is feeder-hours, not hours of the day.
    if "{maint_hours}" in text and not FEEDER_HOURS.search(text):
        problems.append('write "{maint_hours} feeder-hours"')
    # Owner, 2026-12-05: a model called K-Electric's schedule "maintenance windows".
    if "{ke_hours_max}" in text and not KE_HOURS.search(text):
        problems.append('write "{ke_hours_max} hours of load shedding a day"')
    if any("maintenance" in m.group(0).lower() for m in KE_SENTENCE.finditer(text)):
        problems.append("K-Electric's schedule is load shedding, not maintenance")
    return problems


TEMPLATE = (
    "In Islamabad and Rawalpindi, IESCO has scheduled maintenance on {maint_feeders} feeders "
    "today ({maint_today} windows, {maint_hours} feeder-hours in all; {maint_week} windows in the "
    "week ahead), and its press releases list {shutdowns_today} scheduled shutdowns. "
    "In Karachi, K-Electric's {ke_feeders} listed feeders are scheduled for {ke_hours_min} to "
    "{ke_hours_max} hours of load shedding a day, under the schedule in effect since "
    "{ke_effective}. Pin your feeder to see its own hours."
)


def facts(con: duckdb.DuckDBPyConnection, today: date, now: datetime) -> dict[str, str]:
    """Counts for `today` (Pakistan date); `now` is UTC (kept for callers; no clock facts)."""
    week_end = today + timedelta(days=6)
    q = lambda sql, *p: con.execute(sql, list(p)).fetchone()  # noqa: E731
    mt, mf, mm = q(
        "select count(*), count(distinct feeder_code), coalesce(sum(window_minutes), 0) "
        "from fct_maintenance_window "
        "where outage_date = ? and not coalesce(repeats_circle_window, false)",
        today,
    )
    (mw,) = q(
        "select count(*) from fct_maintenance_window where outage_date between ? and ? "
        "and not coalesce(repeats_circle_window, false)",
        today,
        week_end,
    )
    (st,) = q("select count(*) from fct_planned_shutdown where outage_date = ?", today)
    (ke,) = q("select max(effective_from) from mart_ke_schedule_history")
    kf, kmin, kmax = q(
        "select count(*), min(scheduled_hours_per_day), max(scheduled_hours_per_day) "
        "from mart_ke_feeder_hours"
    )
    raw = {
        "maint_today": mt,
        "maint_feeders": mf,
        "maint_hours": mm / 60,
        "maint_week": mw,
        "shutdowns_today": st,
        "ke_feeders": kf,
        "ke_hours_min": kmin,
        "ke_hours_max": kmax,
        "ke_effective": ke,
    }
    # Whole hours read as "6", not "6.0".
    whole = lambda v: int(v) if isinstance(v, float | Decimal) and v == int(v) else v  # noqa: E731
    return {k: ("none" if v is None else engine.fmt(whole(v))) for k, v in raw.items()}


def build(con, cfg: ChainConfig | None, today: date, now: datetime, log=print) -> dict:
    f = facts(con, today, now)
    text, model, tokens, why = None, "", 0, "no model configured"
    if cfg is not None:
        listing = "\n".join(f"{k} = {v}" for k, v in f.items())
        comp = complete(
            [
                {"role": "system", "content": engine.NARRATOR + DIGEST_RULES},
                {
                    "role": "user",
                    "content": f"Question: {QUESTION}\nColumns: {list(f)}\n"
                    f"Facts (id = value; write the id, never the value):\n{listing}",
                },
            ],
            cfg,
            lambda t: check_digest(t, f),
        )
        tokens = sum(a.tokens_in + a.tokens_out for a in comp.attempts)
        if comp.text is not None:
            text, model = " ".join(engine.render(comp.text, f).split()), comp.accepted.label
        # Owner, 2026-12-05: say why the template was used (HTTP 429, a rejected check, a
        # missing key), one entry per model tried.
        why = "; ".join(f"{a.label}: {a.outcome}" for a in comp.attempts) or "no attempt made"
    log(f"  digest: {'narrated by ' + model if text else 'template'} ({tokens} tokens)")
    if not text:
        log(f"  digest model not used: {why}")
    return {
        "date": str(today),
        "facts": f,
        "text": text or engine.render(TEMPLATE, f),
        "narrated_by": model,
        "tokens": tokens,
    }
