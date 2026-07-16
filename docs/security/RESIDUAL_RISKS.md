# Residual Risks & Deferred Items

This document records the accepted security configurations and deferred refactoring items.

---

## 1. Deferred Security Items

### A. Row-Level Security (RLS) on PostgreSQL
* **Description:** 중앙 집중식 RLS 정책 도입.
* **Mitigation:** Centralized DB dependency checks are implemented in code.
* **Risk Score:** Low (Accepted within current sprint scope).

### B. Subprocess Sandboxing for FFmpeg Stitcher
* **Description:** ffmpeg rendering process separation.
* **Mitigation:** Container resources are bounded; separate workers are planned for v2.
* **Risk Score:** Medium.

---

## 2. Risk Sign-off Registry
* All critical authentication bypasses and BOLA vulnerabilities are prioritized for remediation.
