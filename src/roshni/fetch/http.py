"""Polite HTTP client: fixed User-Agent, robots.txt, rate limit, host denylist."""

import time
import urllib.robotparser
from collections.abc import Callable
from urllib.parse import urlsplit

import httpx

# Hosts we must never touch (robots disallow or personal data). Checked by suffix.
DENIED_HOST_SUFFIXES = ("lesco.gov.pk", "pitc.com.pk")
MAX_REDIRECTS = 5
CONNECT_TIMEOUT = 30.0  # seconds; a slow download still gets the full `timeout`
# A host that cannot be connected to is skipped for the rest of the run at once; one that connects
# but then fails (timeout, dropped connection) after this many URLs, as one file may be at fault.
MAX_BROKEN_URLS = 2


class FetchRefused(Exception):
    """Raised when policy forbids a request (denylist or robots.txt)."""


class HostSkipped(FetchRefused):
    """The host already failed in this run; it is not asked again until the next run."""


def _host(url: str) -> str:
    return (urlsplit(url).hostname or "").lower()


def is_denied_host(url: str) -> bool:
    host = _host(url)
    return any(host == s or host.endswith("." + s) for s in DENIED_HOST_SUFFIXES)


class PoliteClient:
    """Wraps httpx.Client. One request per `min_interval` seconds across all hosts."""

    def __init__(
        self,
        user_agent: str,
        min_interval: float = 1.0,
        timeout: float = 90,
        transport: httpx.BaseTransport | None = None,
        sleep=time.sleep,
        clock=time.monotonic,
        retries: int = 2,
    ) -> None:
        self.user_agent = user_agent
        self.min_interval = min_interval
        self.retries = retries
        self._sleep = sleep
        self._clock = clock
        self._last: float | None = None
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}
        self._robots_refused: dict[str, int] = {}
        self._skipped: dict[str, str] = {}  # host -> why it is skipped for the rest of the run
        self._broken: dict[str, int] = {}  # host -> URLs that failed after connecting
        self._client = httpx.Client(
            headers={"User-Agent": user_agent},
            timeout=httpx.Timeout(timeout, connect=min(CONNECT_TIMEOUT, timeout)),
            follow_redirects=False,  # each hop is checked first (_follow)
            transport=transport,
        )

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> "PoliteClient":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    def _throttle(self) -> None:
        if self._last is not None:
            wait = self.min_interval - (self._clock() - self._last)
            if wait > 0:
                self._sleep(wait)
        self._last = self._clock()

    def _note_failure(self, host: str, e: httpx.TransportError) -> None:
        if isinstance(e, httpx.ConnectError | httpx.ConnectTimeout):
            self._skipped[host] = f"{type(e).__name__}: {e}"
            return
        self._broken[host] = self._broken.get(host, 0) + 1
        if self._broken[host] >= MAX_BROKEN_URLS:
            self._skipped[host] = f"{self._broken[host]} URLs failed, last {type(e).__name__}: {e}"

    def _raw_get(self, url: str, headers: dict[str, str] | None = None) -> httpx.Response:
        host = _host(url)
        if why := self._skipped.get(host):
            raise HostSkipped(f"{host} already failed in this run ({why}), not fetching: {url}")
        attempt = 0
        while True:
            self._throttle()
            try:
                resp = self._client.get(url, headers=headers)
            except httpx.TransportError as e:
                if attempt >= self.retries:
                    self._note_failure(host, e)
                    raise
            else:
                if resp.status_code < 500 or attempt >= self.retries:
                    return resp
            attempt += 1
            self._sleep(2**attempt)

    def _follow(
        self, url: str, check: Callable[[str], None], headers: dict[str, str] | None = None
    ) -> httpx.Response:
        """GET with redirects, running `check` on every address before it is requested."""
        for _ in range(MAX_REDIRECTS + 1):
            check(url)
            resp = self._raw_get(url, headers=headers)
            if not resp.has_redirect_location:
                return resp
            try:
                target = resp.url.join(resp.headers["location"])
            except httpx.InvalidURL as e:
                raise FetchRefused(f"unreadable redirect from {url}: {e}") from e
            if target.scheme not in ("http", "https") or not target.host:
                raise FetchRefused(f"redirect to a non-web address from {url}: {target}")
            url = str(target)
        raise httpx.TooManyRedirects(f"over {MAX_REDIRECTS} redirects", request=resp.request)

    def _check_denylist(self, url: str) -> None:
        if is_denied_host(url):
            raise FetchRefused(f"host is on the denylist: {url}")

    def _robots_for(self, url: str) -> urllib.robotparser.RobotFileParser:
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin not in self._robots:
            rp = urllib.robotparser.RobotFileParser()
            resp = self._follow(origin + "/robots.txt", self._check_denylist)
            # RFC 9309: 4xx means no rules; 5xx means assume everything is disallowed. 401/403
            # stay disallowed (a bot wall), and the reason names the status, not the rules
            # (owner, 2026-12-09: Dawn and Business Recorder answered 403 for a few hours).
            if resp.status_code == 200:
                rp.parse(resp.text.splitlines())
            elif resp.status_code in (401, 403) or resp.status_code >= 500:
                rp.disallow_all = True
                self._robots_refused[origin] = resp.status_code
            else:  # 404 and similar: no rules
                rp.allow_all = True
            self._robots[origin] = rp
        return self._robots[origin]

    def check_allowed(self, url: str) -> None:
        self._check_denylist(url)
        try:
            allowed = self._robots_for(url).can_fetch(self.user_agent, url)
        except ValueError as e:  # urllib is stricter than httpx: "https://[bad/"
            raise FetchRefused(f"unreadable address {url}: {e}") from e
        if not allowed:
            origin = "{0.scheme}://{0.netloc}".format(urlsplit(url))
            if status := self._robots_refused.get(origin):
                raise FetchRefused(f"robots.txt unavailable (HTTP {status}), not fetching: {url}")
            raise FetchRefused(f"robots.txt disallows: {url}")

    def get(self, url: str, headers: dict[str, str] | None = None) -> httpx.Response:
        return self._follow(url, self.check_allowed, headers)
