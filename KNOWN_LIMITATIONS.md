# FilmAI Studio Enterprise — Known Limitations (v1.0.0)

This document catalogs identified platform limitations to consider for operations.

---

## 1. Resource Constraints
- **Concurrent GPU tasks**: Dynamic worker scaling processes a maximum of 10 concurrent render jobs per worker pod node to prevent VRAM memory overflows. Excess tasks remain in the Priority Queue.
- **Ollama Local Speeds**: Executing local Ollama text generations on standard CPU nodes increases latency to ~1200ms compared to GPU deployments.

---

## 2. API Rate Limits
- **AI Providers Thresholds**: High token traffic volumes may trigger API rate limit exemptions on third-party endpoints. The engine handles this via automatic preemption fallbacks to healthy alternative providers.
- **File Upload Limits**: Media asset uploads via the gateway are limited to **500 MB** per file to prevent connection timeouts. Larger assets must be uploaded directly to MinIO.
