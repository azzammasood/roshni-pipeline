"use client";
// Pipeline health bar charts (app/[lang]/health): hover, tap or drag across a chart to read one
// bar's date and numbers in the line under it. The table under each chart still carries every
// number for keyboard and screen-reader users, so the chart itself stays a labelled image.
import { useState } from "react";

export type Bar = { value: number; part?: number; failed: boolean; tip: string };

/** Bars scaled to the largest value; `part` is drawn darker inside its bar; a failed bar is red
 *  and carries a cross, so the state never depends on colour alone. */
export function HealthBars({ bars, label, hint }: { bars: Bar[]; label: string; hint: string }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 600;
  const H = 120;
  const gap = 2;
  const max = Math.max(1, ...bars.map((b) => b.value));
  const w = W / bars.length;
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - r.left) / r.width) * bars.length);
    setActive(Math.min(bars.length - 1, Math.max(0, i)));
  };
  return (
    <figure className="m-0 space-y-1" dir="ltr">
      <svg
        viewBox={`0 0 ${W} ${H + 14}`}
        className="w-full h-36 cursor-crosshair touch-pan-y"
        role="img"
        aria-label={label}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        <line x1={0} x2={W} y1={H} y2={H} className="stroke-line" strokeWidth={1} />
        {bars.map((b, i) => {
          const x = i * w + gap / 2;
          const h = Math.max(2, (b.value / max) * (H - 4));
          const ph = b.part ? Math.max(1, (b.part / max) * (H - 4)) : 0;
          const on = i === active;
          return (
            <g key={i} opacity={active === null || on ? 1 : 0.55}>
              {on && <rect x={i * w} y={0} width={w} height={H} className="fill-line opacity-40" />}
              <rect x={x} y={H - h} width={Math.max(1, w - gap)} height={h} className={b.failed ? "fill-signal" : "fill-accent opacity-40"} />
              {ph > 0 && <rect x={x} y={H - ph} width={Math.max(1, w - gap)} height={ph} className="fill-accent" />}
              {b.failed && (
                <text x={x + (w - gap) / 2} y={H + 11} textAnchor="middle" className="fill-signal" fontSize={10}>
                  ×
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption aria-live="polite" className="text-sm font-mono tabular-nums min-h-[1.5em]" dir="auto">
        {active === null ? <span className="text-muted">{hint}</span> : bars[active].tip}
      </figcaption>
    </figure>
  );
}
