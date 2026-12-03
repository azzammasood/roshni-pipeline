"""Every dbt object is documented (owner, 2026-12-03): models, their listed columns, source tables
and all their columns, seeds and every CSV column, macros and singular tests. Reads the YAML and
files directly, so it runs in CI without a warehouse or a dbt parse."""

import csv
import re

import yaml

from roshni.paths import REPO_ROOT

DBT = REPO_ROOT / "dbt"


def _properties() -> list[dict]:
    files = [
        p
        for p in DBT.rglob("*.yml")
        if not {"target", "logs", "dbt_packages"} & set(p.parts)
        and p.name not in ("dbt_project.yml", "profiles.yml")
    ]
    return [yaml.safe_load(p.read_text(encoding="utf-8")) or {} for p in files]


def _entries(kind: str) -> dict[str, dict]:
    return {e["name"]: e for doc in _properties() for e in doc.get(kind, []) or []}


def _undocumented(entries: dict[str, dict], names: list[str]) -> list[str]:
    missing = [n for n in names if not (entries.get(n) or {}).get("description")]
    for n, e in entries.items():
        missing += [
            f"{n}.{c['name']}" for c in e.get("columns", []) or [] if not c.get("description")
        ]
    return missing


def test_every_model_and_listed_column_is_described():
    names = [p.stem for p in (DBT / "models").rglob("*.sql")]
    assert _undocumented(_entries("models"), names) == []


def test_every_source_table_and_column_is_described():
    missing = []
    for doc in _properties():
        for src in doc.get("sources", []) or []:
            if not src.get("description"):
                missing.append(src["name"])
            for t in src.get("tables", []):
                cols = t.get("columns") or []
                if not t.get("description") or not cols:
                    missing.append(f"{src['name']}.{t['name']}")
                missing += [f"{t['name']}.{c['name']}" for c in cols if not c.get("description")]
    assert missing == []


def test_every_seed_and_csv_column_is_described():
    seeds = _entries("seeds")
    missing = _undocumented(seeds, [p.stem for p in (DBT / "seeds").glob("*.csv")])
    for p in (DBT / "seeds").glob("*.csv"):
        with p.open(encoding="utf-8", newline="") as f:
            header = next(csv.reader(f))
        listed = {c["name"] for c in (seeds.get(p.stem) or {}).get("columns", []) or []}
        missing += [f"{p.stem}.{c}" for c in header if c not in listed]
    assert missing == []


def test_every_macro_and_singular_test_is_described():
    macros = []
    for p in (DBT / "macros").rglob("*.sql"):
        text = p.read_text(encoding="utf-8")
        macros += re.findall(r"{%-?\s*macro\s+(\w+)", text)
        macros += [f"test_{n}" for n in re.findall(r"{%-?\s*test\s+(\w+)", text)]
    tests = [p.stem for p in (DBT / "tests").rglob("*.sql")]
    assert _undocumented(_entries("macros"), macros) == []
    assert _undocumented(_entries("data_tests"), tests) == []


def test_exposures_name_what_reads_the_warehouse():
    exposures = _entries("exposures")
    assert {"static_export_v1", "roshni_site", "ask_roshni"} <= set(exposures)
    assert all(e.get("description") and e.get("depends_on") for e in exposures.values())
