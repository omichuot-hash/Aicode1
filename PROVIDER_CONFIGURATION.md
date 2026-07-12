# FilmAI Studio Enterprise — Provider Configurations Specification

This guide details configuration coordinates, latency targets, and fallback mappings.

---

## 1. Model Registry Parameters

```json
{
  "gemini-2.5-flash": {
    "provider": "gemini",
    "capabilities": ["text", "vision", "audio"],
    "cost_per_1k_tokens": 0.0003,
    "latency_target_ms": 150,
    "fallbacks": ["gemini-1.5-pro"]
  },
  "gemini-2.5-pro": {
    "provider": "gemini",
    "capabilities": ["text", "vision", "audio"],
    "cost_per_1k_tokens": 0.0015,
    "latency_target_ms": 240,
    "fallbacks": ["openai-gpt-4o"]
  },
  "whisper-1": {
    "provider": "whisper",
    "capabilities": ["audio"],
    "cost_per_1k_tokens": 0.006,
    "latency_target_ms": 300,
    "fallbacks": []
  }
}
```

---

## 2. Global Fallback Sequences
- Screenplays Translation: `deepseek-chat` -> `qwen-max` -> `openai-gpt-4o`.
- Dialogue Text-to-Speech: `elevenlabs-multilingual` -> `xtts-local`.
- Scene Image Diffusion: `sdxl-diffusion` -> `flux-dev`.
