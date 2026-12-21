
import { createServer } from "node:http";
import { getCompanionConfig } from "./companionConfig.mjs";

const PORT = Number(process.env.PORT || 3001);
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-20b";

const defaultOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];
const envOrigins = process.env.CORS_ALLOWED_ORIGINS
  ? process.env.CORS_ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
  : [];
const allowedOrigins = new Set([...defaultOrigins, ...envOrigins]);

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;

      if (body.length > 100_000) {
        reject(new Error("Request too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });

    req.on("error", reject);
  });
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;

  if (allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "GET" && req.url === "/health") {
    sendJson(res, 200, {
      status: "ok",
      message: "MoveSync backend is running!",
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/companion/chat") {
    try {
      const body = await readJson(req);

      const { companionId, message, history = [] } = body;

      const companion = getCompanionConfig(companionId);

      if (!companion) {
        sendJson(res, 400, { error: "Unknown companion." });
        return;
      }

      if (typeof message !== "string" || !message.trim()) {
        sendJson(res, 400, { error: "A message is required." });
        return;
      }

      if (message.length > 2000) {
        sendJson(res, 400, { error: "Message is too long." });
        return;
      }

      if (!Array.isArray(history)) {
        sendJson(res, 400, { error: "Invalid conversation history." });
        return;
      }

      const conversationHistory = history
        .slice(-12)
        .filter(
          (item) =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.text === "string" &&
            item.text.trim()
        )
        .map((item) => ({
          role: item.role,
          content: item.text.slice(0, 2000),
        }));

      const apiKey = process.env.GROQ_API_KEY;

      if (!apiKey) {
        sendJson(res, 500, { error: "AI service is not configured." });
        return;
      }

      let groqResponse;
      try {
        groqResponse = await fetch(GROQ_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(30_000),
          body: JSON.stringify({
            model: MODEL,
            reasoning_effort: "low",
            include_reasoning: false,
            messages: [
              {
                role: "system",
                content: companion.systemInstruction,
              },
              ...conversationHistory,
              {
                role: "user",
                content: message.trim(),
              },
            ],
            max_completion_tokens: 1600,
          }),
        });
      } catch (error) {
        const timedOut =
          error?.name === "TimeoutError" || error?.name === "AbortError";
        console.error("Groq request failed:", timedOut ? "timeout" : "network error");
        sendJson(res, 502, {
          error: timedOut
            ? "The AI service timed out. Please try again."
            : "The AI service is temporarily unavailable. Please try again.",
        });
        return;
      }

      if (!groqResponse.ok) {
        console.error("Groq API returned status:", groqResponse.status);
        sendJson(res, 502, { error: "The AI service could not process the message." });
        return;
      }

      let data;
      try {
        data = await groqResponse.json();
      } catch {
        console.error("Groq returned an invalid response.");
        sendJson(res, 502, { error: "The AI service returned an invalid response." });
        return;
      }
      const reply = data.choices?.[0]?.message?.content;

      if (typeof reply !== "string" || !reply.trim()) {
        sendJson(res, 502, { error: "The AI service returned an empty response." });
        return;
      }

      sendJson(res, 200, {
        reply: reply.trim(),
      });
    } catch (error) {
      console.error("Companion endpoint request failed:", error?.name ?? "Error");
      sendJson(res, 400, {
        error: "Could not process the chat request.",
      });
    }

    return;
  }

  sendJson(res, 404, { error: "Route not found." });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`MoveSync backend running at http://0.0.0.0:${PORT}`);
});
