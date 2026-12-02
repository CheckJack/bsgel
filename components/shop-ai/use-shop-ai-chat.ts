"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ShopAiIntent } from "@/lib/shop-ai/intents";
import type { ShopAiAccountBlock, ShopAiProductsBlock, ShopAiStep } from "@/lib/shop-ai/types";
import type { ShopAiViewAs } from "@/lib/shop-ai/profile";
import type { ShopAiErrorCode } from "@/components/shop-ai/i18n";

export type ShopAiBlock =
  | { type: "text"; text: string }
  | ({ type: "products" } & ShopAiProductsBlock)
  | ({ type: "account" } & ShopAiAccountBlock);

export type ShopAiMessage = {
  id: string;
  role: "user" | "assistant";
  /** Ordered content: text and product cards interleave as the model produced them. */
  blocks: ShopAiBlock[];
  status: "streaming" | "done" | "stopped" | "error";
  step?: ShopAiStep | null;
  errorCode?: ShopAiErrorCode;
  intent?: ShopAiIntent | null;
};

const STORAGE_VERSION = "v2";
const MAX_STORED_MESSAGES = 40;

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function messageText(message: ShopAiMessage): string {
  return message.blocks
    .filter((b): b is Extract<ShopAiBlock, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}

/** What the model sees from past turns: the text plus which products were shown. */
function historyContent(message: ShopAiMessage): string {
  const text = messageText(message);
  const shown = message.blocks.flatMap((b) =>
    b.type === "products" ? b.items.map((p) => `${p.name} (slug: ${p.slug})`) : []
  );
  const notes = [
    message.blocks.some((b) => b.type === "account") ? "[Account status card shown]" : "",
    shown.length ? `[Products shown: ${shown.join("; ")}]` : "",
  ].filter(Boolean);
  return [text, ...notes].join("\n\n").trim();
}

function loadStored(key: string): ShopAiMessage[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ShopAiMessage[];
    if (!Array.isArray(parsed)) return [];
    // A reload mid-stream leaves a half answer; mark it as stopped.
    return parsed.map((m) =>
      m.status === "streaming" ? { ...m, status: "stopped", step: null } : m
    );
  } catch {
    return [];
  }
}

function currentPage() {
  const title = document.title.replace(/\s*\|\s*Bio Sculpture\s*$/i, "").trim();
  return { path: window.location.pathname, title: title.slice(0, 200) || undefined };
}

export function useShopAiChat({
  storageKey,
  language,
  viewAs,
}: {
  storageKey: string;
  language: "en" | "pt";
  viewAs?: ShopAiViewAs | null;
}) {
  const key = `${storageKey}:${STORAGE_VERSION}`;
  const [messages, setMessages] = useState<ShopAiMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const messagesRef = useRef<ShopAiMessage[]>([]);
  messagesRef.current = messages;

  useEffect(() => {
    setMessages(loadStored(key));
  }, [key]);

  useEffect(() => {
    if (isStreaming) return;
    try {
      if (messages.length) {
        localStorage.setItem(key, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)));
      } else {
        localStorage.removeItem(key);
      }
    } catch {
      // Storage full or blocked — history just won't persist.
    }
  }, [messages, isStreaming, key]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const update = useCallback((id: string, fn: (m: ShopAiMessage) => ShopAiMessage) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)));
  }, []);

  const streamReply = useCallback(
    async (userText: string, intent: ShopAiIntent | null, prior: ShopAiMessage[]) => {
      const assistantId = makeId();
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", blocks: [], status: "streaming", step: null, intent },
      ]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const history = prior
        .filter((m) => m.status !== "error")
        .map((m) => ({ role: m.role, content: historyContent(m) }))
        .filter((m) => m.content);

      const finish = (patch: Partial<ShopAiMessage>) =>
        update(assistantId, (m) => ({ ...m, step: null, ...patch }));

      try {
        const res = await fetch("/api/shop-ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: userText,
            history,
            language,
            intent,
            page: currentPage(),
            viewAs: viewAs ?? null,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          let errorCode: ShopAiErrorCode = "failed";
          if (res.status === 429) {
            const body = await res.json().catch(() => null);
            errorCode = body?.error === "daily_limit" ? "daily_limit" : "rate_limited";
          }
          finish({ status: "error", errorCode });
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finished = false;

        while (!finished) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let sep = buffer.indexOf("\n\n");
          while (sep !== -1) {
            const raw = buffer.slice(0, sep);
            buffer = buffer.slice(sep + 2);
            sep = buffer.indexOf("\n\n");

            const event = /^event: (.+)$/m.exec(raw)?.[1];
            const dataLine = /^data: (.*)$/m.exec(raw)?.[1];
            const data = dataLine ? JSON.parse(dataLine) : {};

            if (event === "token") {
              const text: string = data.text || "";
              update(assistantId, (m) => {
                const last = m.blocks[m.blocks.length - 1];
                const blocks =
                  last?.type === "text"
                    ? [...m.blocks.slice(0, -1), { type: "text" as const, text: last.text + text }]
                    : [...m.blocks, { type: "text" as const, text }];
                return { ...m, blocks, step: null };
              });
            } else if (event === "step") {
              update(assistantId, (m) => ({ ...m, step: data.step as ShopAiStep }));
            } else if (event === "products") {
              update(assistantId, (m) => ({
                ...m,
                blocks: [...m.blocks, { type: "products", ...(data as ShopAiProductsBlock) }],
              }));
            } else if (event === "account") {
              update(assistantId, (m) => ({
                ...m,
                blocks: [...m.blocks, { type: "account", ...(data as ShopAiAccountBlock) }],
              }));
            } else if (event === "done") {
              finish({ status: "done" });
              finished = true;
            } else if (event === "error") {
              finish({ status: "error", errorCode: (data.code as ShopAiErrorCode) || "failed" });
              finished = true;
            }
          }
        }

        if (!finished) finish({ status: "error", errorCode: "network" });
      } catch {
        finish(
          controller.signal.aborted
            ? { status: "stopped" }
            : { status: "error", errorCode: "network" }
        );
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [language, viewAs, update]
  );

  const send = useCallback(
    (text: string, intent: ShopAiIntent | null = null) => {
      const trimmed = text.trim();
      if (!trimmed || abortRef.current) return;
      const prior = messagesRef.current;
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: "user",
          blocks: [{ type: "text", text: trimmed }],
          status: "done",
          intent,
        },
      ]);
      void streamReply(trimmed, intent, prior);
    },
    [streamReply]
  );

  /** Re-asks the last user message, dropping the failed answer. */
  const retry = useCallback(() => {
    if (abortRef.current) return;
    const list = messagesRef.current;
    const lastUserIndex = list.map((m) => m.role).lastIndexOf("user");
    if (lastUserIndex === -1) return;
    const lastUser = list[lastUserIndex]!;
    setMessages(list.slice(0, lastUserIndex + 1));
    void streamReply(messageText(lastUser), lastUser.intent ?? null, list.slice(0, lastUserIndex));
  }, [streamReply]);

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
  }, []);

  return { messages, isStreaming, send, retry, stop, reset };
}
