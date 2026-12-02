"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ArrowUp, Square } from "lucide-react";
import { SHOP_AI_MAX_MESSAGE_CHARS } from "@/lib/shop-ai/config";
import type { ShopAiCopy } from "@/components/shop-ai/i18n";
import { cn } from "@/lib/utils";

const MAX_HEIGHT_PX = 132;

export type ShopAiComposerHandle = { focus: () => void };

export const ShopAiComposer = forwardRef<
  ShopAiComposerHandle,
  {
    copy: ShopAiCopy;
    isStreaming: boolean;
    contextLabel?: string | null;
    onSend: (text: string) => void;
    onStop: () => void;
  }
>(function ShopAiComposer({ copy, isStreaming, contextLabel, onSend, onStop }, ref) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({ focus: () => textareaRef.current?.focus() }), []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !isStreaming;
  const nearLimit = value.length > SHOP_AI_MAX_MESSAGE_CHARS * 0.8;

  const submit = () => {
    if (!canSend) return;
    onSend(value);
    setValue("");
  };

  return (
    <div className="border-t border-[#efebe5] bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4">
      {contextLabel ? (
        <p className="mb-1.5 truncate px-1 text-[11px] text-[#9a9186]">
          <span className="font-medium text-brand-champagne">{copy.context}:</span> {contextLabel}
        </p>
      ) : null}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-end gap-2 rounded-2xl border border-[#e6e0d8] bg-[#faf8f5] p-1.5 pl-3.5 transition-colors focus-within:border-[#cfc6ba] focus-within:bg-white"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={SHOP_AI_MAX_MESSAGE_CHARS}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={copy.placeholder}
          aria-label={copy.placeholder}
          className="max-h-[132px] min-h-[36px] flex-1 resize-none bg-transparent py-2 text-[16px] leading-snug text-[#211f1c] placeholder:text-[#a39a8e] focus:outline-none sm:text-[14px]"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={copy.stop}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d9d1c6] bg-white text-[#211f1c] transition-colors hover:bg-[#f3f0ec]"
          >
            <Square className="h-3 w-3 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label={copy.send}
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all",
              canSend
                ? "bg-[#211f1c] text-white hover:bg-black"
                : "bg-[#ebe6df] text-[#a39a8e]"
            )}
          >
            <ArrowUp className="h-4 w-4" strokeWidth={2} />
          </button>
        )}
      </form>
      <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
        <p className="text-[10.5px] leading-snug text-[#a39a8e]">{copy.disclaimer}</p>
        {nearLimit ? (
          <span className="shrink-0 text-[10.5px] tabular-nums text-[#a39a8e]">
            {value.length}/{SHOP_AI_MAX_MESSAGE_CHARS}
          </span>
        ) : null}
      </div>
    </div>
  );
});
