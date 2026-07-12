# AI Agent Runtime Manual

This document details the design and architecture of the **AI Agent Runtime** engine in FilmAI Studio.

---

## 1. Execution Lifecycle
Every supervisor agent action follows a clean, isolated query execution loop:
1. **Request Reception**: Task inputs, parameter mappings, and prompt variables are received.
2. **Context Aggregation**: Context manager fetches surrounding details from the Memory Store (L1 transient, L2 project-scoped, and L3 long-term memories).
3. **Knowledge Base Grounding (RAG)**: The runtime queries grounding txt files using lexical search terms matching the input prompt and appends matching content to the system prompt.
4. **Prompt Compilation**: Evaluates double-brace template tags (`{{variable}}`) inside system prompts.
5. **Model Routing selection**: Prompt and routing weights are submitted to the **Model Router** to determine the optimal model configuration (e.g. OpenAI vs Local).
6. **Execution with Provider Failovers**: Calls the provider center, capturing cost ledgers, latency speeds, and logging details. If the first choice fails, queries fallback configurations.
7. **Telemetry & Log Registration**: Records the conversation history, billing cost entries, and audit logs.

```
+─────────────────────+
|  User/System Task   |
+──────────┬──────────+
           │
           ▼
+─────────────────────+      +──────────────────────+
|   Context Manager   |◄────►| L1/L2/L3 Memory Store|
+──────────┬──────────+      +──────────────────────+
           │
           ▼
+─────────────────────+      +──────────────────────+
| Grounding Engine    |◄────►|Project Knowledge Base|
+──────────┬──────────+      +──────────────────────+
           │
           ▼
+─────────────────────+
| Prompt Compiler     |
+──────────┬──────────+
           │
           ▼
+─────────────────────+      +──────────────────────+
| Model Router        |◄────►| Cost/Latency Weights |
+──────────┬──────────+      +──────────────────────+
           │
           ▼
+─────────────────────+      +──────────────────────+
| Provider Center     |◄────►| Cloud/Local Fallback |
+─────────────────────+      +──────────────────────+
```

---

## 2. Memory Store Scopes
To support contextual conversations, three distinct memory scopes are managed:
- **L1 Transient Memory**: Memory blocks stored for the duration of a single execution stream or thread execution. Cleared when session contexts expire.
- **L2 Project-Scoped Memory**: Local project context variables such as formatting guidelines, character styling attributes, and timeline rules that apply only to that project.
- **L3 Long-term Persistent Memory**: Tenant configurations, user security profiles, and billing limits persisted globally.

---

## 3. Provider Abstraction Layer
The Model Router utilizes a provider abstraction center that wraps third-party clouds (OpenAI, Gemini, Claude) and local inference engines (Ollama, LM Studio).
- **Cost Multipliers**: Calculates expenses dynamically to decrement billing credits immediately after completions.
- **Latency Monitoring**: Measures processing speeds in milliseconds to adjust routing priority rules dynamically.
- **Failover Order**:
  `OpenAI GPT-4o` ➔ `Google Gemini 1.5 Pro` ➔ `Claude 3.5 Sonnet` ➔ `Local Llama-3`
