// A feeder's day as a power line strung between two towers: taut wire where the schedule has
// power, slack dashed wire over a yellow wash for each scheduled-dark window, and an optional red
// "now" marker. Time runs left to right in both directions (time axis, not text); the caller lists
// the windows as text next to it. Axis labels follow the viewer's 24/12-hour clock.
// With `tip`, each window can be hovered or focused: it lights up and its times show above it
// (owner, 2026-12-10: "the chart is not interactive"); `active` lights one from outside (the list).
"use client";
import { useState } from "react";
import { HourLabel } from "@/components/Clock";
import { armTips, Tower } from "@/components/Pylon";

const BASE = 86;
const TOWER_H = 62;

/** Compact strips (one per IESCO level) are wider for the same height, so they stack tightly. */
function geometry(compact?: boolean) {
  const W = compact ? 1100 : 640;
  const left = armTips(22, BASE, TOWER_H).right;
  const right = armTips(W - 22, BASE, TOWER_H).left;
  return { W, Y: left.y, X: (m: number) => left.x + (m / 1440) * (right.x - left.x) };
}

/** Split windows that cross midnight; returns sorted [start, end, window index] pieces. */
function pieces(windows: { start: number; end: number }[]) {
  return windows
    .flatMap((w, i) => (w.end > w.start ? [[w.start, w.end, i]] : [[w.start, 1440, i], [0, w.end, i]]))
    .filter(([a, b]) => b > a)
    .sort((p, q) => p[0] - q[0]);
}

export function PowerLine({
  windows,
  now,
  label,
  compact,
  tip,
  active = null,
  onActive,
}: {
  windows: { start: number; end: number }[];
  now?: number | null;
  label: string;
  compact?: boolean;
  /** Text for window i ("16:00–17:00, scheduled dark"): makes each window hoverable/focusable. */
  tip?: (i: number) => string;
  /** The window lit from outside (the list next to the chart). */
  active?: number | null;
  onActive?: (i: number | null) => void;
}) {
  const { W, Y, X } = geometry(compact);
  const dark = pieces(windows);
  const [hover, setHover] = useState<number | null>(null);
  const lit = hover ?? active;
  const set = (i: number | null) => {
    setHover(i);
    onActive?.(i);
  };
  const litPieces = lit === null ? [] : dark.filter((p) => p[2] === lit);
  const tipAt = litPieces.length ? (X(litPieces[0][0]) + X(litPieces[0][1])) / 2 / W : null;
  const taut: [number, number][] = [];
  let cursor = 0;
  for (const [a, b] of dark) {
    if (a > cursor) taut.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (cursor < 1440) taut.push([cursor, 1440]);
  const height = compact ? 92 : 94;
  return (
    <figure dir="ltr" className="m-0 relative">
      {tip && lit !== null && tipAt !== null && (
        <p
          className="strip-tip"
          style={{
            left: `${tipAt * 100}%`,
            transform: `translateX(${tipAt < 0.15 ? "0" : tipAt > 0.85 ? "-100%" : "-50%"})`,
          }}
          aria-hidden="true"
        >
          {tip(lit)}
        </p>
      )}
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role={tip ? "group" : "img"} aria-label={label}>
        {dark.map(([a, b, i]) => (
          <g
            key={`w${a}`}
            className={`text-wire${tip ? " strip-window" : ""}${lit === i ? " is-lit" : ""}`}
            {...(tip
              ? {
                  tabIndex: 0,
                  role: "img",
                  "aria-label": tip(i),
                  onPointerEnter: () => set(i),
                  onPointerLeave: () => set(null),
                  onFocus: () => set(i),
                  onBlur: () => set(null),
                }
              : {})}
          >
            <rect x={X(a)} y={6} width={X(b) - X(a)} height={BASE - 10} className="wash" />
            <line x1={X(a)} x2={X(b)} y1={6} y2={6} stroke="currentColor" strokeWidth={4} />
          </g>
        ))}
        {[0, 6, 12, 18, 24].map((h) => (
          <line key={h} x1={X(h * 60)} x2={X(h * 60)} y1={BASE - 4} y2={BASE + 2} className="stroke-muted" />
        ))}
        {taut.map(([a, b]) => (
          <line key={`t${a}`} x1={X(a)} x2={X(b)} y1={Y} y2={Y} className="stroke-ink" strokeWidth={2.5} />
        ))}
        {dark.map(([a, b]) => {
          const sag = Math.min(22, (X(b) - X(a)) * 0.25 + 4);
          return (
            <path
              key={`s${a}`}
              d={`M${X(a)} ${Y}Q${(X(a) + X(b)) / 2} ${Y + sag * 2} ${X(b)} ${Y}`}
              fill="none"
              className="stroke-muted"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          );
        })}
        <Tower x={22} base={BASE} h={TOWER_H} className="stroke-ink" width={1.4} />
        <Tower x={W - 22} base={BASE} h={TOWER_H} className="stroke-ink" width={1.4} />
        {now != null && (
          <g className="stroke-signal">
            <line x1={X(now)} x2={X(now)} y1={2} y2={BASE} strokeWidth={2} />
            <circle cx={X(now)} cy={Y} r={4.5} className="fill-signal" />
          </g>
        )}
      </svg>
      {!compact && <HourAxis />}
    </figure>
  );
}

/** Hour labels aligned with a strip's time scale (`wide` for compact strips). HTML text, so it
 *  stays readable however far the strips are scaled down. */
export function HourAxis({ wide = false }: { wide?: boolean }) {
  const { W, X } = geometry(wide);
  return (
    <div aria-hidden="true" dir="ltr" className="relative h-5 font-mono text-xs text-muted">
      {[0, 6, 12, 18, 24].map((h) => (
        <span key={h} className="absolute -translate-x-1/2" style={{ left: `${(X(h * 60) / W) * 100}%` }}>
          <HourLabel hour={h} />
        </span>
      ))}
    </div>
  );
}
