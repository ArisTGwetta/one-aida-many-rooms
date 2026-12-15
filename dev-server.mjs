import { portraits } from "./emotion-portrait.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createProviders, maxEnvelopeBytes, openAIModel, ProviderError } from "./providers.mjs";
import { ConversationValidationError } from "./conversation.mjs";

const host = "127.0.0.1";
const port = 8787;
const authority = `${host}:${port}`;
const origin = `http://${authority}`;
const routes = new Map([
  ["/", ["index.html", "text/html"]],
  ...portraits.map(([, , , file]) => [`/portraits/${file}`, [`portraits/${file}`, "image/png"]]),
  ["/apple-touch-icon.png", ["apple-touch-icon.png", "image/png"]],
  ["/aida_white_icon.ico", ["aida_white_icon.ico", "image/x-icon"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/mobile-view.css", ["mobile-view.css", "text/css"]],
  ["/theater/theater.css", ["theater/theater.css", "text/css"]],
  ...["living-mind.mjs", "memory-bridge.mjs", "browser-credentials.mjs", "providers.mjs", "prompt-budget.mjs", "recent-plus.mjs", "vendor/tokenizer/core.mjs", "vendor/tokenizer/o200k_base.mjs",
    ...["app", "capability", "characters", "continuity", "contracts", "drive-store", "ledger", "providers", "rehearsal", "reports", "restore", "turns"].map(name => `theater/${name}.mjs`)]
    .map(name => [`/${name}`, [name, "text/javascript"]]),
  ...["snail-mini.mjs", "uncle-chatt.mjs", "visual-preparation.mjs", "vendor/pdfjs/pdf.min.mjs", "vendor/pdfjs/pdf.worker.min.mjs", "glasses.mjs", "mind-palace.mjs", "mobile-view.mjs", "emotion-portrait.mjs", "visual-display.mjs", "app.mjs", "memory.mjs", "conversation.mjs", "recent-journal.mjs", "sleep.mjs", "sleep-contract.mjs", "sleep-panel.mjs", "awake-context.mjs", "skill-registry.mjs", "project-skills.mjs"]
    .map(name => [`/${name}`, [name, "text/javascript"]])
]);
const provider = createProviders({
  apiKey: process.env.OPENAI_API_KEY,
  ollamaEndpoint: process.env.AIDA_OLLAMA_ENDPOINT
});
const config = JSON.parse(await readFile(new URL("./oauth.config.json", import.meta.url), "utf8"));
// The development origin still requires an existing Google client registration.
config.google.javascriptOrigin = origin;
let busy = false;

function send(response, status, body, type = "application/json") {
  response.writeHead(status, {
    "Content-Type": type.startsWith("image/") ? type : `${type}; charset=utf-8`, "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer"
  });
  response.end(type === "application/json" ? JSON.stringify(body) : body);
}

export async function handleRequest(request, response) {
  if (request.headers.host !== authority) return send(response, 403, { error: "Use the loopback URL." });
  let path;
  try {
    path = new URL(request.url, origin).pathname;
  } catch {
    return send(response, 400, { error: "Invalid request URL." });
  }
  if (request.method === "GET") {
    if (path === "/oauth.config.json") return send(response, 200, config);
    if (path === "/dev-config") return send(response, 200, {
      openAIModel,
      ollamaConfigured: Boolean(process.env.AIDA_OLLAMA_ENDPOINT),
      ollamaModel: process.env.AIDA_OLLAMA_MODEL ?? ""
    });
    const asset = routes.get(path);
    if (asset) {
      try {
        return send(response, 200, await readFile(new URL(asset[0], import.meta.url), asset[1].startsWith("image/") ? undefined : "utf8"), asset[1]);
      } catch {
        return send(response, 500, { error: "Could not load the application asset." });
      }
    }
  }
  if (request.method !== "POST" || path !== "/dev-chat") return send(response, 404, { error: "Unknown route." });
  if (request.headers.origin !== origin || request.headers["content-type"] !== "application/json") {
    return send(response, 403, { error: "Use the local Aida page to send a conversation turn." });
  }
  if (busy) return send(response, 429, { error: "A conversation turn is already in progress." });
  busy = true;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > maxEnvelopeBytes + 1024) {
        send(response, 413, { error: "The conversation request is too large." });
        return;
      }
      chunks.push(chunk);
    }
    let input;
    try {
      input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(response, 400, { error: "Invalid conversation request JSON." });
    }
    if (!input || typeof input !== "object") return send(response, 400, { error: "Invalid conversation request." });
    send(response, 200, await provider(input));
  } catch (error) {
    if(error.diagnostic==='prompt_budget')return send(response,502,{error:error.message,code:'conversation_validation',diagnostic:error.diagnostic,promptBudget:error.promptBudget});
    if (error instanceof ConversationValidationError) {
      return send(response, 502, { error: error.message, code: "conversation_validation", diagnostic: error.diagnostic, diagnosticDetails:error.diagnosticDetails, usage: error.usage });
    }
    send(response, 502, { error: error instanceof ProviderError
      ? error.message : "The provider reply did not match the requested contract.", usage: error.usage });
  } finally {
    busy = false;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createServer({ requestTimeout: 15000 }, handleRequest);
  server.listen(port, host, () => console.log(`Aida development server: ${origin}/`));
}
