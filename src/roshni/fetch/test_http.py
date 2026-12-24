import httpx
import pytest

from roshni.fetch.http import FetchRefused, HostSkipped, PoliteClient, is_denied_host

UA = "roshni-pipeline/0.1 (+test)"


def make_client(handler, **kw) -> tuple[PoliteClient, list[float]]:
    sleeps: list[float] = []
    t = [0.0]

    def sleep(s: float) -> None:
        sleeps.append(s)
        t[0] += s

    c = PoliteClient(
        UA, transport=httpx.MockTransport(handler), sleep=sleep, clock=lambda: t[0], **kw
    )
    return c, sleeps


@pytest.mark.parametrize(
    "url,denied",
    [
        ("https://www.lesco.gov.pk/x", True),
        ("https://ccms.pitc.com.pk/", True),
        ("https://pitc.com.pk/", True),
        ("https://iesco.com.pk/load-shedding", False),
        ("https://notpitc.com.pk/", False),
    ],
)
def test_denylist(url: str, denied: bool) -> None:
    assert is_denied_host(url) is denied


def test_denied_host_never_requested() -> None:
    calls = []
    c, _ = make_client(lambda r: calls.append(r) or httpx.Response(200))
    with pytest.raises(FetchRefused):
        c.get("https://ccms.pitc.com.pk/anything")
    assert calls == []


def test_robots_disallow_respected_and_cached() -> None:
    calls = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(req.url.path)
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private/\n")
        return httpx.Response(200, text="ok")

    c, _ = make_client(handler)
    assert c.get("https://ke.com.pk/public").text == "ok"
    with pytest.raises(FetchRefused):
        c.get("https://ke.com.pk/private/x")
    assert calls.count("/robots.txt") == 1


@pytest.mark.parametrize("status", [403, 503])
def test_robots_refused_or_failing_means_no_fetch(status: int) -> None:
    calls = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(req.url.path)
        return httpx.Response(status if req.url.path == "/robots.txt" else 200, text="ok")

    c, _ = make_client(handler)
    with pytest.raises(FetchRefused, match=rf"robots\.txt unavailable \(HTTP {status}\)"):
        c.get("https://www.dawn.com/feeds/home")
    assert "/feeds/home" not in calls


def test_user_agent_and_throttle() -> None:
    uas = []

    def handler(req: httpx.Request) -> httpx.Response:
        uas.append(req.headers["user-agent"])
        return httpx.Response(404 if req.url.path == "/robots.txt" else 200)

    c, sleeps = make_client(handler, min_interval=1.0)
    c.get("https://iesco.com.pk/a")
    c.get("https://iesco.com.pk/b")
    assert set(uas) == {UA}
    assert sleeps == [1.0, 1.0]  # robots, a, b: each later request waits a full interval


def test_retries_5xx_then_succeeds() -> None:
    n = {"a": 0}

    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path == "/robots.txt":
            return httpx.Response(404)
        n["a"] += 1
        return httpx.Response(503 if n["a"] < 2 else 200)

    c, _ = make_client(handler, min_interval=0)
    assert c.get("https://iesco.com.pk/a").status_code == 200
    assert n["a"] == 2


def redirecting(to: str, robots: str = "User-agent: *\nAllow: /\n"):
    calls: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(str(req.url))
        if req.url.path == "/robots.txt":
            return httpx.Response(200, text=robots if req.url.host == "b.pk" else "")
        if req.url.path == "/start":
            return httpx.Response(302, headers={"location": to})
        return httpx.Response(200, text="ok")

    return handler, calls


def test_allowed_redirect_is_followed() -> None:
    handler, calls = redirecting("https://b.pk/file")
    c, _ = make_client(handler)
    assert c.get("https://a.pk/start").text == "ok"
    assert "https://b.pk/robots.txt" in calls  # the new host's rules are read first


@pytest.mark.parametrize(
    "to,robots,why",
    [
        ("https://ccms.pitc.com.pk/x", "", "denylist"),
        ("https://b.pk/file", "User-agent: *\nDisallow: /\n", "disallows"),
        ("ftp://b.pk/file", "", "non-web"),
        ("https://[bad/", "", "unreadable"),
    ],
)
def test_redirect_target_is_checked_before_it_is_requested(to: str, robots: str, why: str) -> None:
    handler, calls = redirecting(to, robots)
    c, _ = make_client(handler)
    with pytest.raises(FetchRefused, match=why):
        c.get("https://a.pk/start")
    assert to not in calls and not any("pitc" in u for u in calls)


def test_robots_txt_redirect_to_denied_host_is_refused() -> None:
    calls = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(req.url.host)
        return httpx.Response(301, headers={"location": "https://www.lesco.gov.pk/robots.txt"})

    c, _ = make_client(handler)
    with pytest.raises(FetchRefused, match="denylist"):
        c.get("https://a.pk/x")
    assert set(calls) == {"a.pk"}


def test_redirect_loop_ends() -> None:
    handler, _ = redirecting("/start")
    c, _ = make_client(handler)
    with pytest.raises(httpx.TooManyRedirects):
        c.get("https://a.pk/start")


def test_unreachable_host_is_tried_once_per_run() -> None:
    calls = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(req.url.host)
        if req.url.host == "dead.pk":
            raise httpx.ConnectTimeout("timed out")
        return httpx.Response(200, text="")

    c, _ = make_client(handler)
    with pytest.raises(httpx.ConnectTimeout):
        c.get("https://dead.pk/1")
    for n in (2, 3):
        with pytest.raises(HostSkipped, match="ConnectTimeout"):
            c.get(f"https://dead.pk/{n}")
    assert calls.count("dead.pk") == 3  # one address, three tries
    assert c.get("https://ok.pk/1").status_code == 200


def test_one_broken_file_does_not_skip_the_host() -> None:
    def handler(req: httpx.Request) -> httpx.Response:
        if req.url.path.startswith("/slow"):
            raise httpx.ReadTimeout("timed out")
        return httpx.Response(200, text="")

    c, _ = make_client(handler)
    with pytest.raises(httpx.ReadTimeout):
        c.get("https://a.pk/slow1")
    assert c.get("https://a.pk/fine").status_code == 200
    with pytest.raises(httpx.ReadTimeout):
        c.get("https://a.pk/slow2")
    with pytest.raises(HostSkipped, match="2 URLs failed"):
        c.get("https://a.pk/fine")
