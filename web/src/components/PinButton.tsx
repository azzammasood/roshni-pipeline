"use client";
import { setPin, usePin } from "@/lib/pin";

/**
 * Pin this feeder for the My feeder tab. Only a click pins: opening a feeder page (often a link
 * someone else shared) never changes the visitor's pin.
 */
export function PinButton({ feederId, pin, pinned }: { feederId: string; pin: string; pinned: string }) {
  const current = usePin();
  const on = current === feederId;
  return (
    <button
      type="button"
      onClick={() => setPin(on ? null : feederId)}
      className={`chip px-2 py-0.5 ${on ? "bg-wire text-[#14213d] border-[#14213d]" : "hover:bg-surface"}`}
    >
      {on ? pinned : pin}
    </button>
  );
}
