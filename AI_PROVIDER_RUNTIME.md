# FilmAI Studio Enterprise — AI Provider Runtime Engine

This document details the architecture, request lifetimes, retry loops, and failover parameters of the multi-provider routing gateway.

---

## 1. Unified Interface Flow

```mermaid
graph TD
    A[API Endpoint] --> B[Multi-Provider Router Engine]
    B --> C{Verify Provider Health}
    C -- Offline --> D[Failover pre-emption fallback]
    C -- Online --> E[Invoke Provider Adapter]
    E -- Error / Timeout --> F[Retry logic exponential backoff]
    F -- 3 Failures --> D
    D --> G[Route query to fallback model]
```

---

## 2. Request Lifetime Policies
- **Timeout Management**: All model requests are bound by client timeouts:
  - Text completions: **10 seconds** limit.
  - Media/Audio generation (Voice/Diffusion): **45 seconds** limit.
- **Retry Backoff Algorithm**: Retries are scheduled with exponential delay curves:
  - Initial delay: **500 ms**.
  - Multiplier: **2.0** factor.
  - Retries cap: **3 attempts**.
- **Token Counter & Cost Tracking**: Computes exact tokens consumed for prompts and completions, mapping them to USD parameters:
  - Gemini 2.5 Flash: $0.0003 / 1K tokens.
  - DeepSeek Chat: $0.0002 / 1K tokens.
  - ElevenLabs voice: $0.02 / 1K tokens.
