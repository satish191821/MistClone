import type { ModelUsage } from "../types";

type Model = ModelUsage["model"];
type JsonSchema = Record<string, unknown>;
type Request = { model: Model; input: string; instructions: string; schema?: JsonSchema; maxOutputTokens: number };

const rates = {
  "gpt-6-luna": { input: 0.10, cacheRead: 0.01, cacheWrite: 0.125, output: 0.50 },
  "gpt-6.2-sol": { input: 2.00, cacheRead: 0.10, cacheWrite: 2.50, output: 10.00 },
};

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function tokenCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readUsage(model: Model, value: unknown): ModelUsage | null {
  const usage = object(value);
  const inputTokens = usage?.input_tokens;
  const outputTokens = usage?.output_tokens;
  const details = object(usage?.input_tokens_details);
  const cachedInputTokens = details?.cached_tokens ?? 0;
  const cacheWriteTokens = details?.cache_write_tokens ?? 0;
  if (!tokenCount(inputTokens) || !tokenCount(outputTokens) || !tokenCount(cachedInputTokens)
      || !tokenCount(cacheWriteTokens) || cachedInputTokens + cacheWriteTokens > inputTokens) return null;
  const rate = rates[model];
  const costUsd = ((inputTokens - cachedInputTokens - cacheWriteTokens) * rate.input
    + cachedInputTokens * rate.cacheRead + cacheWriteTokens * rate.cacheWrite + outputTokens * rate.output) / 1_000_000;
  return { model, inputTokens, cachedInputTokens, cacheWriteTokens, outputTokens, costUsd };
}

async function readResponse(reply: Response, signal: AbortSignal) {
  const reader = reply.body?.getReader();
  if (!reader) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) return object(JSON.parse(Buffer.concat(chunks, size).toString("utf8")));
      size += value.byteLength;
      if (size > 128 * 1024) return undefined;
      chunks.push(value);
    }
  } catch {
    return undefined;
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
    reader.releaseLock();
  }
}

// Keep credentials at the transport boundary. A missing response may still have incurred usage.
export async function callOpenAI(apiKey: string, options: Request, signal: AbortSignal, request = fetch) {
  if (!apiKey || Buffer.byteLength(options.input, "utf8") > 16_384 || Buffer.byteLength(options.instructions, "utf8") > 8192
      || !Number.isInteger(options.maxOutputTokens) || options.maxOutputTokens < 16 || options.maxOutputTokens > 700) {
    throw new Error("Invalid model request.");
  }
  let reply: Response;
  try {
    reply = await request("https://api.openai.com/v1/responses", {
      method: "POST", signal, cache: "no-store", redirect: "error",
      headers: { authorization: "Bearer " + apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        model: options.model, input: options.input, instructions: options.instructions, store: false,
        service_tier: "default", max_output_tokens: options.maxOutputTokens, truncation: "disabled",
        reasoning: { effort: options.model === "gpt-6-luna" ? "none" : "low" },
        text: { verbosity: "low", ...(options.schema && {
          format: { type: "json_schema", name: "mistclone_response", strict: true, schema: options.schema },
        }) },
      }),
    });
  } catch {
    return { status: null, answer: null, usage: null };
  }
  if (!reply.ok) {
    void reply.body?.cancel().catch(() => undefined);
    return { status: reply.status, answer: null, usage: null };
  }

  const data = await readResponse(reply, signal);
  const usage = readUsage(options.model, data?.usage);
  const messages = data?.status === "completed" && Array.isArray(data.output)
    ? data.output.map(object).filter(item => item?.type === "message" && item.role === "assistant") : [];
  const parts = messages.length === 1 && Array.isArray(messages[0]?.content) ? messages[0].content.map(object) : [];
  const text = parts.length === 1 && parts[0]?.type === "output_text" ? parts[0].text : null;
  let answer: unknown = null;
  if (typeof text === "string" && Buffer.byteLength(text, "utf8") <= 8192) {
    try {
      answer = options.schema ? JSON.parse(text) : text;
    } catch {
      // Malformed structured output cannot be used. Keep its reported usage.
    }
  }
  return { status: reply.status, answer, usage };
}
