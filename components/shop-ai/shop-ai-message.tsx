"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { messageText, type ShopAiMessage } from "@/components/shop-ai/use-shop-ai-chat";
import type { ShopAiCopy } from "@/components/shop-ai/i18n";
import { ShopAiMarkdown } from "@/components/shop-ai/shop-ai-markdown";
import { ShopAiMark } from "@/components/shop-ai/shop-ai-mark";
import { ShopAiProducts } from "@/components/shop-ai/shop-ai-products";
import { ShopAiAccount } from "@/components/shop-ai/shop-ai-account";

function Working({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 py-1" role="status">
      <span className="inline-flex items-center gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-champagne/70 [animation-duration:1.2s]"
            style={{ animationDelay: `${i * 0.15}s` }}
          />
        ))}
      </span>
      <span className="text-[12px] text-[#8a8175]">{label}</span>
    </span>
  );
}

export function ShopAiMessageItem({
  message,
  copy,
  language,
  isLast,
  onRetry,
  onNavigate,
}: {
  message: ShopAiMessage;
  copy: ShopAiCopy;
  language: "en" | "pt";
  isLast: boolean;
  onRetry: () => void;
  onNavigate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const text = messageText(message);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#211f1c] px-3.5 py-2 text-[14px] leading-relaxed text-white">
          {text}
        </p>
      </div>
    );
  }

  const streaming = message.status === "streaming";
  const lastBlock = message.blocks[message.blocks.length - 1];
  // Show a status line while a tool runs, or before anything has arrived.
  const showWorking = streaming && (!!message.step || message.blocks.length === 0);
  const workingLabel = message.step ? `${copy.steps[message.step]}…` : copy.thinking;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked; nothing to do.
    }
  };

  return (
    <div className="group flex gap-2.5">
      <ShopAiMark size="sm" className="mt-0.5" />
      <div className="min-w-0 flex-1">
        {message.blocks.map((block, i) =>
          block.type === "text" ? (
            block.text.trim() ? (
              <div
                key={i}
                className={streaming && block === lastBlock && !message.step ? "shop-ai-streaming" : undefined}
              >
                <ShopAiMarkdown content={block.text} onNavigate={onNavigate} />
              </div>
            ) : null
          ) : block.type === "account" ? (
            <ShopAiAccount key={i} block={block} copy={copy} language={language} onNavigate={onNavigate} />
          ) : (
            <ShopAiProducts key={i} block={block} copy={copy} onNavigate={onNavigate} />
          )
        )}

        {showWorking ? <Working label={workingLabel} /> : null}

        {message.status === "error" ? (
          <div className="mt-1 rounded-xl border border-red-200/70 bg-red-50/60 px-3 py-2.5 text-[13px] text-red-800">
            <p>{copy.errors[message.errorCode || "failed"]}</p>
            {isLast ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-red-900 underline-offset-2 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                {copy.retry}
              </button>
            ) : null}
          </div>
        ) : null}

        {message.status === "stopped" ? (
          <p className="mt-1 text-[11px] uppercase tracking-wide text-brand-champagne">{copy.stopped}</p>
        ) : null}

        {message.status === "done" && text ? (
          <div className="mt-1 flex h-6 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-brand-champagne transition-colors hover:bg-[#f3f0ec] hover:text-[#211f1c]"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? copy.copied : copy.copy}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
