import json
from datetime import UTC, date, datetime

import httpx
import pandas as pd

from roshni.crowd import pull
from roshni.paths import REPO_ROOT

BODY = json.dumps({"status": "ok", "kinds": ["off", "back", "low"], "days": [
    {"date": "2026-12-21", "feeders": [{"feeder_id": "ke:3ARMU", "off": 3, "back": 1, "low": 0}],
     "rejected": {"too_soon": 2, "failed_check": 1}},
    {"date": "2026-12-22", "feeders": [], "rejected": {}},
]}).encode()  # fmt: skip
NOW = datetime(2026, 12, 22, 3, tzinfo=UTC)


def test_worker_bundles_the_same_rules_as_config():
    """worker/src/crowd.json is a copy of config/crowd.yml; edit both together."""
    bundled = json.loads((REPO_ROOT / "worker" / "src" / "crowd.json").read_text(encoding="utf-8"))
    assert bundled == pull.rules()


def test_threshold_starts_at_three():
    assert pull.rules()["unscheduled_threshold"] == 3


def test_tables_from_the_daily_counts():
    daily, rejected = pull.tables(BODY, NOW)
    assert daily.to_dict("records") == [{
        "report_date": date(2026, 12, 21), "feeder_id": "ke:3ARMU", "off_reports": 3,
        "back_reports": 1, "low_reports": 0, "source_file": pull.SOURCE_FILE,
        "source_sha256": daily.source_sha256[0], "fetched_at": pd.Timestamp(NOW),
    }]  # fmt: skip
    assert len(daily.source_sha256[0]) == 64
    assert rejected[["reason", "rejected"]].values.tolist() == [
        ["failed_check", 1],
        ["too_soon", 2],
    ]


def test_empty_tables_keep_their_columns():
    daily, rejected = pull.tables(None, NOW)
    assert len(daily) == 0 and list(daily.columns) == pull.DAILY_COLUMNS + pull.PROVENANCE
    assert list(rejected.columns) == pull.REJECTED_COLUMNS + pull.PROVENANCE


def test_pull_writes_empty_tables_when_the_worker_is_down(tmp_path):
    def down(request):
        return httpx.Response(503)

    client = httpx.Client(transport=httpx.MockTransport(down))
    assert pull.pull(tmp_path, client=client) == {"answered": False, "daily_rows": 0,
                                                  "rejected_rows": 0}  # fmt: skip
    assert pd.read_parquet(tmp_path / "crowd_report_daily.parquet").empty


def test_pull_sends_the_site_origin(tmp_path):
    seen = {}

    def ok(request):
        seen["origin"] = request.headers.get("Origin")
        seen["ua"] = request.headers.get("User-Agent")
        return httpx.Response(200, content=BODY)

    client = httpx.Client(transport=httpx.MockTransport(ok), headers={"User-Agent": pull.UA})
    assert pull.pull(tmp_path, client=client)["daily_rows"] == 1
    assert seen == {"origin": pull.ORIGIN, "ua": pull.UA}


def test_suites_pass_on_pulled_tables_and_catch_bad_rows():
    from roshni.quality.suites import validate_table

    daily, rejected = pull.tables(BODY, NOW)
    assert validate_table("crowd_report_daily", daily).success
    assert validate_table("crowd_report_rejected", rejected).success
    assert validate_table("crowd_report_daily", pull.tables(None, NOW)[0]).success
    bad = daily.assign(off_reports=-1)
    assert not validate_table("crowd_report_daily", bad).success
    assert not validate_table("crowd_report_rejected", rejected.assign(reason="who")).success


def test_export_document_from_the_warehouse():
    import duckdb

    from roshni.export import models as m
    from roshni.export.build import _crowd

    con = duckdb.connect()
    con.sql("""create table dim_feeder as select * from (values
        ('iesco:islamabad:090001', 'iesco', 'islamabad', 'G-6', null),
        ('ke:3ARMU', 'kelectric', null, 'LANDHI', 'LANDHI IBC - Landhi'),
        ('ke:NOIBC', 'kelectric', null, null, null)
    ) t(feeder_id, source, circle, grid_name, ibc)""")
    con.sql("""create table mart_crowd_report_daily as select date '2026-12-21' as report_date,
        2 as feeders_reporting, 0 as feeders_not_listed, 5 as off_reports, 1 as back_reports,
        0 as low_reports, 3 as rejected""")
    con.sql("""create table stg_crowd_report_rejected as
        select date '2026-12-21' as report_date, 'too_soon' as reason, 3 as rejected""")
    doc = _crowd(con)
    assert [(f.feeder_id, f.city, f.area) for f in doc.feeders] == [
        ("iesco:islamabad:090001", "islamabad", "G-6"),
        ("ke:3ARMU", "karachi", "LANDHI IBC - Landhi"),
        ("ke:NOIBC", "karachi", "unknown"),
    ]
    assert doc.rules.unscheduled_threshold == 3
    assert doc.daily[0].off_reports == 5 and doc.rejected[0].reason == "too_soon"
    m.Envelope[m.Crowd](schema_id="roshni/crowd/v1", schema_version=m.SCHEMA_VERSION,
                        generated_at=NOW, last_updated=NOW, label=m.CROWD_LABEL, data=doc)  # fmt: skip
