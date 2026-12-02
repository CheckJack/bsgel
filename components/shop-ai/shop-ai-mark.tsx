import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** The assistant's avatar, used in the header, launcher and next to replies. */
export function ShopAiMark({ size = "md", className }: { size?: "sm" | "md"; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[#211f1c] text-brand-sweet-bianca",
        size === "sm" ? "h-6 w-6" : "h-9 w-9",
        className
      )}
    >
      <Sparkles className={size === "sm" ? "h-3 w-3" : "h-4 w-4"} strokeWidth={1.75} />
    </span>
  );
}
