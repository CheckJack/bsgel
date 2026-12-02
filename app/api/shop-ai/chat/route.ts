import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, requireShopAi } from "@/lib/shop-ai/auth";
import {
  SHOP_AI_MAX_HISTORY_CHARS,
  SHOP_AI_MAX_HISTORY_MESSAGES,
  SHOP_AI_MAX_MESSAGE_CHARS,
} from "@/lib/shop-ai/config";
import { checkShopAiRateLimit } from "@/lib/shop-ai/rate-limit";
import { buildShopAiSystemPrompt, type ShopAiViewingProduct } from "@/lib/shop-ai/prompt";
import { SHOP_AI_INTENTS } from "@/lib/shop-ai/intents";
import { findCatalogueProduct, getCatalogue, type Catalogue } from "@/lib/shop-ai/catalogue";
import { canPurchase, productTier, type ShopperAccess } from "@/lib/shop-ai/catalogue/access";
import { resolveShopperProfile, shopAiViewAsSchema } from "@/lib/shop-ai/profile";
import { buildShopAiToolDeclarations, fallbackCards, type ShopAiToolContext } from "@/lib/shop-ai/tools";
import { ShopAiNotConfiguredError, runShopAiAgent, type ShopAiTurn } from "@/lib/shop-ai/agent";
import { isRetryableGeminiError } from "@/lib/admin-ai/config";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(SHOP_AI_MAX_MESSAGE_CHARS),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      })
    )
    .max(60)
    .default([]),
  language: z.enum(["en", "pt"]).default("pt"),
  intent: z.enum(SHOP_AI_INTENTS).nullish(),
  page: z
    .object({
      path: z.string().max(300),
      title: z.string().max(200).optional(),
    })
    .nullish(),
  /** Admin-only preview of another shopper type; ignored for everyone else. */
  viewAs: shopAiViewAsSchema.nullish(),
});

/** Keep the most recent turns that fit the budget, starting on a user turn. */
function trimHistory(history: ShopAiTurn[]): ShopAiTurn[] {
  const recent = history.filter((t) => t.content.trim()).slice(-SHOP_AI_MAX_HISTORY_MESSAGES);
  const kept: ShopAiTurn[] = [];
  let chars = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    chars += recent[i]!.content.length;
    if (chars > SHOP_AI_MAX_HISTORY_CHARS) break;
    kept.unshift(recent[i]!);
  }
  while (kept[0]?.role === "assistant") kept.shift();
  return kept;
}

function viewingProductFor(
  path: string | undefined,
  catalogue: Catalogue,
  access: ShopperAccess
): ShopAiViewingProduct | null {
  const match = path ? /^\/products\/([^/?#]+)\/?$/.exec(path) : null;
  if (!match) return null;
  const product = findCatalogueProduct(catalogue, match[1]!);
  if (!product) return null;
  return {
    name: product.name,
    slug: product.slug,
    category: product.categoryName,
    priceEur: product.price,
    tier: productTier(product, catalogue),
    userCanBuy: canPurchase(product, access),
    summary: product.description.slice(0, 240),
  };
}

export async function POST(req: Request) {
  const { error, viewer } = await requireShopAi();
  if (error) return error;

  const limit = viewer.signedIn
    ? checkShopAiRateLimit(`user:${viewer.userId}`, "user")
    : checkShopAiRateLimit(`ip:${clientIp(req)}`, "guest");
  if (!limit.ok) {
    return NextResponse.json(
      { error: limit.reason, retryAfterSec: limit.retryAfterSec },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }
  const { message, history, language, intent, page, viewAs } = parsed.data;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (req.signal.aborted) return;
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const catalogue = await getCatalogue();
        const profile = await resolveShopperProfile({ viewer, viewAs, catalogue, language });
        const turns = trimHistory(history);
        const toolContext: ShopAiToolContext = {
          catalogue,
          profile,
          onProducts: (block) => send("products", block),
          onAccount: (block) => send("account", block),
          seen: new Map(),
          productsShown: false,
          accountShown: false,
        };

        const reply = await runShopAiAgent({
          systemInstruction: buildShopAiSystemPrompt({
            language,
            firstName: profile.firstName,
            accountState: profile.state,
            pagePath: page?.path,
            pageTitle: page?.title,
            viewingProduct: viewingProductFor(page?.path, catalogue, profile.access),
            intent: intent ?? null,
            isFirstTurn: turns.length === 0,
          }),
          tools: buildShopAiToolDeclarations(catalogue),
          history: turns,
          message,
          toolContext,
          onToken: (text) => send("token", { text }),
          onStep: (step) => send("step", { step }),
          signal: req.signal,
        });
        const fallback = fallbackCards(reply, toolContext);
        if (fallback) send("products", fallback);
        send("done", {});
      } catch (e) {
        if (req.signal.aborted) return;
        const code =
          e instanceof ShopAiNotConfiguredError
            ? "not_configured"
            : isRetryableGeminiError(e)
              ? "busy"
              : "failed";
        if (code === "failed") console.error("[shop-ai] chat failed", e);
        send("error", { code });
      } finally {
        try {
          controller.close();
        } catch {
          // Client disconnected; stream already closed.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
