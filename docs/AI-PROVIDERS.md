# AI Provider Integration & Routing Specification

This document details the third-party AI models supported by FilmAI Studio, request routing configurations, and cost management metrics.

## 1. Supported Providers & Models

| Provider | Capability | Model/Endpoint | Primary/Fallback |
| :--- | :--- | :--- | :--- |
| **Google Gemini** | Screenwriting & Parsing | `gemini-1.5-pro` / `gemini-1.5-flash` | Primary (Text/Analysis) |
| **OpenAI** | Text Translation | `gpt-4o-mini` | Fallback |
| **ElevenLabs** | Voice Synthesis & Cloning | Multilingual v2 / Custom clones | Primary (Audio) |
| **Runway Gen-2/Gen-3** | Video Synthesis | Runway Video API | Primary (Video Generation) |
| **Fal.ai / Replicate** | Image/Video Diffusion | Stable Diffusion 3 / Luma Dream Machine | Secondary/Fallback |
| **Local Services** | Local Audio / Video | XTTS v2, Stable Video Diffusion (SVD) | Offline/Local Backups |

## 2. API Routing & Fallback Pipeline

```mermaid
graph TD
    Request([Orchestrator Task]) --> Route{Check Provider Health}
    Route -->|Healthy| Primary[Send to Primary API: e.g. ElevenLabs]
    Route -->|Degraded/Timeout| Fallback[Redirect to Fallback: e.g. Local XTTS]
    Primary -->|Error 429/503| Fallback
    Fallback --> Result([Save Asset to Storage])
```

### Failover Trigger Rules
1. **HTTP Status Code 429 (Rate Limit):** Wait 2 seconds, retry once. If it fails again, redirect immediately to the fallback model.
2. **HTTP Status Code 500/503 (Server Error):** Bypass and fall back to the backup provider.
3. **Execution Timeout:** If a video generation endpoint does not return a response within 120 seconds, terminate the API call and switch to a fallback rendering agent.

## 3. Cost Control & Budgeting Policies
* **Daily Workspace Budgets:** Administrators can set maximum spending limits (e.g. $50/day) on third-party APIs. When the threshold is reached, the orchestrator redirects all subsequent render jobs to local open-source models (leveraging local GPU workers).
* **Asset Size Limits:** Limit video generation prompts to a maximum duration of 5 seconds per clip to avoid runaway API charges.
* **Token Caching:** Frequently generated script parts or visual assets are cached in Redis to prevent repeating expensive model inferences.
