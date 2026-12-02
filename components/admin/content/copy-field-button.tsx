"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

type CopyFieldButtonProps = {
  value: string;
  label: string;
  /** When false, button is disabled (e.g. empty field). */
  enabled?: boolean;
  className?: string;
  copiedLabel?: string;
  emptyHint?: string;
  failHint?: string;
};

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Compact copy control for editor text fields (not inside the phone preview). */
export function CopyFieldButton({
  value,
  label,
  enabled = true,
  className,
  copiedLabel = "Copied",
  emptyHint,
  failHint = "Could not copy",
}: CopyFieldButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canCopy = enabled && value.length > 0;

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const flash = (next: "copied" | "error") => {
    if (timer.current) clearTimeout(timer.current);
    setState(next);
    timer.current = setTimeout(() => setState("idle"), 1600);
  };

  const onClick = async () => {
    if (!canCopy) return;
    const ok = await writeClipboard(value);
    flash(ok ? "copied" : "error");
  };

  const title =
    state === "copied"
      ? copiedLabel
      : state === "error"
        ? failHint
        : !canCopy
          ? emptyHint || label
          : label;

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={!canCopy}
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-transparent text-brand-champagne transition-colors hover:border-brand-champagne/30 hover:bg-[#f7f5f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-900 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-white/10",
        state === "copied" && "text-[#2F6F5E]",
        state === "error" && "text-red-700",
        className
      )}
    >
      {state === "copied" ? (
        <Check className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
      <span className="sr-only" aria-live="polite">
        {state === "copied" ? copiedLabel : state === "error" ? failHint : ""}
      </span>
    </button>
  );
}
