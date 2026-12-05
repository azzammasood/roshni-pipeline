from datetime import UTC, date, datetime

import duckdb

from roshni.ask import digest


def _warehouse():
    con = duckdb.connect()
    con.execute(
        "create table fct_maintenance_window (feeder_code varchar, outage_date date, "
        "repeats_circle_window boolean, window_minutes integer)"
    )
    con.execute(
        "insert into fct_maintenance_window values ('1','2026-11-27',false,120),"
        "('2','2026-11-27',false,90),('2','2026-11-27',true,90),('3','2026-11-30',false,60),"
        "('4','2026-12-10',false,60)"
    )
    con.execute("create table fct_planned_shutdown (outage_date date)")
    con.execute("insert into fct_planned_shutdown values ('2026-11-27'),('2026-11-28')")
    con.execute("create table mart_ke_schedule_history (effective_from date)")
    con.execute("insert into mart_ke_schedule_history values ('2026-09-01'),('2026-11-01')")
    con.execute("create table mart_ke_feeder_hours (scheduled_hours_per_day double)")
    con.execute("insert into mart_ke_feeder_hours values (6.0),(12.0),(7.5)")
    return con


def test_facts_count_today_and_the_week():
    f = digest.facts(_warehouse(), date(2026, 11, 27), datetime(2026, 11, 27, 6, tzinfo=UTC))
    assert f == {
        "maint_today": "2",
        "maint_feeders": "2",
        "maint_hours": "3.5",
        "maint_week": "3",
        "shutdowns_today": "1",
        "ke_feeders": "3",
        "ke_hours_min": "6",
        "ke_hours_max": "12",
        "ke_effective": "2026-11-01",
    }


def test_template_without_a_model():
    d = digest.build(
        _warehouse(),
        None,
        date(2026, 11, 27),
        datetime(2026, 11, 27, 6, tzinfo=UTC),
        log=lambda *_: None,
    )
    assert d["narrated_by"] == ""
    assert "scheduled maintenance on 2 feeders today (2 windows, 3.5 feeder-hours" in d["text"]
    assert "K-Electric's 3 listed feeders are scheduled for 6 to 12 hours" in d["text"]
    assert "{" not in d["text"]
    # The fallback itself passes the digest checks.
    assert digest.check_digest(digest.TEMPLATE, d["facts"]) == []


def test_digest_must_carry_the_reader_facts():
    f = {"maint_feeders": "2", "ke_feeders": "3", "ke_effective": "2026-11-01"}
    thin = "Today has {maint_feeders} feeders with scheduled maintenance."
    assert any("leaves out" in p for p in digest.check_digest(thin, f))


def test_digest_wording_must_say_scheduled():
    f = {"maint_today": "20", "shutdowns_today": "0"}
    bad = "Today there are {maint_today} maintenance activities, with {shutdowns_today} shutdowns reported."
    good = "Today has {maint_today} scheduled maintenance windows and {shutdowns_today} scheduled shutdowns."
    problems = digest.check_digest(bad, f)
    assert any("scheduled" in p for p in problems) and any("reported" in p for p in problems)
    assert digest.check_digest(good, f) == []


def test_zero_words_need_a_zero_placeholder():
    f = {"maint_today": "20", "shutdowns_today": "3"}
    assert digest.check_digest("{maint_today} scheduled windows and no scheduled shutdowns.", f)
    f0 = {"maint_today": "20", "shutdowns_today": "0"}
    assert digest.check_digest("{maint_today} scheduled windows, no scheduled shutdowns.", f0)
    ok = "{maint_today} scheduled windows and {shutdowns_today} scheduled shutdowns."
    assert digest.check_digest(ok, f0) == []


def test_maintenance_hours_must_read_feeder_hours():
    f = {"maint_hours": "1,147"}
    bad = "IESCO has scheduled maintenance totaling {maint_hours} hours."
    good = "IESCO has scheduled maintenance totaling {maint_hours} feeder-hours."
    assert any("feeder-hours" in p for p in digest.check_digest(bad, f))
    assert not any("feeder-hours" in p for p in digest.check_digest(good, f))


def test_template_fallback_logs_why(monkeypatch):
    from roshni.llm.chain import Attempt, Completion

    monkeypatch.setattr(
        digest,
        "complete",
        lambda *a, **k: Completion(None, [Attempt("groq", "qwen", "HTTP 429 (rate limited)")]),
    )
    lines = []
    d = digest.build(
        _warehouse(),
        object(),
        date(2026, 11, 27),
        datetime(2026, 11, 27, 6, tzinfo=UTC),
        log=lines.append,
    )
    assert d["narrated_by"] == ""
    assert "  digest model not used: groq/qwen: HTTP 429 (rate limited)" in lines


def test_k_electric_hours_are_load_shedding_a_day():
    f = {"ke_feeders": "611", "ke_hours_min": "6", "ke_hours_max": "12"}
    bad = (
        "K-Electric in Karachi has scheduled maintenance for {ke_feeders} feeders with windows "
        "ranging from {ke_hours_min} to {ke_hours_max} hours."
    )
    good = (
        "In Karachi, K-Electric's {ke_feeders} listed feeders are scheduled for {ke_hours_min} "
        "to {ke_hours_max} hours of load shedding a day."
    )
    problems = digest.check_digest(bad, f)
    assert any("load shedding a day" in p for p in problems)
    assert any("not maintenance" in p for p in problems)
    assert not any("load shedding" in p for p in digest.check_digest(good, f))
