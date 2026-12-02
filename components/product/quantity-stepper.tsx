"use client";

import { cn } from "@/lib/utils";

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  max?: number;
  disabled?: boolean;
  size?: "md" | "sm";
  labels: { decrease: string; increase: string; quantity: string };
  className?: string;
};

/**
 * Uses plain − / + text (not Lucide) so icons center reliably on iOS Safari.
 * Buttons use `.quantity-stepper-btn` to opt out of the global 44px touch min-size.
 */
export function QuantityStepper({
  value,
  onChange,
  max,
  disabled,
  size = "md",
  labels,
  className,
}: QuantityStepperProps) {
  const upper = max && max > 0 ? max : 99;
  const clamp = (n: number) => Math.min(upper, Math.max(1, n));
  const isSm = size === "sm";

  const btn = cn(
    "quantity-stepper-btn m-0 flex h-full w-full appearance-none items-center justify-center border-0 bg-transparent p-0",
    "text-brand-black transition-colors hover:bg-gray-50 active:bg-gray-100",
    "disabled:pointer-events-none disabled:text-gray-300",
    isSm ? "text-base leading-none" : "text-lg leading-none"
  );

  return (
    <div
      className={cn(
        "grid items-stretch overflow-hidden border border-gray-300 bg-white",
        isSm
          ? "h-9 grid-cols-[2rem_minmax(1.75rem,1fr)_2rem]"
          : "h-12 grid-cols-[2.5rem_minmax(2rem,1fr)_2.5rem]",
        disabled && "opacity-50",
        className
      )}
      role="group"
      aria-label={labels.quantity}
    >
      <button
        type="button"
        className={btn}
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= 1}
        aria-label={labels.decrease}
      >
        <span aria-hidden className="block leading-none">
          −
        </span>
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        disabled={disabled}
        aria-label={labels.quantity}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
          onChange(Number.isNaN(n) ? 1 : clamp(n));
        }}
        onFocus={(e) => e.currentTarget.select()}
        className={cn(
          "m-0 box-border h-full w-full appearance-none border-0 border-x border-gray-200 bg-transparent p-0",
          "text-center font-medium tabular-nums leading-none text-brand-black outline-none",
          "focus-visible:bg-gray-50",
          isSm ? "text-xs" : "text-sm"
        )}
      />
      <button
        type="button"
        className={btn}
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || value >= upper}
        aria-label={labels.increase}
      >
        <span aria-hidden className="block leading-none">
          +
        </span>
      </button>
    </div>
  );
}
