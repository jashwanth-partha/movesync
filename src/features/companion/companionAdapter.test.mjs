import assert from "node:assert/strict";
import test from "node:test";
import { createCompanionAdapter } from "./companionAdapter.mjs";

const PROFILE = {
  id: "blob",
  name: "Piku",
  systemInstructionBlueprint: "Be playful.",
};

test("companionAdapter reports disconnected honestly without fabricating replies", async () => {
  const adapter = createCompanionAdapter({ endpoint: null });
  assert.equal(adapter.isConnected(), false);
  assert.equal(adapter.getStatus().state, "disconnected");

  const result = await adapter.sendMessage({ profile: PROFILE, message: "Hello!" });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "disconnected");
  assert.equal(result.reply, null);
  assert.match(result.notice, /not connected/i);
});

test("companionAdapter sends messages when configured endpoint responds cleanly", async () => {
  let receivedPayload = null;
  const mockFetch = async (_url, options) => {
    receivedPayload = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ reply: "Hi from Piku!" }),
    };
  };

  const adapter = createCompanionAdapter({
    endpoint: "https://example.test/companion",
    fetchImpl: mockFetch,
  });
  assert.equal(adapter.isConnected(), true);
  assert.equal(adapter.getStatus().state, "connected");

  const result = await adapter.sendMessage({
    profile: PROFILE,
    message: "Tell me something fun",
    history: [],
  });
  assert.equal(result.ok, true);
  assert.equal(result.reply, "Hi from Piku!");
  assert.equal(receivedPayload.companionId, "blob");
  assert.equal("systemInstruction" in receivedPayload, false);
});

test("companionAdapter reports backend failures without fabricating a reply", async () => {
  const adapter = createCompanionAdapter({
    endpoint: "https://example.test/companion",
    fetchImpl: async () => ({ ok: false, status: 502 }),
  });

  const result = await adapter.sendMessage({
    profile: PROFILE,
    message: "Can you help?",
  });

  assert.equal(result.ok, false);
  assert.equal(result.reply, null);
  assert.match(result.notice, /error \(502\)/i);
});
