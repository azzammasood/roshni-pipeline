import { describe, expect, it } from "vitest";
import { type Deps, handle } from "../src/app";
import { MapStore } from "../src/quota";
import { SITE_PER_DAY, SearchWords, VISITOR_PER_DAY, checkWord, siteFeederCheck, wordKey } from "../src/searchwords";

const FEEDERS = new Set(["iesco:rawalpindi:090001", "ke:Gulshan-1"]);

function setup({ turnstile = false } = {}) {
  const store = new MapStore();
  let now = Date.parse("2026-12-21T10:00:00Z");
  const w = new SearchWords(store);
  let auth: string | null = null;
  const deps = (visitor = "v1"): Deps =>
    ({
      visitor,
      quota: {} as Deps["quota"],
      chain: { keys: {} },
      context: async () => {
        throw new Error("search words never need the ask context");
      },
      newId: () => "id",
      now: () => now,
      adminToken: "secret-token",
      authorization: auth,
      verifyHuman: turnstile ? async (t: string) => t === "good-token" : undefined,
      words: {
        rejectWord: (r) => w.reject(r, now),
        submitWord: (v, f, word) => w.submit(v, f, word, now),
        searchWords: () => w.list(now),
      },
      feederExists: async (id) => FEEDERS.has(id),
    }) as Deps;
  const send = (body: unknown, visitor?: string) =>
    handle(new Request("https://w.test/v1/search-word", { method: "POST", body: JSON.stringify(body) }), deps(visitor)).then(async (r) => ({
      status: r.status,
      body: (await r.json()) as Record<string, any>,
    }));
  const list = (authorization: string | null = "Bearer secret-token") => {
    auth = authorization;
    return handle(new Request("https://w.test/v1/search-words"), deps()).then(async (r) => ({ status: r.status, body: (await r.json()) as Record<string, any> }));
  };
  return { store, send, list, w, tick: (ms: number) => (now += ms), now: () => now };
}

describe("checkWord", () => {
  it.each(["F.E.C.H.S", "Korang", "Gulshan e Iqbal", "کورنگ", "Bahria  Town "])("accepts %s", (w) => {
    expect(checkWord(w).ok).toBe(true);
  });

  it("collapses spaces in the stored word", () => {
    expect(checkWord("  Bahria   Town ")).toEqual({ ok: true, word: "Bahria Town" });
  });

  it.each([
    ["a", "length"],
    ["x".repeat(41), "length"],
    ["", "length"],
    [42, "length"],
    ["Sector 9", "characters"],
    ["03001234567", "characters"],
    ["١٢٣ کالونی", "characters"],
    ["me@mail.com", "characters"],
    ["F-7/2", "characters"],
    ["..", "characters"],
    ["Mr. Ahmed", "personal"],
    ["Muhammad Ali", "personal"],
    ["house near mosque", "personal"],
    ["son of Akram", "personal"],
    ["my area", "personal"],
    ["ولد اکرم", "personal"],
  ])("refuses %s (%s)", (w, reason) => {
    expect(checkWord(w)).toEqual({ ok: false, reason });
  });

  it("normalises like site search: case, periods and spaces ignored", () => {
    expect(wordKey("F.E.C.H.S")).toBe(wordKey("fechs"));
    expect(wordKey("Bahria Town")).toBe(wordKey("bahriatown"));
  });
});

describe("POST /v1/search-word", () => {
  it("keeps an accepted word as date, feeder and word only", async () => {
    const s = setup();
    const r = await s.send({ feeder: "iesco:rawalpindi:090001", word: " Korang " });
    expect(r).toEqual({ status: 200, body: { status: "accepted", word: "Korang" } });
    const { body } = await s.list();
    expect(body.words).toEqual([{ date: "2026-12-21", feeder: "iesco:rawalpindi:090001", word: "Korang" }]);
    expect(body.days).toEqual([{ date: "2026-12-21", received: 1, accepted: 1, duplicate: 0, rejected: {} }]);
    expect(JSON.stringify([...s.store.m.entries()].filter(([k]) => k.startsWith("w:")))).not.toContain("v1");
  });

  it("refuses unknown feeders and bad words, counting each reason", async () => {
    const s = setup();
    expect((await s.send({ feeder: "iesco:rawalpindi:999999", word: "Korang" })).body).toMatchObject({ status: "rejected", reason: "feeder" });
    expect((await s.send({ feeder: "not a feeder id!", word: "Korang" })).body.reason).toBe("feeder");
    expect((await s.send({ feeder: "iesco:rawalpindi:090001", word: "House 12" })).body.reason).toBe("characters");
    expect((await s.send({ feeder: "iesco:rawalpindi:090001", word: "Mrs Khan" })).body.reason).toBe("personal");
    const { body } = await s.list();
    expect(body.words).toEqual([]);
    expect(body.days[0]).toMatchObject({ received: 4, accepted: 0, rejected: { feeder: 2, characters: 1, personal: 1 } });
  });

  it("counts the same word from the same visitor once a day", async () => {
    const s = setup();
    await s.send({ feeder: "iesco:rawalpindi:090001", word: "F.E.C.H.S" });
    expect((await s.send({ feeder: "iesco:rawalpindi:090001", word: "fechs" })).body.status).toBe("duplicate");
    expect((await s.send({ feeder: "iesco:rawalpindi:090001", word: "FECHS" }, "v2")).body.status).toBe("accepted");
    expect((await s.list()).body.words).toHaveLength(2);
  });

  it("caps each visitor and the whole site per day", async () => {
    const s = setup();
    const words = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf"];
    const out = [];
    for (const word of words) out.push((await s.send({ feeder: "ke:Gulshan-1", word })).status);
    expect(out.filter((x) => x === 200)).toHaveLength(VISITOR_PER_DAY);
    expect(out.at(-1)).toBe(429);
    for (let i = 0; i < SITE_PER_DAY; i++) await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan" }, `visitor-${i}`);
    const r = await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan" }, "late");
    expect(r).toMatchObject({ status: 429, body: { status: "capped", reason: "site_day" } });
    s.tick(86_400_000);
    expect((await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan" }, "late")).status).toBe(200);
  });

  it("needs a Turnstile token when Turnstile is on", async () => {
    const s = setup({ turnstile: true });
    expect((await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan" })).status).toBe(403);
    expect((await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan", turnstile: "bad" })).body.reason).toBe("challenge");
    expect((await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan", turnstile: "good-token" })).status).toBe(200);
  });

  it("lists words only with the admin token", async () => {
    const s = setup();
    expect((await s.list(null)).status).toBe(404);
    expect((await s.list("Bearer wrong")).status).toBe(404);
    expect((await s.list()).status).toBe(200);
  });

  it("sweeps caps the next day, counts after 30 days and words after a year", async () => {
    const s = setup();
    await s.send({ feeder: "ke:Gulshan-1", word: "Gulshan" });
    s.tick(86_400_000);
    await s.w.sweep(s.now());
    expect([...s.store.m.keys()].filter((k) => k.startsWith("wv:") || k.startsWith("ws:"))).toEqual([]);
    expect((await s.list()).body.words).toHaveLength(1);
    s.tick(30 * 86_400_000);
    await s.w.sweep(s.now());
    expect((await s.list()).body.days).toEqual([]);
    expect((await s.list()).body.words).toHaveLength(1);
    s.tick(340 * 86_400_000);
    await s.w.sweep(s.now());
    expect((await s.list()).body.words).toEqual([]);
  });
});

describe("siteFeederCheck", () => {
  it("asks for the feeder's page once and remembers the answer", async () => {
    const urls: string[] = [];
    const check = siteFeederCheck("https://site.test/roshni/", async (url) => {
      urls.push(String(url));
      return new Response(null, { status: String(url).includes("090001") ? 200 : 404 });
    });
    expect(await check("iesco:rawalpindi:090001")).toBe(true);
    expect(await check("iesco:rawalpindi:090001")).toBe(true);
    expect(await check("iesco:rawalpindi:999999")).toBe(false);
    expect(urls).toEqual(["https://site.test/roshni/en/feeder/iesco-rawalpindi-090001/", "https://site.test/roshni/en/feeder/iesco-rawalpindi-999999/"]);
  });
});
