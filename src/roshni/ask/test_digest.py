from datetime import date

import duckdb
import pytest

from roshni.ask import digest

TODAY = date(2026, 12, 25)  # a Friday


def _warehouse(per_day: dict[str, int]):
    con = duckdb.connect()
    con.execute(
        "create table fct_maintenance_window (feeder_code varchar, outage_date date, "
        "repeats_circle_window boolean)"
    )
    for day, n in per_day.items():
        for i in range(n):
            con.execute("insert into fct_maintenance_window values (?, ?, false)", [str(i), day])
    return con


def test_counts_distinct_feeders_and_stops_at_the_last_published_day():
    con = _warehouse({"2026-12-24": 9, "2026-12-25": 2, "2026-12-27": 1})
    con.execute("insert into fct_maintenance_window values ('0','2026-12-25',false)")
    con.execute("insert into fct_maintenance_window values ('7','2026-12-25',true)")
    assert digest.counts(con, TODAY) == {
        date(2026, 12, 25): 2,
        date(2026, 12, 26): 0,
        date(2026, 12, 27): 1,
    }


@pytest.mark.parametrize(
    "per_day, angle, facts",
    [
        (
            {"2026-12-25": 6, "2026-12-26": 40},
            "tomorrow_jump",
            {"today_feeders": "6", "tomorrow_feeders": "40"},
        ),
        (
            {"2026-12-25": 40, "2026-12-26": 6, "2026-12-31": 1},
            "busiest_today",
            {"today_feeders": "40"},
        ),
        (
            {"2026-12-25": 30, "2026-12-26": 6, "2026-12-29": 41, "2026-12-31": 1},
            "busiest_ahead",
            {"today_feeders": "30", "busiest_feeders": "41", "busiest_day": "Tuesday"},
        ),
        # The schedule ends tomorrow: no claim about the week.
        ({"2026-12-25": 40, "2026-12-26": 6}, "today", {"today_feeders": "40"}),
        ({"2026-12-20": 5}, "", {}),
    ],
)
def test_code_picks_the_angle(per_day, angle, facts):
    assert digest.pick(_warehouse(per_day), TODAY) == (angle, facts)


@pytest.mark.parametrize("angle", digest.ANGLES)
def test_every_template_passes_its_own_checks(angle):
    keys, _, template = digest.ANGLES[angle]
    assert digest.check_digest(template, dict.fromkeys(keys, "5")) == []


def test_template_without_a_model():
    con = _warehouse({"2026-12-25": 6, "2026-12-26": 40})
    d = digest.build(con, None, TODAY, log=lambda *_: None)
    assert d["narrated_by"] == "" and d["date"] == "2026-12-25"
    assert d["text"] == (
        "In Islamabad and Rawalpindi, 6 feeders have scheduled maintenance today, and 40 tomorrow."
    )


def test_no_sentence_when_nothing_is_published():
    d = digest.build(_warehouse({}), None, TODAY, log=lambda *_: None)
    assert d["text"] == "" and d["angle"] == ""


F = {"today_feeders": "6", "tomorrow_feeders": "40"}
GOOD = (
    "Scheduled maintenance in Islamabad and Rawalpindi jumps from {today_feeders} feeders today "
    "to {tomorrow_feeders} tomorrow."
)


def test_a_lively_sentence_passes():
    assert digest.check_digest(GOOD, F) == []


@pytest.mark.parametrize(
    "text, problem",
    [
        ("In Islamabad and Rawalpindi {tomorrow_feeders} feeders have scheduled maintenance today "
         "and {today_feeders} tomorrow.", "next to"),
        (GOOD.replace("Scheduled m", "M"), "scheduled"),
        (GOOD.replace("jumps", "is reported to jump"), "describes an event"),
        (GOOD.replace("{today_feeders}", "no"), "zero"),
        (GOOD.replace("Islamabad and Rawalpindi", "Karachi"), "IESCO only"),
        (GOOD.replace("tomorrow.", "tomorrow, a Saturday."), "not from the facts"),
        (GOOD + " Pin your feeder now.", "one sentence"),
        (GOOD.replace("{today_feeders}", "a few"), "use each"),
    ],
)  # fmt: skip
def test_rejected_sentences(text, problem):
    assert any(problem in p for p in digest.check_digest(text, F))


def test_busiest_day_and_today_cannot_be_swapped():
    keys, _, template = digest.ANGLES["busiest_ahead"]
    swapped = (
        template.replace("{today_feeders}", "{X}")
        .replace("{busiest_feeders}", "{today_feeders}")
        .replace("{X}", "{busiest_feeders}")
    )
    problems = digest.check_digest(swapped, dict.fromkeys(keys, "5"))
    assert any("next to" in p for p in problems)


def test_template_fallback_logs_why(monkeypatch):
    from roshni.llm.chain import Attempt, Completion

    monkeypatch.setattr(
        digest,
        "complete",
        lambda *a, **k: Completion(None, [Attempt("groq", "qwen", "HTTP 429 (rate limited)")]),
    )
    lines = []
    con = _warehouse({"2026-12-25": 6, "2026-12-26": 40})
    d = digest.build(con, object(), TODAY, log=lines.append)
    assert d["narrated_by"] == ""
    assert "  digest model not used: groq/qwen: HTTP 429 (rate limited)" in lines
