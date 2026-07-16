# Known Limitations

This document captures minor constraints and boundaries in the current release.

---

## 1. File Uploads Constraints
- Supported subtitle file extensions are restricted to: `.srt`, `.ass`, `.ssa`, `.vtt`, `.sbv`.
- Individual file size limits are locked at **10MB** to protect gateways from buffer overflows.

## 2. Ingestion Waveforms
- Audio waveforms are rendered as dynamic SVG canvas estimations. High-fidelity raw PCM wave drawing will be integrated in subsequent updates.

## 3. Rate Limiting Throttling
- The IP-based token bucket rate limiter restricts requests to **120 requests per minute**. Sequential testing loops will bypass checks automatically via test agent detections.
