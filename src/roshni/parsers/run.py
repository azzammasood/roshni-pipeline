"""Run every parser over data-sources/ (and optionally a snapshot store); write Parquet."""

import csv
import shutil
import tempfile
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from roshni.fetch.filecheck import file_problem
from roshni.parsers import (
    census,
    iesco_maintenance,
    iesco_press,
    iesco_xlsx,
    kelectric,
    nepra_ke_order,
    nepra_per,
    news,
    pbs_rural,
    pbs_urban,
)
from roshni.parsers.common import ParseResult, provenance, write_result
from roshni.sources.inventory import IESCO_CIRCLES, sha256_of


@dataclass
class TableSummary:
    table: str
    rows: int
    quarantined: int


def _snapshot_index(store: Path | None) -> dict[str, tuple[Path, datetime | None, str]]:
    """sha256 -> (file path, fetched_at, source) for every stored snapshot file."""
    if store is None or not (store / "raw_snapshots.csv").exists():
        return {}
    out = {}
    with (store / "raw_snapshots.csv").open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r["changed"] == "true" and r["path"]:
                at = datetime.fromisoformat(r["fetched_at"].replace("Z", "+00:00"))
                out[r["sha256"]] = (store / r["path"], at, r["source"])
    return out


# Where an unreadable stored file is quarantined: the table its rows would have gone to.
QUARANTINE_TABLE = {
    "iesco_schedule_xlsx": "iesco_schedule_slot",
    "iesco_press_release": "iesco_press_release_window",
    "iesco_maintenance_xlsx": "iesco_maintenance_window",
    "kelectric_feeder_list": "kelectric_feeder_list",
    "kelectric_schedule": "kelectric_schedule",
    "nepra_per_distribution": "nepra_load_shedding",
    "nepra_ke_order": "nepra_ke_order_category",
}


# Canonical file name -> (snapshot source, item key). The daily job has no data-sources/, so a
# missing schedule file is staged from the latest snapshot of its item under its canonical name:
# source_file stays identical to a local run (effective_from is keyed by SHA-256 anyway).
SCHEDULE_FILES: dict[str, tuple[str, str]] = {
    **{f"iesco-{c}-sep26.xlsx": ("iesco_schedule_xlsx", c) for c in IESCO_CIRCLES},
    "kelectric-feeder-list.pdf": ("kelectric_feeder_list", "Feeders-List"),
    "kelectric-load-shed-schedule.pdf": ("kelectric_schedule", "schedule"),
}


def _latest_snapshot_files(store: Path | None) -> dict[tuple[str, str], Path]:
    """(source, item_key) -> newest readable stored file (append-only log, oldest first)."""
    if store is None or not (store / "raw_snapshots.csv").exists():
        return {}
    out = {}
    with (store / "raw_snapshots.csv").open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            if r["changed"] == "true" and r["path"] and not file_problem(store / r["path"]):
                out[(r["source"], r["item_key"])] = store / r["path"]
    return out


def stage_schedule_files(sources_dir: Path, store: Path | None, staging: Path) -> Path:
    """Folder holding every schedule file under its canonical name.

    Files present in `sources_dir` are used as they are; missing ones are copied from the
    snapshot store. Returns `sources_dir` itself when nothing is missing.
    """
    missing = [n for n in SCHEDULE_FILES if not (sources_dir / n).exists()]
    if not missing:
        return sources_dir
    latest = _latest_snapshot_files(store)
    staging.mkdir(parents=True, exist_ok=True)
    for name in SCHEDULE_FILES:
        src = sources_dir / name if name not in missing else latest.get(SCHEDULE_FILES[name])
        if src is None:
            raise FileNotFoundError(f"{name}: not in {sources_dir} and no snapshot in {store}")
        shutil.copyfile(src, staging / name)
    return staging


def _stamp(res: ParseResult, fetched: dict[str, datetime | None]) -> ParseResult:
    for row in res.rows:
        if getattr(row, "fetched_at", "missing") is None and row.source_sha256 in fetched:
            row.fetched_at = fetched[row.source_sha256]
    return res


def run_all(
    sources_dir: Path, out_dir: Path, store: Path | None = None, census_dir: Path | None = None
) -> list[TableSummary]:
    """Parse everything. `census_dir` (committed census tables) replaces parsing the census
    files, which only exist in a local data-sources/ folder."""
    with tempfile.TemporaryDirectory(prefix="roshni-staging-") as tmp:
        files = stage_schedule_files(sources_dir, store, Path(tmp))
        return _run_all(sources_dir, files, out_dir, store, census_dir)


def _run_all(
    sources_dir: Path, files: Path, out_dir: Path, store: Path | None, census_dir: Path | None
) -> list[TableSummary]:
    stored = _snapshot_index(store)
    unreadable = {sha: why for sha, (path, _, _) in stored.items() if (why := file_problem(path))}
    snaps = {sha: v for sha, v in stored.items() if sha not in unreadable}
    fetched = {sha: at for sha, (_, at, _) in snaps.items()}
    results: list[tuple[ParseResult, type]] = []

    feeders = ParseResult("iesco_feeder")
    slots = ParseResult("iesco_schedule_slot")
    for c in IESCO_CIRCLES:
        f, s = iesco_xlsx.parse_iesco_xlsx(files / f"iesco-{c}-sep26.xlsx", c)
        feeders.extend(f)
        slots.extend(s)
    results += [(feeders, iesco_xlsx.IescoFeeder), (slots, iesco_xlsx.IescoSlot)]

    press = ParseResult("iesco_press_release_window")
    pdfs = {sha256_of(p): p for p in sorted(sources_dir.glob("iesco-press-release-eng-*.pdf"))}
    for sha, (path, _, source) in snaps.items():
        if source == "iesco_press_release":
            pdfs.setdefault(sha, path)
    for path in pdfs.values():
        press.extend(iesco_press.parse_press_release(path))
    results.append((press, iesco_press.PressReleaseWindow))

    results.append(
        (kelectric.parse_feeder_list(files / "kelectric-feeder-list.pdf"),
         kelectric.KeFeederListRow)
    )  # fmt: skip
    sched, cycles = kelectric.parse_schedule(files / "kelectric-load-shed-schedule.pdf")
    results += [(sched, kelectric.KeScheduleRow), (cycles, kelectric.KeCycle)]

    # Every stored version of the K-Electric schedule, summarised (the current one reuses the
    # parse above), so month-by-month figures keep the schedule that was in force at the time.
    versions = ParseResult("kelectric_schedule_version")
    versions.rows.extend(kelectric.summarize_version(sched))
    seen = {v.source_sha256 for v in versions.rows}
    for sha, (path, _, source) in sorted(snaps.items(), key=lambda kv: kv[1][0].name):
        if source == "kelectric_schedule" and sha not in seen:
            older, _ = kelectric.parse_schedule(path)
            versions.rows.extend(kelectric.summarize_version(older))
            seen.add(sha)
    results.append((versions, kelectric.KeScheduleVersion))

    # IESCO maintenance schedules (snapshot store only): every stored version of every
    # circle's workbook. Later files repeat earlier windows; dbt keeps one row per window.
    maint = ParseResult("iesco_maintenance_window")
    for _, (path, _, source) in sorted(snaps.items(), key=lambda kv: kv[1][0].name):
        if source == "iesco_maintenance_xlsx":
            maint.extend(iesco_maintenance.parse_workbook(path, path.parent.name))
    results.append((maint, iesco_maintenance.MaintenanceWindow))

    # NEPRA annual reports come only from the snapshot store (no hand-downloaded copies).
    nepra = ParseResult("nepra_load_shedding")
    for _, (path, _, source) in sorted(snaps.items(), key=lambda kv: kv[1][0].name):
        if source == "nepra_per_distribution":
            nepra.extend(nepra_per.parse_report(path))
    results.append((nepra, nepra_per.NepraLoadShedding))

    # NEPRA's order on K-Electric (one document, from the snapshot store).
    ke_cats = ParseResult("nepra_ke_order_category")
    ke_bands = ParseResult("nepra_ke_order_band")
    for _, (path, _, source) in sorted(snaps.items(), key=lambda kv: kv[1][0].name):
        if source == "nepra_ke_order":
            c, b = nepra_ke_order.parse_order(path)
            ke_cats.extend(c)
            ke_bands.extend(b)
    results += [
        (ke_cats, nepra_ke_order.KeOrderCategory),
        (ke_bands, nepra_ke_order.KeOrderBand),
    ]

    # News headlines: trimmed feed snapshots only (fetch/trim.py), merged to one row per story.
    results.append(
        (
            news.merge([
                news.parse_snapshot(path, source, at)
                for path, at, source in sorted(snaps.values(), key=lambda v: v[0].name)
                if news.outlet_of(source)
            ]),
            news.NewsHeadline,
        )
    )  # fmt: skip

    # Stored files that are not what their name says (an error page saved as a workbook).
    tables = {res.table: res for res, _ in results}
    for sha, why in unreadable.items():
        path, at, source = stored[sha]
        table = QUARANTINE_TABLE.get(source, "news_headline")
        tables[table].reject(provenance(path, at), "whole file", "", f"unreadable file: {why}")

    summaries = []
    if census_dir is not None:
        for table, rows in census.restore(census_dir, out_dir).items():
            summaries.append(TableSummary(table, rows, 0))
    for t in (33, 34) if census_dir is None else ():
        res = ParseResult(pbs_urban.TABLES[t][0])
        for prov in ("islamabad", "punjab_districts"):
            res.extend(pbs_urban.parse_urban(sources_dir / f"table_{t}_{prov}.xlsx"))
        res.extend(pbs_urban.parse_urban(sources_dir / f"table_{t}_sindh_districts.pdf"))
        results.append((res, pbs_urban.MODELS[t]))
    for t in (31, 32) if census_dir is None else ():
        res = ParseResult(pbs_rural.TABLES[t][0])
        for prov in ("islamabad", "punjab_districts"):
            res.extend(pbs_rural.parse_rural(sources_dir / f"table_{t}_{prov}.pdf"))
        results.append((res, pbs_rural.MODELS[t]))

    for res, model in results:
        write_result(_stamp(res, fetched), model, out_dir)
        summaries.append(TableSummary(res.table, len(res.rows), len(res.quarantine)))
    return summaries
