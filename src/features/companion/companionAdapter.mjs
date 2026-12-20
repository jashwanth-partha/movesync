// Provider-independent AI Companion adapter.
// Keeps UI decoupled from any specific backend LLM/voice provider.
// Never fabricates AI replies or exposes API keys in the browser bundle.

export function createCompanionAdapter({
  endpoint = null,
  fetchImpl = globalThis.fetch,
} = {}) {
  const configured = Boolean(endpoint && typeof endpoint === "string" && endpoint.trim());

  return Object.freeze({
    isConnected() {
      return configured;
    },
    getStatus() {
      if (configured) {
        return {
          state: "connected",
          label: "AI Companion ready",
          detail: "Messages are sent to your configured backend companion endpoint.",
          voiceSupported: false,
        };
      }
      return {
        state: "disconnected",
        label: "AI service not connected",
        detail:
          "Connect a secure backend AI endpoint to unlock live chat and voice. Character animations and Play Together activities work locally right now.",
        voiceSupported: false,
      };
    },
    async sendMessage({ profile, message, history = [] }) {
      const trimmed = typeof message === "string" ? message.trim() : "";
      if (!trimmed) {
        return { ok: false, reason: "empty", reply: null };
      }

      if (!configured) {
        return {
          ok: false,
          reason: "disconnected",
          reply: null,
          notice: `Live AI chat with ${profile.name} is not connected in this build (no backend AI provider configured). No reply was simulated.`,
        };
      }

      try {
        const response = await fetchImpl(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            companionId: profile.id,
            systemInstruction: profile.systemInstructionBlueprint,
            message: trimmed,
            history: history.slice(-12),
          }),
        });
        if (!response.ok) {
          return {
            ok: false,
            reason: "http-error",
            reply: null,
            notice: `${profile.name}'s AI service returned an error (${response.status}).`,
          };
        }
        const data = await response.json();
        if (typeof data?.reply !== "string" || !data.reply.trim()) {
          return {
            ok: false,
            reason: "invalid-response",
            reply: null,
            notice: "The configured AI endpoint returned an unexpected response.",
          };
        }
        return { ok: true, reason: null, reply: data.reply.trim() };
      } catch {
        return {
          ok: false,
          reason: "network-error",
          reply: null,
          notice: `Could not reach ${profile.name}'s AI service. Check your connection and try again.`,
        };
      }
    },
  });
}

export const defaultCompanionAdapter = createCompanionAdapter({
  endpoint: import.meta.env?.VITE_COMPANION_ENDPOINT || null,
});
