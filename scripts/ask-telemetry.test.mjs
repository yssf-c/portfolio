import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, test } from "node:test";
import "./route-test-hooks.mjs";

// A stand-in PostHog that records what the OTLP exporter sends it.
const received = [];
const server = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    received.push({ path: req.url, auth: req.headers.authorization, body });
    res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
  });
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

process.env.POSTHOG_PROJECT_API_KEY = "phc_test_key";
process.env.NEXT_PUBLIC_POSTHOG_HOST = `http://127.0.0.1:${server.address().port}`;
process.env.OPENROUTER_API_KEY = "test-openrouter-key";

const askRoute = await import("../app/api/ask/route.ts");
after(() => server.close());

async function waitForLog(match) {
  const deadline = Date.now() + 5_000;
  let log;
  while (!(log = received.find((r) => match(r.body))) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return log;
}

test("a streamed answer is logged to PostHog once the stream ends", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith("https://openrouter.ai/")) {
      return new Response('<html><body><section id="about"><p>Bio</p></section></body></html>');
    }
    const chunks = [
      'data: {"model":"deepseek/deepseek-v4.1-flash","choices":[{"delta":{"content":"Logged "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"answer"}}],"usage":{"prompt_tokens":7,"completion_tokens":2}}\n\n',
      "data: [DONE]\n\n",
    ];
    return new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
          controller.close();
        },
      }),
      { headers: { "Content-Type": "text/event-stream", "x-openrouter-generation-id": "gen-log-1" } },
    );
  };

  try {
    const res = await askRoute.POST(
      new Request("https://youssefchouay.com/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-vercel-forwarded-for": "192.0.2.10" },
        body: JSON.stringify({ message: "What does Youssef build?", stream: true }),
      }),
    );
    assert.equal(res.status, 200);
    await res.text();

    const log = await waitForLog((body) => body.includes("LLM conversation"));
    assert.ok(log, "no conversation log reached the exporter");
    assert.equal(log.path, "/i/v1/logs");
    assert.equal(log.auth, "Bearer phc_test_key");
    assert.ok(log.body.includes("What does Youssef build?"));
    assert.ok(log.body.includes("Logged answer"));
    assert.ok(log.body.includes("gen-log-1"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("a visitor who leaves before the body is read is still logged", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith("https://openrouter.ai/")) return new Response("<html><body></body></html>");
    // Headers arrive, then nothing: a body that would never end on its own.
    return new Response(new ReadableStream({ start() {} }), {
      headers: { "Content-Type": "text/event-stream" },
    });
  };
  try {
    const controller = new AbortController();
    const res = await askRoute.POST(
      new Request("https://youssefchouay.com/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-vercel-forwarded-for": "192.0.2.11" },
        body: JSON.stringify({ message: "Leaving before any answer", stream: true }),
        signal: controller.signal,
      }),
    );
    assert.equal(res.status, 200);
    controller.abort(); // and the body is never read or cancelled

    const log = await waitForLog((body) => body.includes("Leaving before any answer"));
    assert.ok(log, "an abandoned stream was never logged");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
