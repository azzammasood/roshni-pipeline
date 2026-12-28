/** A chart's or test's method, one tap away instead of on the page (owner, 2026-12-28). */
export function HowMeasured({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="text-sm">
      <summary className="link cursor-pointer w-fit">{label}</summary>
      <div className="mt-2 space-y-2 max-w-prose">{children}</div>
    </details>
  );
}
