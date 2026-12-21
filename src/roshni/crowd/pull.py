"""Daily counts of crowd outage reports from the Worker -> parsed Parquet (`roshni crowd-pull`).

The Worker (worker/src/reports.ts) keeps daily counts per feeder and kind, and rejected reports per
reason. The publish job reads them (GET /v1/reports/daily, counts only: no person, no IP, no
time finer than the day) and writes two parsed tables that dbt reads like any other source:

- crowd_report_daily: report_date (Pakistan day), feeder_id, off_reports, back_reports, low_reports
- crowd_report_rejected: report_date, reason, rejected

Both carry source_file, source_sha256 (of the response) and fetched_at. If the Worker cannot be
reached the tables are written empty, so the rest of the run goes on; the step says so.
"""

import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pandas as pd
import yaml

from roshni.paths import CONFIG_DIR

WORKER = "https://roshni-ask.ahmaduzzammasood.workers.dev"
ORIGIN = "https://azzammasood.github.io"
UA = "roshni-pipeline/0.1 (+https://github.com/azzammasood/roshni-pipeline)"
SOURCE_FILE = "worker:/v1/reports/daily"
KINDS = ("off", "back", "low")
DAILY_COLUMNS = ["report_date", "feeder_id", "off_reports", "back_reports", "low_reports"]
REJECTED_COLUMNS = ["report_date", "reason", "rejected"]
PROVENANCE = ["source_file", "source_sha256", "fetched_at"]


def rules(path: Path = CONFIG_DIR / "crowd.yml") -> dict:
    """The report rules (config/crowd.yml); the Worker bundles the same values as crowd.json."""
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def fetch(base: str = WORKER, client: httpx.Client | None = None) -> bytes:
    c = client or httpx.Client(timeout=30, headers={"User-Agent": UA})
    r = c.get(f"{base}/v1/reports/daily", headers={"Origin": ORIGIN})
    r.raise_for_status()
    return r.content


def tables(body: bytes | None, fetched_at: datetime) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Response body -> (daily, rejected) frames; empty frames (columns kept) for None."""
    daily: list[dict] = []
    rejected: list[dict] = []
    if body is not None:
        for d in json.loads(body)["days"]:
            day = datetime.strptime(d["date"], "%Y-%m-%d").date()
            for f in d["feeders"]:
                daily.append({"report_date": day, "feeder_id": f["feeder_id"],
                              **{f"{k}_reports": int(f[k]) for k in KINDS}})  # fmt: skip
            for reason, n in sorted(d["rejected"].items()):
                rejected.append({"report_date": day, "reason": reason, "rejected": int(n)})
    prov = {
        "source_file": SOURCE_FILE,
        "source_sha256": hashlib.sha256(body).hexdigest() if body is not None else None,
        "fetched_at": pd.Timestamp(fetched_at),
    }
    out = []
    for rows, cols in ((daily, DAILY_COLUMNS), (rejected, REJECTED_COLUMNS)):
        df = pd.DataFrame(rows, columns=cols)
        for k, v in prov.items():
            df[k] = pd.Series([v] * len(df), dtype="object" if k != "fetched_at" else None)
        df["fetched_at"] = pd.to_datetime(df["fetched_at"], utc=True)
        df["report_date"] = pd.to_datetime(df["report_date"]).dt.date
        counts = [c for c in df.columns if c.endswith("_reports") or c == "rejected"]
        out.append(df.astype(dict.fromkeys(counts, "int64")))
    return out[0], out[1]


def pull(out_dir: Path, base: str = WORKER, client: httpx.Client | None = None) -> dict:
    """Fetch and write both tables; returns counts and whether the Worker answered."""
    now = datetime.now(UTC).replace(microsecond=0)
    try:
        body: bytes | None = fetch(base, client)
    except (httpx.HTTPError, ValueError):
        body = None
    daily, rejected = tables(body, now)
    out_dir.mkdir(parents=True, exist_ok=True)
    daily.to_parquet(out_dir / "crowd_report_daily.parquet", index=False)
    rejected.to_parquet(out_dir / "crowd_report_rejected.parquet", index=False)
    return {"answered": body is not None, "daily_rows": len(daily), "rejected_rows": len(rejected)}
