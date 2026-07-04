# Model Provider Architecture Specification

This document details the unified Model Provider Gateway architecture for FilmAI Studio, managing model routing, load balancing, rate limiting, and cost optimization configurations across multiple LLM backends.

---

## 1. Gateway Routing Architecture

The Model Provider Gateway abstracts multiple cloud and local model APIs into a single interface, handling formatting, token tracking, and response streaming.

```
                  +--------------------------------+
                  |    Model Gateway Controller    |
                  +--------------------------------+
                                   |
                  +--------------------------------+
                  |   Routing & Balancing Engine   |
                  +--------------------------------+
                     /             |            \
                    v              v             v
            [ Cloud APIs ]   [ OpenRouters ]  [ Local Engines ]
            - Gemini         - OpenRouter     - Ollama
            - OpenAI                          - LM Studio
            - Claude                          - Custom OpenAI API
            - DeepSeek / Qwen
```

---

## 2. Supported Model Providers & Adapters

The gateway uses modular adapter classes to map incoming prompt payloads into provider-specific request formats:

| Provider | Access Mode | Recommended Target Models | Role |
| :--- | :--- | :--- | :--- |
| **Google Gemini** | Native REST | `gemini-1.5-pro`, `gemini-1.5-flash` | Primary (Script Writing & Parsing) |
| **OpenAI** | Native SDK | `gpt-4o`, `gpt-4o-mini` | Secondary (Translation & Analysis) |
| **Anthropic Claude**| Native SDK | `claude-3-5-sonnet` | Specialized Screenplay Reviews |
| **DeepSeek** | API / OpenRouter | `deepseek-chat` | Coding Tasks & Advanced Logic |
| **Qwen** | API / OpenRouter | `qwen-2.5-72b` | Multi-language translation tasks |
| **OpenRouter** | HTTP Client | Dynamic model endpoints | Failover Cloud Pool |
| **Ollama** | Local Port 11434 | `llama-3.1`, `mistral` | Offline fallback and local testing |
| **LM Studio** | Local Port 1234 | Custom local GGUF models | Local GUI sandbox testing |
| **Custom OpenAI API**| Configurable URL | Custom fine-tuned models | Private enterprise deployments |

---

## 3. Resilience & Routing Logic

### 3.1 Dynamic Fallback Path
When a model fails or encounters rate limits, the gateway routes the request through a configured failover path:

```
[ Primary: Claude-Sonnet ] ---> (429 Rate Limit) ---> [ Fallback 1: Gemini-Pro ]
                                                                 | (Timeout)
                                                                 v
                                                     [ Fallback 2: OpenRouter ]
                                                                 | (Network Down)
                                                                 v
                                                     [ Fallback 3: Local Ollama ]
```

### 3.2 Load Balancing
Requests are distributed across multiple provider endpoints using two strategies:
1. **Weighted Round-Robin:** Routes requests to endpoints based on configured capability scores.
2. **Latency-Based Routing:** Monitors average response times across endpoints and routes tasks to the fastest active provider.

### 3.3 Rate Limit Management
To prevent API lockout errors, the gateway tracks rate limits using a **Token Bucket** algorithm in Redis:
* **RPM (Requests Per Minute):** Rate-limiter tracking requests per provider.
* **TPM (Tokens Per Minute):** Pre-estimates prompt token sizes and delays requests if the allocation is exhausted.
* **Sliding Window:** Tracks requests in a 60-second window, queuing tasks if limits are reached.

### 3.4 Intelligent Retry with Jitter
Failed API calls are retried using exponential backoff with full jitter to avoid stampeding servers:

$$t_{retry} = 2^{attempt} \times \text{delay} + \text{random\_jitter}$$

* **Max Retries:** 3 attempts.
* **Retryable Codes:** 429 (Rate Limit), 503 (Service Unavailable), 504 (Gateway Timeout).
* **Non-Retryable Codes:** 400 (Bad Request), 401 (Unauthorized), 403 (Forbidden).

---

## 4. Execution Priorities

To ensure responsive performance, requests are scheduled based on task priority:

1. **High Priority (Interactive):** Autocomplete queries, script parsing tools, and chat actions. These tasks bypass queues to return results instantly.
2. **Medium Priority (Asynchronous):** Storyboard prompt generation and character profiling tasks.
3. **Low Priority (Batch):** Large script analytics, subtitle translations, and long-form indexing tasks.

---

## 5. Cost Optimization Strategies

To manage API costs, the gateway applies four strategies:

1. **Semantic Caching:** Hashes prompt inputs and caches responses in Redis. Similar queries (e.g. repeating the same script analysis) retrieve cached outputs instantly, saving token costs.
2. **Model Tier Matching:** Matches prompt complexity to the cheapest model that can complete the task. (e.g. routes simple character extraction to `gemini-1.5-flash` instead of `gemini-1.5-pro`).
3. **Token Limit Policies:** Truncates prompt context histories and enforces max output token budgets to prevent runaway token costs.
4. **Offline Local Routing:** Automatically redirects background batch tasks to local Ollama/LM Studio nodes when GPU resources are idle.
