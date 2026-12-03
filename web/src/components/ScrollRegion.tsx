import type { ReactNode } from "react";

/** Horizontally scrollable wrapper for wide tables; focusable and labelled so keyboard users can
 *  scroll it (axe: scrollable-region-focusable). */
export function ScrollRegion({
  label,
  dir,
  tall,
  children,
}: {
  label: string;
  dir?: "ltr";
  /** Long tables scroll inside a capped height, header kept in view (globals.css .scroll-tall). */
  tall?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={tall ? "overflow-auto scroll-tall" : "overflow-x-auto"} role="region" aria-label={label} tabIndex={0} dir={dir}>
      {children}
    </div>
  );
}
