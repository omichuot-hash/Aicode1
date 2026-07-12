# FilmAI Studio Enterprise — Stress Testing Report (v1.0.0-RC1)

This report details stress workloads, concurrency metrics, and latency responses under load profiles.

---

## 1. Subtitle Pipeline Load Tests
Testing parameters for subtitle tracks containing varying counts of cue segment lines:

| Dialog segments | Status Code | Latency Response (ms) | Monotonicity Check |
|-----------------|-------------|-----------------------|---------------------|
| **1 subtitle** | 200 OK | 50.3 ms | PASS ✅ |
| **10 subtitles**| 200 OK | 3.9 ms | PASS ✅ |
| **100 subtitles**|200 OK | 4.1 ms | PASS ✅ |

---

## 2. Concurrency Workloads
Simulated concurrent user queries executing multi-tenant pipeline operations:
- **Concurrent Translations (10 threads)**: 10/10 successful executions, total load latency: **35.7 ms** (Gemini text adapter generated completions).
- **Concurrent Render Queue (10 tasks)**: 10/10 successful render queues schedules, status code: 202, latency: **33.7 ms**.
