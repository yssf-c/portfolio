import { isIP } from "node:net";
import { NextResponse, after } from "next/server";
import { SeverityNumber } from "@opentelemetry/api-logs";
import { loggerProvider } from "@/instrumentation";
import { citedIds } from "@/lib/citations";
import { buildGuidePrompt } from "@/lib/guide-knowledge";
import { getSiteKnowledge, pagesOrigin } from "@/lib/site-knowledge";

// --- PostHog Logger ---
const logger = loggerProvider.getLogger("ai-chat-api");

// --- Configuration ---
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
// Covers the whole upstream call, streamed body included. A capped answer
// streams in well under this; past it the request is hung, not slow.
const OPENROUTER_TIMEOUT_MS = 60_000;

// Default model - can be easily switched for cost/speed tradeoffs. Chosen in
// October 2026 over GPT-6 Luna and Claude Haiku 5.5 on a small eval of site
// questions: all accurate, this one the fastest with the most natural links.
const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash";

// --- Validate Environment Variables ---
if (!process.env.OPENROUTER_API_KEY && process.env.NODE_ENV !== "test") {
  console.warn("Missing OPENROUTER_API_KEY - API will fail");
}

// --- Abuse limits ---
// Only models with known pricing may be requested by the client; anything
// else silently falls back to the default so the endpoint can't be used to
// run arbitrary (expensive) models on our OpenRouter key.
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 20;
const MAX_HISTORY_CONTENT_LENGTH = 4000;
// The whole history, not just each message, so a long conversation can't
// make every question pay for tens of thousands of prompt tokens.
const MAX_HISTORY_TOTAL_CHARS = 12_000;
// Far above any real conversation, yet small to parse. Kept generous because
// the client resends its history: an oversized old turn must not lock a
// visitor out (the server trims history to its budget anyway).
const MAX_BODY_BYTES = 256 * 1024;
// Answers stay short; the headroom is for the citation links and the odd list.
const MAX_ANSWER_TOKENS = 750;
// Answers come straight from the sources in the prompt, so thinking first
// only adds latency. Every model in MODEL_PRICING accepts this.
const REASONING = { effort: "none" };

// Browsers may only call this from the site itself. Non-browser clients can
// forge these headers, so this keeps other sites from embedding the guide;
// the rate limit below is what bounds everyone else.
const SITE_HOSTS = new Set(["youssefchouay.com", "www.youssefchouay.com"]);

function isAllowedOrigin(req: Request): boolean {
  if (req.headers.get("sec-fetch-site")?.trim().toLowerCase() === "cross-site") {
    return false;
  }
  const origin = req.headers.get("origin");
  if (!origin) return true;

  let host: string;
  try {
    host = new URL(origin).host.toLowerCase();
  } catch {
    return false; // includes the opaque "null" origin
  }
  if (SITE_HOSTS.has(host)) return true;

  const ownHosts = [
    new URL(req.url).host,
    req.headers.get("x-forwarded-host"),
    req.headers.get("host"),
  ];
  return ownHosts.some(
    (own) => own?.split(",")[0].trim().toLowerCase() === host
  );
}

// Per-IP rate limit. With an Upstash Redis database configured (directly or
// through the Vercel marketplace), every serverless instance shares one fixed-
// window counter per IP. Without one, or if Redis can't be reached, each
// instance falls back to its own in-memory sliding window: best effort only.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
// Least recently seen clients are evicted past this, so the map stays small.
const MAX_RATE_LIMIT_BUCKETS = 5_000;
const rateLimitBuckets = new Map<string, number[]>();

// Only a well-formed IP may become a key; IPv6 clients are counted per /64,
// the block one subscriber usually gets, so rotating addresses doesn't help.
function rateLimitKey(raw: string | null | undefined): string | null {
  const value = raw?.trim().toLowerCase();
  if (!value || value.length > 45) return null;
  const version = isIP(value);
  if (version === 4) return value;
  if (version !== 6) return null;

  if (value.startsWith("::ffff:") && isIP(value.slice(7)) === 4) {
    return value.slice(7);
  }
  const [head, tail] = value.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const groups =
    tail === undefined
      ? headGroups
      : [
          ...headGroups,
          ...Array(Math.max(0, 8 - headGroups.length - tailGroups.length)).fill("0"),
          ...tailGroups,
        ];
  const prefix = groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
  return `${prefix}::/64`;
}

function lastListEntry(value: string | null): string | null {
  const parts = value?.split(",").map((part) => part.trim()).filter(Boolean);
  return parts?.length ? parts[parts.length - 1] : null;
}

function getClientKey(req: Request): string {
  // Vercel sets x-vercel-forwarded-for and x-real-ip itself; elsewhere a
  // client could send them. The rightmost X-Forwarded-For entry is the one
  // the nearest proxy appended; the leftmost is whatever the client sent.
  const candidates = process.env.VERCEL
    ? [
        lastListEntry(req.headers.get("x-vercel-forwarded-for")),
        req.headers.get("x-real-ip"),
        lastListEntry(req.headers.get("x-forwarded-for")),
      ]
    : [lastListEntry(req.headers.get("x-forwarded-for"))];
  for (const candidate of candidates) {
    const key = rateLimitKey(candidate);
    if (key) return key;
  }
  return "unknown";
}

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

async function isRateLimited(clientKey: string): Promise<boolean> {
  const redis = getRedisConfig();
  if (redis) {
    try {
      const windowSeconds = RATE_LIMIT_WINDOW_MS / 1000;
      const window = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
      const key = `ask-rate:${clientKey}:${window}`;
      const res = await fetch(`${redis.url}/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${redis.token}` },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, windowSeconds * 2],
        ]),
        cache: "no-store",
        signal: AbortSignal.timeout(1500),
      });
      if (res.ok) {
        const [incr] = (await res.json()) as { result?: number }[];
        if (typeof incr?.result === "number") {
          return incr.result > RATE_LIMIT_MAX_REQUESTS;
        }
      }
    } catch {
      // Fall through to the per-instance limiter.
    }
  }
  return isRateLimitedLocally(clientKey);
}

function isRateLimitedLocally(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateLimitBuckets.get(clientKey) ?? []).filter(
    (t) => t > windowStart
  );
  const limited = timestamps.length >= RATE_LIMIT_MAX_REQUESTS;
  if (!limited) timestamps.push(now);

  // Re-inserting moves the key to the end, so the first key is always the
  // least recently seen one.
  rateLimitBuckets.delete(clientKey);
  rateLimitBuckets.set(clientKey, timestamps);
  while (rateLimitBuckets.size > MAX_RATE_LIMIT_BUCKETS) {
    const oldest = rateLimitBuckets.keys().next().value;
    if (oldest === undefined) break;
    rateLimitBuckets.delete(oldest);
  }
  return limited;
}

// --- Request body ---
type BodyResult =
  | { ok: true; value: unknown }
  | { ok: false; status: 400 | 413; error: string };

async function readJsonBody(req: Request): Promise<BodyResult> {
  const tooLarge = { ok: false, status: 413, error: "Request body too large" } as const;
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) return tooLarge;
  if (!req.body) return { ok: false, status: 400, error: "Missing JSON body" };

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return tooLarge;
    }
    chunks.push(value);
  }
  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { ok: false, status: 400, error: "Invalid JSON body" };
  }
}

// --- Telemetry ---
// Logs are exported after the response is sent, without delaying it. The
// wait is capped so a stream that never settles can't hold the instance.
function flushLogsAfterResponse(waitFor?: Promise<unknown>) {
  const flush = async () => {
    try {
      if (waitFor) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([
          waitFor,
          new Promise((resolve) => (timer = setTimeout(resolve, OPENROUTER_TIMEOUT_MS + 5_000))),
        ]).finally(() => clearTimeout(timer));
      }
      await loggerProvider.forceFlush();
    } catch (error) {
      console.error("Failed to flush OpenTelemetry logs:", error);
    }
  };
  try {
    after(flush);
  } catch {
    // Outside a request scope (unit tests): flush in the background.
    void flush();
  }
}

function logError(requestId: string, error: unknown, streaming: boolean) {
  logger.emit({
    body: "AI chat error",
    severityNumber: SeverityNumber.ERROR,
    attributes: {
      request_id: requestId,
      error_type: error instanceof Error ? error.name : "Unknown",
      error_message:
        error instanceof Error ? error.message : "An unknown error occurred",
      streaming,
    },
  });
  flushLogsAfterResponse();
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

// --- Define Types ---
interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface OpenRouterUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

interface OpenRouterResponse {
  id: string;
  model: string;
  choices: {
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }[];
  usage?: OpenRouterUsage;
}

// Model pricing (per 1M tokens, OpenRouter list prices, October 2026) - update as needed
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "deepseek/deepseek-v4.1-flash": { input: 0.3, output: 1.2 },
  "openai/gpt-6-luna": { input: 0.1, output: 0.5 },
  "anthropic/claude-haiku-5.5": { input: 0.1, output: 0.5 },
};

const ALLOWED_MODELS = new Set(Object.keys(MODEL_PRICING));

function resolveModel(requested: unknown): string {
  return typeof requested === "string" && ALLOWED_MODELS.has(requested)
    ? requested
    : DEFAULT_MODEL;
}

// Drop anything that isn't a plain user/assistant message (clients must not
// inject system prompts), truncate oversized content, and keep the most
// recent turns that fit in the total budget.
function sanitizeHistory(history: unknown): ChatMessage[] {
  if (!Array.isArray(history)) return [];
  const recent = history
    .filter(
      (m): m is ChatMessage =>
        !!m &&
        typeof m === "object" &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string"
    )
    .slice(-MAX_HISTORY_MESSAGES);

  const kept: ChatMessage[] = [];
  let budget = MAX_HISTORY_TOTAL_CHARS;
  for (let i = recent.length - 1; i >= 0 && budget > 0; i--) {
    const content = recent[i].content.slice(
      0,
      Math.min(MAX_HISTORY_CONTENT_LENGTH, budget)
    );
    if (!content.trim()) continue;
    kept.push({ role: recent[i].role, content });
    budget -= content.length;
  }
  return kept.reverse();
}

function calculateCost(
  model: string,
  promptTokens: number,
  completionTokens: number
): number | null {
  const pricing = MODEL_PRICING[model];
  if (!pricing) return null;

  const inputCost = (promptTokens / 1_000_000) * pricing.input;
  const outputCost = (completionTokens / 1_000_000) * pricing.output;
  return inputCost + outputCost;
}

// The system prompt is built per question from what the site displays (see
// lib/guide-knowledge.ts), with field note excerpts that match the question.
async function buildMessages(
  req: Request,
  message: string,
  history: ChatMessage[]
) {
  const knowledge = await getSiteKnowledge(pagesOrigin(req.url));
  // Follow-ups like "tell me more" lean on the previous turn: its question
  // for retrieval, and the chapters its answer cited.
  const previousQuestion =
    history.findLast((m) => m.role === "user")?.content ?? "";
  const previousAnswer =
    history.findLast((m) => m.role === "assistant")?.content ?? "";
  const { prompt, passageIds } = buildGuidePrompt(knowledge, {
    query: `${previousQuestion}\n${message}`,
    today: new Date(),
    continuing: citedIds(previousAnswer),
  });
  const messages: ChatMessage[] = [
    { role: "system", content: prompt },
    ...history,
    { role: "user", content: message },
  ];
  return { messages, passageIds };
}

// Aborted when the visitor disconnects or the upstream call runs too long.
function upstreamSignal(req: Request): AbortSignal {
  return AbortSignal.any([req.signal, AbortSignal.timeout(OPENROUTER_TIMEOUT_MS)]);
}

function callOpenRouter(
  req: Request,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  stream: boolean
) {
  return fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://youssefchouay.com",
      "X-Title": "Youssef Chouay Portfolio",
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: MAX_ANSWER_TOKENS,
      temperature: 0.3,
      reasoning: REASONING,
      ...(stream ? { stream: true } : {}),
    }),
    signal: upstreamSignal(req),
  });
}

interface AskRequest {
  req: Request;
  apiKey: string;
  message: string;
  history: ChatMessage[];
  model: string;
  startTime: number;
  requestId: string;
}

// --- Streaming answer: OpenRouter's SSE, re-framed line by line ---
async function streamAnswer({
  req,
  apiKey,
  message,
  history,
  model,
  startTime,
  requestId,
}: AskRequest): Promise<Response> {
  const { messages, passageIds } = await buildMessages(req, message, history);
  const response = await callOpenRouter(req, apiKey, model, messages, true);

  if (!response.ok || !response.body) {
    const errorText = await response.text().catch(() => "");
    console.error("OpenRouter streaming error:", response.status, errorText);
    logError(requestId, new Error(`OpenRouter HTTP ${response.status}`), true);
    return new Response("Failed to get response from AI", { status: 502 });
  }

  // OpenRouter may send the generation id as a header; every chunk carries it.
  const headerGenerationId = response.headers.get("x-openrouter-generation-id");
  let generationId = headerGenerationId;
  const encoder = new TextEncoder();
  // stream: true keeps a multi-byte character split across chunks intact.
  const decoder = new TextDecoder();

  let buffer = "";
  let answer = "";
  let actualModel = model;
  let promptTokens = 0;
  let completionTokens = 0;
  let timeToFirstToken: number | null = null;
  let doneSent = false;
  let interrupted = false;
  let logged = false;
  let markLogged!: () => void;
  const loggedPromise = new Promise<void>((resolve) => (markLogged = resolve));

  const logConversation = (aborted: boolean) => {
    if (logged) return;
    logged = true;
    logger.emit({
      body: "LLM conversation",
      severityNumber: SeverityNumber.INFO,
      attributes: {
        request_id: requestId,
        question: message,
        answer,
        model: actualModel,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: promptTokens + completionTokens,
        response_time_ms: Date.now() - startTime,
        time_to_first_token_ms: timeToFirstToken,
        estimated_cost_usd: calculateCost(model, promptTokens, completionTokens),
        generation_id: generationId,
        conversation_length: history.length,
        retrieved_passages: passageIds.join(","),
        streaming: true,
        aborted,
      },
    });
    markLogged();
  };
  // Covers a visitor who leaves before the body is piped at all, when the
  // stream below is never read or cancelled.
  req.signal.addEventListener("abort", () => logConversation(true), { once: true });

  const sendDone = (controller: TransformStreamDefaultController<Uint8Array>) => {
    if (doneSent) return;
    doneSent = true;
    const metrics = {
      type: "metrics",
      model: actualModel,
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      responseTimeMs: Date.now() - startTime,
      timeToFirstTokenMs: timeToFirstToken,
      estimatedCost: calculateCost(model, promptTokens, completionTokens),
      generationId,
    };
    controller.enqueue(encoder.encode(`data: ${JSON.stringify(metrics)}\n\n`));
    controller.enqueue(encoder.encode("data: [DONE]\n\n"));
    logConversation(interrupted);
  };

  const processLine = (
    rawLine: string,
    controller: TransformStreamDefaultController<Uint8Array>
  ) => {
    // Comments (": OPENROUTER PROCESSING"), blank lines and other fields are
    // not data; "data:" may or may not be followed by a space.
    const line = rawLine.trim();
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (!data || doneSent) return;
    if (data === "[DONE]") {
      sendDone(controller);
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      return; // A full line that isn't JSON is noise, not a partial chunk.
    }
    if (typeof parsed?.model === "string" && parsed.model) {
      actualModel = parsed.model;
    }
    if (!generationId && typeof parsed?.id === "string" && parsed.id) {
      generationId = parsed.id;
    }
    const content = parsed?.choices?.[0]?.delta?.content;
    if (typeof content === "string" && content) {
      timeToFirstToken ??= Date.now() - startTime;
      answer += content;
    }
    if (parsed?.usage) {
      promptTokens = parsed.usage.prompt_tokens || promptTokens;
      completionTokens = parsed.usage.completion_tokens || completionTokens;
    }
    controller.enqueue(encoder.encode(`data: ${data}\n\n`));
  };

  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      // A line split across chunks waits in the buffer for its other half.
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) processLine(line, controller);
    },
    flush(controller) {
      buffer += decoder.decode();
      for (const line of buffer.split("\n")) processLine(line, controller);
      buffer = "";
      sendDone(controller);
    },
  });

  // If the upstream fails or times out mid-answer, end the stream normally so
  // the visitor keeps what already arrived. If the visitor leaves, cancel the
  // upstream request; either way the (partial) answer is logged.
  const upstream = response.body.getReader();
  const source = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await upstream.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch {
        interrupted = true;
        controller.close();
      }
    },
    cancel(reason) {
      logConversation(true);
      return upstream.cancel(reason).catch(() => {});
    },
  });
  flushLogsAfterResponse(loggedPromise);

  return new Response(source.pipeThrough(transform), {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Generation-Id": headerGenerationId || "",
    },
  });
}

// --- Whole answer as JSON ---
async function jsonAnswer({
  req,
  apiKey,
  message,
  history,
  model,
  startTime,
  requestId,
}: AskRequest): Promise<Response> {
  const { messages, passageIds } = await buildMessages(req, message, history);
  const response = await callOpenRouter(req, apiKey, model, messages, false);
  const responseTimeMs = Date.now() - startTime;

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    console.error("OpenRouter API Error:", response.status, errorText);
    logError(requestId, new Error(`OpenRouter HTTP ${response.status}`), false);
    return NextResponse.json(
      { error: "Failed to get response from AI" },
      { status: 502 }
    );
  }

  const data: OpenRouterResponse = await response.json();
  const generationId =
    response.headers.get("x-openrouter-generation-id") || data.id || null;
  const answer =
    data.choices?.[0]?.message?.content ||
    "Sorry, I couldn't generate a response.";
  const promptTokens = data.usage?.prompt_tokens || 0;
  const completionTokens = data.usage?.completion_tokens || 0;
  const totalTokens = data.usage?.total_tokens || 0;
  const estimatedCost = calculateCost(model, promptTokens, completionTokens);
  const actualModel = data.model || model;

  logger.emit({
    body: "LLM conversation",
    severityNumber: SeverityNumber.INFO,
    attributes: {
      request_id: requestId,
      question: message,
      answer,
      model: actualModel,
      prompt_tokens: promptTokens,
      completion_tokens: completionTokens,
      total_tokens: totalTokens,
      response_time_ms: responseTimeMs,
      estimated_cost_usd: estimatedCost,
      generation_id: generationId,
      conversation_length: history.length,
      retrieved_passages: passageIds.join(","),
      streaming: false,
    },
  });
  flushLogsAfterResponse();

  return NextResponse.json(
    {
      response: answer,
      metrics: {
        model: actualModel,
        promptTokens,
        completionTokens,
        totalTokens,
        responseTimeMs,
        estimatedCost,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

// --- API Route Handler ---
// Body: { message, history?, model?, stream? }. With `stream: true` (or an
// Accept: text/event-stream header) the answer streams as server-sent events;
// otherwise it comes back whole as JSON.
export async function POST(req: Request) {
  const startTime = Date.now();
  const requestId = `req-${startTime}-${Math.random().toString(36).slice(2, 9)}`;

  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }

  if (await isRateLimited(getClientKey(req))) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 }
    );
  }

  const body = await readJsonBody(req).catch(
    (): BodyResult => ({ ok: false, status: 400, error: "Unreadable body" })
  );
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }
  if (!body.value || typeof body.value !== "object" || Array.isArray(body.value)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object" },
      { status: 400 }
    );
  }

  const { message, history, model, stream } = body.value as Record<string, unknown>;
  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > MAX_MESSAGE_LENGTH
  ) {
    return NextResponse.json(
      { error: "Invalid message format" },
      { status: 400 }
    );
  }

  const ask: AskRequest = {
    req,
    apiKey,
    message,
    history: sanitizeHistory(history),
    model: resolveModel(model),
    startTime,
    requestId,
  };
  const wantsStream =
    stream === true ||
    (req.headers.get("accept") ?? "").toLowerCase().includes("text/event-stream");

  try {
    return wantsStream ? await streamAnswer(ask) : await jsonAnswer(ask);
  } catch (error: unknown) {
    if (req.signal.aborted) {
      // The visitor left before the answer started; nobody is waiting.
      logError(requestId, new Error("Client disconnected before the answer"), wantsStream);
      return new Response(null, { status: 499 });
    }
    logError(requestId, error, wantsStream);
    if (isTimeoutError(error)) {
      return NextResponse.json(
        { error: "Upstream request timed out" },
        { status: 504 }
      );
    }
    console.error("API Route Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
