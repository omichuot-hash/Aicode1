# Platform Service: AI Provider Center

The AI Provider Center handles credential handshakes, client configurations, automatic rate limit buffering, and fallbacks.

---

## 1. Supported Providers & Models
- **Text & Screenplay generation:** OpenAI (GPT-4o), Gemini (Gemini 1.5 Pro/Flash), Claude (Claude 3.5 Sonnet), and Local models (Ollama/Llama-3).
- **Audio & TTS synthesis:** ElevenLabs, XTTS, and local Voicecraft models.
- **Image & Video diffusion:** Stable Diffusion (SDXL), Flux (Flux.1 Dev/Schnell), ComfyUI, Runway, and SVD.

---

## 2. Platform Failover Strategy

If a model execution encounters API transport failures or token rate limits, the request automatically falls back to secondary configurations:

```
[Target Request: Claude 3.5] ──(HTTP 429 / Timeout)──> [Fallback 1: GPT-4o] ──(Error)──> [Fallback 2: Gemini 1.5]
```

---

## 3. Telemetry, Cost Tracking & Rate Limiting

- **Rate Limiting:** Sliding-window counters (stored in Redis or in-memory tables) limit concurrent prompts per workspace.
- **Cost ledger entries:** Every model call emits a telemetry event listing tokens / seconds count.
- **Drizzle schema representation (`ai_providers`):**
```typescript
export const aiProviders = pgTable("ai_providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  providerName: varchar("provider_name", { length: 100 }), // openai, gemini, etc
  apiKeyEncrypted: varchar("api_key_encrypted", { length: 512 }),
  modelConfigs: jsonb("model_configs"), // contains fallbacks rules
  rateLimitConfig: jsonb("rate_limit_config") // tokens per min limits
});
```
