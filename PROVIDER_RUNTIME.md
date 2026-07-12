# AI Provider Runtime Specification Manual

This document details client integrations, secret managers, and endpoint routing configurations for the Multi-Provider AI Platform in FilmAI Studio.

---

## 1. Supported AI Providers
The platform runtime integrates 8 distinct AI providers:
- **Cloud SaaS Providers**:
  - **OpenAI**: Native integration for GPT-4o models using standard Bearer API Keys.
  - **Gemini**: Integrates Google Vertex & AI Studio SDKs for high-volume multimodal contexts.
  - **Claude**: Anthropic SDK integration optimized for sonnet and haiku agents.
  - **Grok**: xAI API endpoint integrations.
- **Local/On-Premise Providers**:
  - **Ollama**: Local CPU/GPU orchestration runner targeting Llama and Qwen weights.
  - **DeepSeek**: Specialized client libraries for DeepSeek chat interfaces.
  - **Qwen**: Alibaba cloud Qwen client libraries integration.
- **Aggregation Providers**:
  - **OpenRouter**: Unified API routing wrapping external open source models.

---

## 2. API Key secrets configurations
API credentials are securely managed inside cloud profiles configurations (Sprint 27/28 Vault Secrets):
- Key names map as follows: `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`, `GROK_API_KEY`, `OPENROUTER_API_KEY`.
- Local instances (Ollama, XTTS, Fish Speech) use dynamic endpoint endpoints without API Key checks.

---

## 3. Provider Health Monitoring Diagnostics
Connectivity statuses are checked periodically:
- **Online**: Provider accepts connections and meets baseline latency criteria.
- **Degraded**: Network timeouts are detected, or response times spike >2.5x standard.
- **Offline**: Connection is rejected. Automatically triggers the failover routing engine.
