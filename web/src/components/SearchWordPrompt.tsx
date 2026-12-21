"use client";
// One optional line under the pinned feeder on My feeder: the visitor may send the name their bill
// or area uses for it (DECISIONS.md 2026-12-21). The feeder is the pin; the word goes to the Ask
// Roshni Worker (Turnstile, caps, word check; worker/src/searchwords.ts) and the daily publish
// turns kept words into search aliases by fixed rules. Nothing else is asked or sent.
import { useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { ASK_URL } from "@/lib/ask/api";
import { SITE_KEY, turnstileToken, warmTurnstile } from "@/lib/ask/turnstile";

type Strings = Dictionary["searchWords"];
type Reply = { status?: string; reason?: string; word?: string };

const WORD = /^[\p{L}\p{M} .]{2,40}$/u;

export function SearchWordPrompt({ feederId, locale, t }: { feederId: string; locale: string; t: Strings }) {
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; ok: boolean } | null>(null);
  const human = useRef<HTMLDivElement>(null);
  if (!ASK_URL) return null;

  const errors = t.errors as Record<string, string>;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = word.replace(/\s+/g, " ").trim();
    if (!WORD.test(w)) {
      setNote({ text: w.length < 2 || w.length > 40 ? errors.length : errors.characters, ok: false });
      return;
    }
    setBusy(true);
    setNote(null);
    let reply: Reply;
    try {
      const token = human.current ? await turnstileToken(human.current, locale).catch(() => "") : null;
      const r = await fetch(`${ASK_URL}/v1/search-word`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feeder: feederId, word: w, ...(token !== null ? { turnstile: token } : {}) }),
      });
      reply = (await r.json()) as Reply;
    } catch {
      reply = {};
    }
    setBusy(false);
    if (reply.status === "accepted") {
      setNote({ text: fill(t.thanks, { word: reply.word ?? w }, locale), ok: true });
      setWord("");
    } else if (reply.status === "duplicate") setNote({ text: t.duplicate, ok: true });
    else setNote({ text: (reply.reason && errors[reply.reason]) || t.error, ok: false });
  };

  return (
    <aside className="rule pt-3 space-y-2" aria-label={t.label}>
      <form className="flex flex-wrap items-end gap-2" onSubmit={send}>
        <label className="grow min-w-0 space-y-1">
          <span className="block">{t.prompt}</span>
          <input
            type="text"
            name="search-word"
            className="field w-full"
            value={word}
            maxLength={40}
            autoComplete="off"
            placeholder={t.placeholder}
            onFocus={() => warmTurnstile()}
            onChange={(e) => setWord(e.target.value)}
            aria-describedby="search-word-note"
          />
        </label>
        <button type="submit" className="chip px-3 py-2" disabled={busy || !word.trim()}>
          {busy ? t.sending : t.send}
        </button>
      </form>
      {SITE_KEY && <div ref={human} />}
      <p id="search-word-note" className="text-sm text-muted max-w-prose">
        {t.note}
      </p>
      {note && (
        <p role="status" className="text-sm">
          {note.text}
        </p>
      )}
    </aside>
  );
}
