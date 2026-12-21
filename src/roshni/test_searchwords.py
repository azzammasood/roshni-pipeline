from collections import Counter
from datetime import UTC, datetime

import httpx
import pytest

from roshni import searchwords as sw
from roshni.export import models as m
from roshni.export.health import search_words

FEEDERS = {
    "iesco:rawalpindi:090001": "SECHS",
    "iesco:rawalpindi:090002": "KORANG",
    "ke:a": "Gulshan",
    "ke:b": "Saddar",
    "ke:c": "Malir",
    "ke:d": "Lyari",
}


def w(feeder, word, date="2026-12-21"):
    return {"date": date, "feeder": feeder, "word": word}


def test_key_matches_site_search():
    assert sw.key("F.E.C.H.S") == sw.key("fechs") == "fechs"
    assert sw.key(" Bahria  Town ") == sw.key("bahriatown")


@pytest.mark.parametrize("word", ["Korang", "F.E.C.H.S", "کورنگ", "Gulshan e Iqbal"])
def test_valid(word):
    assert sw.valid(word)


@pytest.mark.parametrize("word", ["a", "x" * 41, "Sector 9", "F-7", "..", "a@b"])
def test_invalid(word):
    assert not sw.valid(word)


def test_one_sender_is_enough_and_forms_are_merged():
    aliases, dropped = sw.decide(
        [w("iesco:rawalpindi:090001", "F.E.C.H.S"), w("iesco:rawalpindi:090001", "fechs"),
         w("iesco:rawalpindi:090001", "F.E.C.H.S"), w("ke:a", "Gulshan e Iqbal")],
        FEEDERS, set(),
    )  # fmt: skip
    assert aliases == {"iesco:rawalpindi:090001": ["F.E.C.H.S"], "ke:a": ["Gulshan e Iqbal"]}
    assert dropped == Counter()


def test_drops_by_rule():
    words = [
        w("iesco:rawalpindi:090001", "Korang"),  # KORANG is 090002's official name
        w("iesco:rawalpindi:090001", "Sechs"),  # its own name: adds nothing
        w("iesco:rawalpindi:090001", "Test"),  # blocked
        w("iesco:rawalpindi:090001", "Kutta Town"),  # blocked word inside
        w("iesco:rawalpindi:999999", "Somewhere"),  # no such feeder
        w("iesco:rawalpindi:090001", "Phase 7"),  # digits
        *[w(f, "Main Bazar") for f in ("ke:a", "ke:b", "ke:c", "ke:d")],  # > 3 feeders
        *[w(f, "Old Town") for f in ("ke:a", "ke:b", "ke:c")],  # exactly 3: kept
    ]
    aliases, dropped = sw.decide(words, FEEDERS, sw.blocklist())
    assert aliases == {"ke:a": ["Old Town"], "ke:b": ["Old Town"], "ke:c": ["Old Town"]}
    assert dropped == Counter(other_feeder_name=1, same_as_name=1, blocked=2, unknown_feeder=1,
                              invalid=1, too_many_feeders=4)  # fmt: skip


def test_keeps_the_ten_most_sent():
    names = [f"Place {chr(65 + i)}{chr(97 + i)}" for i in range(12)]
    words = [w("ke:a", n) for i, n in enumerate(names) for _ in range(i + 1)]
    aliases, dropped = sw.decide(words, FEEDERS, set())
    assert aliases["ke:a"] == list(reversed(names))[: sw.MAX_ALIASES]
    assert dropped == Counter(over_limit=2)


def test_status_and_health(tmp_path):
    payload = {
        "words": [w("ke:a", "Old Town"), w("ke:b", "Test")],
        "days": [
            {"date": "2026-12-20", "received": 5, "accepted": 1, "duplicate": 1,
             "rejected": {"characters": 2, "personal": 1}},
            {"date": "2026-12-21", "received": 2, "accepted": 1, "duplicate": 0,
             "rejected": {"characters": 1}},
        ],
    }  # fmt: skip
    data = sw.status(payload, FEEDERS, sw.blocklist(), datetime(2026, 12, 21, 9, tzinfo=UTC))
    assert data["received"] == 7 and data["accepted"] == 2 and data["kept"] == 2
    assert data["rejected"] == {"characters": 3, "personal": 1}
    assert data["dropped"] == {"blocked": 1} and data["by_feeder"] == {"ke:a": ["Old Town"]}
    sw.write(data, tmp_path / "s.json")
    h = search_words(tmp_path / "s.json")
    assert isinstance(h, m.SearchWords) and h.aliases == 1 and h.feeders == 1
    assert [(r.reason, r.words) for r in h.dropped] == [("blocked", 1)]
    assert search_words(tmp_path / "missing.json") is None


def test_fetch_sends_the_admin_token():
    seen = {}

    def handler(req: httpx.Request) -> httpx.Response:
        seen["auth"] = req.headers["Authorization"]
        seen["url"] = str(req.url)
        return httpx.Response(200, json={"status": "ok", "words": [], "days": []})

    out = sw.fetch("tok", "https://w.test", httpx.Client(transport=httpx.MockTransport(handler)))
    assert out["words"] == [] and seen == {
        "auth": "Bearer tok",
        "url": "https://w.test/v1/search-words",
    }
