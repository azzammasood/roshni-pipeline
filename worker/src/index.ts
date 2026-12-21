// Cloudflare entry: one Durable Object instance ("site") holds every count and ticket, so caps
// are exact; requests reach it one at a time. CORS allows only the site's origins.
import { DurableObject } from "cloudflare:workers";
import { type Context, type QuotaApi, handle, loadContext } from "./app";
import { type Limits, Quota, type Store, type Ticket, visitorId } from "./quota";
import { type Rejection, SearchWords, type WordsApi, siteFeederCheck } from "./searchwords";
import { type Kind, type RejectReason, Reports } from "./reports";
import { type ReportsApi, feederIndex, handleReports } from "./reportsApi";
import { type SharedQuestion, Shared } from "./shared";
import { type Event, Stats } from "./stats";

export interface Env {
  QUOTA: DurableObjectNamespace<QuotaDO>;
  /** Crowd outage reports (reports.ts): a second SQLite-backed Durable Object, free plan. */
  REPORTS: DurableObjectNamespace<ReportsDO>;
  /** The site's export folder: crowd.json (feeder list) and news.json (headlines). */
  DATA_URL: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  VISITOR_SALT: string;
  CONTEXT_URL: string;
  /** The site's root, for checking that a feeder has a page (search words). */
  SITE_URL: string;
  ALLOWED_ORIGINS: string;
  VISITOR_PER_MINUTE: string;
  VISITOR_PER_DAY: string;
  SITE_PER_MINUTE: string;
  SITE_PER_DAY: string;
  SITE_TOKENS_PER_DAY: string;
  /** Optional secret: enables GET /v1/shared for the publish job. */
  ASK_ADMIN_TOKEN?: string;
  /** Cloudflare Turnstile secret key: when set, /v1/ask needs a valid widget token. */
  TURNSTILE_SECRET?: string;
}

/** Turnstile siteverify: the token must be valid, unused, and issued on the site's own host. */
function turnstile(env: Env, ip: string) {
  if (!env.TURNSTILE_SECRET) return undefined;
  const hosts = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim().replace(/^https?:\/\//, "")).filter(Boolean);
  return async (token: string) => {
    try {
      const form = new FormData();
      form.append("secret", env.TURNSTILE_SECRET!);
      form.append("response", token);
      form.append("remoteip", ip);
      const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
      const v = (await r.json()) as { success?: boolean; hostname?: string };
      return v.success === true && hosts.includes(v.hostname ?? "");
    } catch {
      return false;
    }
  };
}

const limits = (env: Env): Limits => ({
  visitorPerMinute: Number(env.VISITOR_PER_MINUTE),
  visitorPerDay: Number(env.VISITOR_PER_DAY),
  globalPerMinute: Number(env.SITE_PER_MINUTE),
  globalPerDay: Number(env.SITE_PER_DAY),
  tokensPerDay: Number(env.SITE_TOKENS_PER_DAY),
});

/** Durable Object storage as the Store the caps need. */
function storeOf(storage: DurableObjectStorage): Store {
  return {
    get: (k) => storage.get(k),
    put: (k, v) => storage.put(k, v),
    delete: (k) => storage.delete(k),
    list: (o) => storage.list(o),
  };
}

export class QuotaDO extends DurableObject<Env> implements QuotaApi {
  private q: Quota;
  private s: Stats;
  private sh: Shared;
  private w: SearchWords;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const store = storeOf(ctx.storage);
    this.s = new Stats(store);
    this.sh = new Shared(store);
    this.w = new SearchWords(store);
    this.q = new Quota(store, limits(env), this.s);
  }
  private async tidy() {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
  }
  async admit(visitor: string) {
    await this.tidy();
    return this.q.admit(visitor, Date.now());
  }
  remaining(visitor: string) {
    return this.q.remaining(visitor, Date.now());
  }
  addTokens(n: number) {
    return this.q.addTokens(n, Date.now());
  }
  putTicket(id: string, t: Ticket) {
    return this.q.putTicket(id, t);
  }
  ticket(id: string, visitor: string) {
    return this.q.ticket(id, visitor, Date.now());
  }
  record(e: Event) {
    return this.s.record(e, Date.now());
  }
  async stats() {
    return { days: await this.s.days(Date.now()), limits: limits(this.env) };
  }
  share(q: Omit<SharedQuestion, "date">, id: string) {
    return this.sh.add(q, Date.now(), id);
  }
  shared() {
    return this.sh.list(Date.now());
  }
  async rejectWord(reason: Rejection) {
    await this.tidy();
    return this.w.reject(reason, Date.now());
  }
  async submitWord(visitor: string, feeder: string, word: string) {
    await this.tidy();
    return this.w.submit(visitor, feeder, word, Date.now());
  }
  searchWords() {
    return this.w.list(Date.now());
  }
  async alarm() {
    await this.q.sweep(Date.now());
    await this.s.sweep(Date.now());
    await this.sh.sweep(Date.now());
    await this.w.sweep(Date.now());
    await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
  }
}

let feederCheck: ((id: string) => Promise<boolean>) | undefined;

/** One instance ("site") holds every crowd report, so the per-person limit and caps are exact. */
export class ReportsDO extends DurableObject<Env> implements ReportsApi {
  private r: Reports;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.r = new Reports(storeOf(ctx.storage));
  }
  async submit(feeder: string, kind: Kind, personFeeder: string) {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
    return this.r.submit(feeder, kind, personFeeder, Date.now());
  }
  reject(reason: RejectReason) {
    return this.r.reject(reason, Date.now());
  }
  since(ms: number) {
    return this.r.since(ms, Date.now());
  }
  live(feeder: string) {
    return this.r.live(feeder, Date.now());
  }
  daily() {
    return this.r.daily();
  }
  async alarm() {
    await this.r.sweep(Date.now());
    await this.ctx.storage.setAlarm(Date.now() + 3_600_000);
  }
}

/** The site's JSON, cached in this isolate for ttl ms (the site changes daily, news every 3 h). */
const cache = new Map<string, { at: number; value: unknown }>();
async function siteJson(url: string, ttl: number): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  try {
    const r = await fetch(url, { cf: { cacheTtl: 300 } });
    if (!r.ok) return hit?.value ?? null;
    const value = await r.json();
    cache.set(url, { at: Date.now(), value });
    return value;
  } catch {
    return hit?.value ?? null;
  }
}

function cors(origin: string | null, env: Env): Record<string, string> | null {
  const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const headers = cors(req.headers.get("Origin"), env);
    if (!headers) return new Response("Ask Roshni answers requests from the Roshni site only.", { status: 403 });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    let res: Response;
    try {
      const stub = env.QUOTA.get(env.QUOTA.idFromName("site"));
      const ip = req.headers.get("CF-Connecting-IP") ?? "unknown";
      const visitor = await visitorId(ip, env.VISITOR_SALT, Date.now());
      const data = env.DATA_URL.replace(/\/+$/, "");
      const reported = await handleReports(req, {
        reports: env.REPORTS.get(env.REPORTS.idFromName("site")) as unknown as ReportsApi,
        feeders: async () => feederIndex(await siteJson(`${data}/crowd.json`, 3_600_000)),
        news: async () => ((await siteJson(`${data}/news.json`, 900_000)) as { data?: [] } | null)?.data ?? [],
        visitor,
        now: () => Date.now(),
        verifyHuman: turnstile(env, ip),
      });
      res = reported ?? await handle(req, {
        quota: stub as unknown as QuotaApi,
        chain: { keys: { GROQ_API_KEY: env.GROQ_API_KEY, OPENROUTER_API_KEY: env.OPENROUTER_API_KEY } },
        context: (): Promise<Context> => loadContext(env.CONTEXT_URL),
        visitor,
        newId: () => crypto.randomUUID(),
        now: () => Date.now(),
        adminToken: env.ASK_ADMIN_TOKEN,
        authorization: req.headers.get("Authorization"),
        verifyHuman: turnstile(env, ip),
        words: stub as unknown as WordsApi,
        feederExists: (feederCheck ??= siteFeederCheck(env.SITE_URL)),
      });
    } catch (e) {
      console.error("ask error", (e as Error).message);
      res = new Response(JSON.stringify({ status: "error", reason: "Ask Roshni is unavailable right now." }), {
        status: 503,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
    out.headers.set("Cache-Control", "no-store");
    return out;
  },
} satisfies ExportedHandler<Env>;
