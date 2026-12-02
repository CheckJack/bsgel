import {
  GoogleGenerativeAI,
  type Content,
  type FunctionDeclaration,
  type GenerativeModel,
  type Part,
} from "@google/generative-ai";
import {
  getGeminiApiKey,
  getGeminiModelCandidates,
  isRetryableGeminiError,
  isUnavailableGeminiModelError,
} from "@/lib/admin-ai/config";
import { executeShopAiTool, toolStep, type ShopAiToolContext } from "@/lib/shop-ai/tools";
import type { ShopAiStep } from "@/lib/shop-ai/types";

const MAX_TOOL_ROUNDS = 5;

export type ShopAiTurn = { role: "user" | "assistant"; content: string };

export class ShopAiNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY is not set");
  }
}

type RoundResult = { text: string; calls: Part[] };

async function streamRound(
  model: GenerativeModel,
  contents: Content[],
  onToken: (text: string) => void,
  signal?: AbortSignal
): Promise<RoundResult & { emitted: boolean }> {
  const result = await model.generateContentStream({ contents }, { signal });
  let text = "";
  const calls: Part[] = [];
  let emitted = false;
  for await (const chunk of result.stream) {
    for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
      if (part.functionCall) calls.push(part);
      else if (part.text && !(part as { thought?: boolean }).thought) {
        text += part.text;
        emitted = true;
        onToken(part.text);
      }
    }
  }
  return { text, calls, emitted };
}

/**
 * Runs the tool loop, streaming text as it arrives. The model is chosen on the
 * first round (falling back across candidates while nothing has been shown)
 * and kept for the rest of the turn.
 */
export async function runShopAiAgent({
  systemInstruction,
  tools,
  history,
  message,
  toolContext,
  onToken,
  onStep,
  signal,
}: {
  systemInstruction: string;
  tools: FunctionDeclaration[];
  history: ShopAiTurn[];
  message: string;
  toolContext: ShopAiToolContext;
  onToken: (text: string) => void;
  onStep: (step: ShopAiStep) => void;
  signal?: AbortSignal;
}): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) throw new ShopAiNotConfiguredError();

  const genAI = new GoogleGenerativeAI(apiKey);
  const makeModel = (name: string) =>
    genAI.getGenerativeModel({
      model: name,
      systemInstruction,
      tools: [{ functionDeclarations: tools }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 1200 },
    });

  const contents: Content[] = [
    ...history.map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  let model: GenerativeModel | null = null;
  let replyText = "";

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    let outcome: RoundResult;

    if (!model) {
      let lastError: unknown;
      let picked: { model: GenerativeModel; outcome: RoundResult } | null = null;
      for (const name of getGeminiModelCandidates()) {
        const candidate = makeModel(name);
        try {
          picked = { model: candidate, outcome: await streamRound(candidate, contents, onToken, signal) };
          break;
        } catch (error) {
          if (signal?.aborted) throw error;
          lastError = error;
          if (isUnavailableGeminiModelError(error) || isRetryableGeminiError(error)) continue;
          throw error;
        }
      }
      if (!picked) throw lastError ?? new Error("No Gemini model available");
      model = picked.model;
      outcome = picked.outcome;
    } else {
      outcome = await streamRound(model, contents, onToken, signal);
    }

    replyText += outcome.text;
    if (!outcome.calls.length) return replyText;

    contents.push({
      role: "model",
      parts: [...(outcome.text ? [{ text: outcome.text }] : []), ...outcome.calls],
    });

    const responses: Part[] = outcome.calls.map((part) => {
      const call = part.functionCall!;
      onStep(toolStep(call.name));
      let response: Record<string, unknown>;
      try {
        response = executeShopAiTool(call.name, (call.args || {}) as Record<string, unknown>, toolContext);
      } catch (error) {
        console.error("[shop-ai] tool failed", call.name, error);
        response = { error: "Tool failed. Answer without it." };
      }
      return { functionResponse: { name: call.name, response } };
    });
    contents.push({ role: "user", parts: responses });
  }
  return replyText;
}
