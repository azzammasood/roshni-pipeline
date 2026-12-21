"""User-sent search words -> search aliases (`roshni search-words`, in publish; 2026-12-21).

After pinning a feeder on My feeder, a visitor may send the name their bill or area uses for it.
The Worker (worker/src/searchwords.ts) keeps words that pass Turnstile, its caps and its word
check, as {date, feeder, word} with nothing about the sender. This step reads them with the admin
token and decides, by fixed rules and with no person in the loop, which become search aliases:

- the word is checked again (2-40 letters, spaces and periods) and the feeder must exist;
- words on the block list (config/search_words_blocklist.yml) are dropped;
- a word that is another feeder's official name is dropped;
- a word sent for more than MAX_FEEDERS feeders is dropped;
- a word that is the feeder's own name adds nothing and is dropped;
- each feeder keeps at most MAX_ALIASES, the most-sent first. One sender is enough.

Words compare the way site search does (web/src/lib/search.ts), with case, periods and spaces
ignored. Aliases only help search: the site never shows them as a name or an area.
"""

import json
import unicodedata
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path

import httpx
import yaml

from roshni.ask.shared import ORIGIN, WORKER
from roshni.paths import DATA_DIR, REPO_ROOT

STATUS = DATA_DIR / "search_words.json"
BLOCKLIST = REPO_ROOT / "config" / "search_words_blocklist.yml"
MAX_FEEDERS = 3
MAX_ALIASES = 10
WORD_MIN, WORD_MAX = 2, 40
REASONS = ("invalid", "unknown_feeder", "blocked", "other_feeder_name", "too_many_feeders",
           "same_as_name", "over_limit")  # fmt: skip


def key(word: str) -> str:
    """Case, periods and spaces ignored, as in site search."""
    return "".join(word.lower().replace(".", "").split())


def clean(word: str) -> str:
    return " ".join(unicodedata.normalize("NFC", str(word)).split())


def valid(word: str) -> bool:
    """The Worker's shape check: 2-40 characters of letters (with marks), spaces and periods."""
    if not WORD_MIN <= len(word) <= WORD_MAX:
        return False
    cats = [unicodedata.category(c) for c in word]
    if any(not (c[0] in "LM" or ch in " .") for c, ch in zip(cats, word, strict=True)):
        return False
    return sum(c[0] == "L" for c in cats) >= WORD_MIN


def blocklist(path: Path = BLOCKLIST) -> set[str]:
    data = yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else None
    return {key(str(w)) for w in (data or {}).get("words") or [] if w is not None and key(str(w))}


def is_blocked(word: str, blocked: set[str]) -> bool:
    """Blocked when the whole word, or any one of its words, is on the list."""
    parts = [key(p) for p in word.replace(".", " ").split()]
    return key(word) in blocked or any(p in blocked for p in parts)


def fetch(token: str, base: str = WORKER, client: httpx.Client | None = None) -> dict:
    c = client or httpx.Client(timeout=30)
    r = c.get(f"{base}/v1/search-words",
              headers={"Authorization": f"Bearer {token}", "Origin": ORIGIN})  # fmt: skip
    r.raise_for_status()
    return r.json()


def decide(
    words: list[dict], feeders: dict[str, str], blocked: set[str]
) -> tuple[dict[str, list[str]], Counter]:
    """(aliases per feeder, dropped words per reason). A word is one (feeder, word) pair; its
    weight is the number of times it was sent (one per visitor per day at the Worker)."""
    sent: dict[tuple[str, str], Counter] = defaultdict(Counter)
    first: dict[tuple[str, str], str] = {}
    dropped: Counter = Counter()
    for w in words:
        word, feeder = clean(w.get("word", "")), str(w.get("feeder", ""))
        k = (feeder, key(word))
        if not valid(word):
            dropped["invalid"] += 1
            continue
        sent[k][word] += 1
        first[k] = min(first.get(k, "9999"), str(w.get("date", "")))
    official: dict[str, set[str]] = defaultdict(set)
    for fid, name in feeders.items():
        official[key(name)].add(fid)
    spread = Counter(k for _, k in sent)
    kept: dict[str, list[tuple[int, str, str]]] = defaultdict(list)
    for (feeder, k), forms in sent.items():
        form = forms.most_common(1)[0][0]
        if feeder not in feeders:
            reason = "unknown_feeder"
        elif is_blocked(form, blocked):
            reason = "blocked"
        elif official.get(k, set()) - {feeder}:
            reason = "other_feeder_name"
        elif spread[k] > MAX_FEEDERS:
            reason = "too_many_feeders"
        elif k == key(feeders[feeder]):
            reason = "same_as_name"
        else:
            kept[feeder].append((-forms.total(), first[(feeder, k)], form))
            continue
        dropped[reason] += 1
    aliases = {}
    for feeder, rows in sorted(kept.items()):
        rows.sort(key=lambda r: (r[0], r[1], key(r[2])))
        aliases[feeder] = [form for _, _, form in rows[:MAX_ALIASES]]
        dropped["over_limit"] += max(0, len(rows) - MAX_ALIASES)
    return aliases, +dropped


def status(payload: dict, feeders: dict[str, str], blocked: set[str], now: datetime) -> dict:
    """What the export reads: the aliases and the counts for /health/."""
    aliases, dropped = decide(payload.get("words") or [], feeders, blocked)
    days = payload.get("days") or []
    rejected: Counter = Counter()
    for d in days:
        rejected.update(d.get("rejected") or {})
    return {
        "checked_at": now.astimezone(UTC).replace(microsecond=0).isoformat(),
        "window_days": 30,
        "received": sum(d.get("received", 0) for d in days),
        "accepted": sum(d.get("accepted", 0) for d in days),
        "duplicate": sum(d.get("duplicate", 0) for d in days),
        "rejected": dict(sorted(rejected.items())),
        "kept": len(payload.get("words") or []),
        "aliases": sum(len(v) for v in aliases.values()),
        "feeders": len(aliases),
        "dropped": {r: dropped[r] for r in REASONS if dropped[r]},
        "by_feeder": aliases,
    }


def load(path: Path = STATUS) -> dict | None:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def write(data: dict, path: Path = STATUS) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
