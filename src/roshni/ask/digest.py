"""Today's line on the home page (written with the prepared answers in publish): the feeders with
scheduled IESCO maintenance today and in the days ahead, counted by SQL, and one sentence about
them by the main model with placeholders only. Code picks the angle (what stands out today), so
the model never decides what matters; the sentence is checked by the same `check_prose` as Ask
Roshni plus the rules below. A template is used when no model passes. One model call a day.
The rest of the lead (Karachi's live count, the charts) is worked out by the site from the export.
"""

import re
from datetime import date, timedelta

import duckdb

from roshni.ask import engine
from roshni.llm.chain import ChainConfig, complete

QUESTION = "What stands out in IESCO's maintenance schedule today?"

# Owner, 2026-11-27: every count is a scheduled window, so wording that sounds like an event that
# happened or was measured is rejected. Owner, 2026-12-25: one engaging sentence with one point,
# not a paragraph listing every count.
DIGEST_RULES = """
Digest rules, also mandatory:
7. Write exactly one sentence of at most 24 words, lively and plain, for a household reader. Lead
   with what stands out: {hint}
8. Name Islamabad and Rawalpindi. Use every id in the list once, each followed or preceded by the
   word it counts for: say "today", "tomorrow" or {{busiest_day}} right next to its own number.
9. The counts are feeders with "scheduled maintenance"; the word "scheduled" must appear. Never
   say reported, recorded, occurred, happened, took place, affected, outage or dark: these are
   plans published in advance, not events. Do not mention Karachi or K-Electric. Do not name a
   weekday yourself; use {{busiest_day}} when it is in the list."""
NOT_SCHEDULED = re.compile(
    r"\b(report(ed|s)?|record(ed|s)?|occur(red|s)?|happen(ed|s)?|took place|affect(ed|s|ing)?"
    r"|outages?|dark)\b",
    re.I,
)
ZERO_WORDS = re.compile(r"\b(no|none|nil|zero|nothing)\b", re.I)
WEEKDAY = re.compile(r"\b(mon|tues|wednes|thurs|fri|satur|sun)day\b", re.I)
DAY_WORDS = re.compile(r"\btoday\b|\btomorrow\b|\{busiest_day\}", re.I)
OWN_WORD = {
    "today_feeders": "today",
    "tomorrow_feeders": "tomorrow",
    "busiest_feeders": "{busiest_day}",
}
MAX_WORDS = 24
JUMP = 20  # feeders: a smaller change from today to tomorrow is not news

# angle -> (facts it uses, what stands out, template)
ANGLES = {
    "tomorrow_jump": (
        ("today_feeders", "tomorrow_feeders"),
        "tomorrow has far more feeders with scheduled maintenance than today.",
        "In Islamabad and Rawalpindi, {today_feeders} feeders have scheduled maintenance today, "
        "and {tomorrow_feeders} tomorrow.",
    ),
    "busiest_today": (
        ("today_feeders",),
        "today is the busiest day of the week ahead.",
        "Today is the busiest day of the week ahead in Islamabad and Rawalpindi: "
        "{today_feeders} feeders have scheduled maintenance.",
    ),
    "busiest_ahead": (
        ("today_feeders", "busiest_feeders", "busiest_day"),
        "the busiest day of the week ahead is still to come.",
        "In Islamabad and Rawalpindi, {today_feeders} feeders have scheduled maintenance today; "
        "the busiest day ahead is {busiest_day}, with {busiest_feeders}.",
    ),
    "today": (
        ("today_feeders",),
        "how many feeders have scheduled maintenance today.",
        "In Islamabad and Rawalpindi, {today_feeders} feeders have scheduled maintenance today.",
    ),
}


def check_digest(text: str, facts: dict[str, str]) -> list[str]:
    problems = engine.check_prose(text, facts, QUESTION)
    # "no feeders" is a number: write the zero as its placeholder.
    if ZERO_WORDS.search(text):
        problems.append("write zero counts as placeholders, not words")
    if not re.search(r"\bscheduled\b", text, re.I):
        problems.append('say "scheduled"')
    if not re.search(r"\bmaintenance\b", text, re.I):
        problems.append('say "maintenance"')
    if m := NOT_SCHEDULED.search(text):
        problems.append(f'"{m.group(0)}" describes an event; this is scheduled maintenance')
    if wrong := [k for k in facts if text.count("{" + k + "}") != 1]:
        problems.append(f"use each of these once: {wrong}")
    if not (re.search("Islamabad", text) and re.search("Rawalpindi", text)):
        problems.append("name Islamabad and Rawalpindi")
    if re.search(r"Karachi|K-Electric", text, re.I):
        problems.append("this line is about IESCO only")
    if m := WEEKDAY.search(text):
        problems.append(f'"{m.group(0)}" is not from the facts')
    if len(text.split()) > MAX_WORDS or re.search(r"[.!?]\s+\S", text.strip()):
        problems.append(f"one sentence of at most {MAX_WORDS} words")
    # Each count sits next to its own day word, so today's and tomorrow's cannot be swapped.
    words = [(m.start(), m.end(), m.group(0).lower()) for m in DAY_WORDS.finditer(text)]
    for k, own in OWN_WORD.items():
        at = text.find("{" + k + "}")
        if k not in facts or at < 0:
            continue
        end = at + len(k) + 2
        near = min(words, key=lambda w: max(at - w[1], w[0] - end), default=None)
        if near is None or near[2] != own:
            problems.append(f'put "{own}" next to {{{k}}}')
    return problems


def counts(con: duckdb.DuckDBPyConnection, today: date) -> dict[date, int]:
    """Feeders with scheduled maintenance per day, today and the six days after. Days past the last
    one IESCO's workbooks cover are left out: not published yet is not zero."""
    where = "from fct_maintenance_window where not coalesce(repeats_circle_window, false)"
    (last,) = con.execute(f"select max(outage_date) {where}").fetchone()
    by_day = dict(
        con.execute(
            f"select outage_date, count(distinct feeder_code) {where} "
            "and outage_date between ? and ? group by outage_date",
            [today, today + timedelta(days=6)],
        ).fetchall()
    )
    days = [today + timedelta(days=i) for i in range(7)]
    return {d: by_day.get(d, 0) for d in days if last is not None and d <= last}


def pick(con: duckdb.DuckDBPyConnection, today: date) -> tuple[str, dict[str, str]]:
    """The angle for today and its facts; ("", {}) when there is nothing to say."""
    n = counts(con, today)
    if not n or not any(n.values()):
        return "", {}
    tomorrow = n.get(today + timedelta(days=1))
    busiest = max(n, key=lambda d: (n[d], -d.toordinal()))
    if tomorrow is not None and tomorrow >= 2 * n[today] and tomorrow - n[today] >= JUMP:
        angle = "tomorrow_jump"
    elif len(n) < 7:  # the schedule stops before the week does: no "busiest day" claim
        angle = "today"
    elif busiest == today:
        angle = "busiest_today"
    else:
        angle = "busiest_ahead"
    raw = {
        "today_feeders": engine.fmt(n[today]),
        "tomorrow_feeders": engine.fmt(tomorrow),
        "busiest_feeders": engine.fmt(n[busiest]),
        "busiest_day": "tomorrow"
        if busiest == today + timedelta(days=1)
        else busiest.strftime("%A"),
    }
    return angle, {k: raw[k] for k in ANGLES[angle][0]}


def build(con, cfg: ChainConfig | None, today: date, log=print) -> dict:
    angle, f = pick(con, today)
    out = {"date": str(today), "angle": angle, "facts": f, "text": "", "narrated_by": "",
           "tokens": 0}  # fmt: skip
    if not angle:
        log("  digest: no scheduled maintenance published for the week; no sentence")
        return out
    _, hint, template = ANGLES[angle]
    text, model, why = None, "", "no model configured"
    if cfg is not None:
        listing = "\n".join(f"{k} = {v}" for k, v in f.items())
        comp = complete(
            [
                {"role": "system", "content": engine.NARRATOR + DIGEST_RULES.format(hint=hint)},
                {
                    "role": "user",
                    "content": f"Question: {QUESTION}\nColumns: {list(f)}\n"
                    f"Facts (id = value; write the id, never the value):\n{listing}",
                },
            ],
            cfg,
            lambda t: check_digest(t, f),
        )
        out["tokens"] = sum(a.tokens_in + a.tokens_out for a in comp.attempts)
        if comp.text is not None:
            text, model = " ".join(engine.render(comp.text, f).split()), comp.accepted.label
        # Owner, 2026-12-05: say why the template was used (HTTP 429, a rejected check, a
        # missing key), one entry per model tried.
        why = "; ".join(f"{a.label}: {a.outcome}" for a in comp.attempts) or "no attempt made"
    source = "narrated by " + model if text else "template"
    log(f"  digest ({angle}): {source} ({out['tokens']} tokens)")
    if not text:
        log(f"  digest model not used: {why}")
    return out | {"text": text or engine.render(template, f), "narrated_by": model}
