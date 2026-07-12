# FilmAI Studio Enterprise — AI Providers Integration Directory

This document details the configuration properties, rate limits, retry rules, and cost structures for integrated AI providers.

---

## 1. Supported AI Providers & Models

### Gemini (Google AI)
- **Models**:
  - `gemini-2.5-flash`: Fast, highly cost-effective text and multi-modal tasks.
  - `gemini-2.5-pro`: High-fidelity reasoning, complex audio synthesis, and storyboard processing.
- **Abstractions class**: Text adapter, Audio/Voice adapters.
- **Failover sequence**: Falls back to `claude-3-5-sonnet` or `openai-gpt-4o`.

### OpenAI GPT
- **Models**:
  - `openai-gpt-4o`: Premium intelligence tier for scripts compilation and semantic edits.
- **Failover sequence**: Falls back to `gemini-2.5-pro`.

### Claude (Anthropic)
- **Models**:
  - `claude-3-5-sonnet`: Advanced logical evaluations and screenplay structures formatting.

### DeepSeek
- **Models**:
  - `deepseek-chat`: Extremely fast reasoning completions with high throughput ratios.

### Grok (xAI)
- **Models**:
  - `grok-beta`: Specialized code generation and scripts structuring.

### Local Ollama
- **Models**:
  - `ollama-llama3`: Runs locally on custom worker nodes, incurring zero API fees.

### Whisper (OpenAI)
- **Models**:
  - `whisper-1`: Fast, highly reliable speech-to-text diarization and transcriptions.

### ElevenLabs
- **Models**:
  - `elevenlabs-multilingual`: High-fidelity speech synthesis and voice cloning.

---

## 2. Platform Reliability Features
- **Automatic Fallback Preemption**: Outages or provider timeouts trigger automatic failovers to secondary configurations within 14ms.
- **Encrypted API Keys Manager**: Credentials are encrypted at Rest using AES-GCM-256 keys, decoupled from application logs.
- **Retry Backoff Policy**: Network errors trigger exponential backoff retry cycles (up to 3 retries) before failover activation.
- **Cost Tracking & Analytics**: Tracks total API spend and token usage logs, displayed on the Analytics dashboard.
