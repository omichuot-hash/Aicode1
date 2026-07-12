# FilmAI Studio Enterprise Operations Guide

This guide details logging configurations, Prometheus scrapers, Loki queries, OpenTelemetry spans, and disaster recovery procedures.

---

## 1. Prometheus Scrapers
A Prometheus agent scrapes metrics from `/api/v1/monitoring/metrics`:
- **Scrape Interval**: 15 seconds.
- **Alert Rules**: Trigger warning emails if system latency exceeds 500ms.

---

## 2. Loki Logs & OpenTelemetry
Logs and traces are unified:
- **Loki Log Aggregation**: Gather structured logging feeds.
- **OpenTelemetry**: Trace spans track microservice calls to isolate latency bottlenecks.

---

## 3. Disaster Recovery Procedures
In the event of database corruption or hardware failure:
1. Identify the latest stable snapshot from backups registry list.
2. Trigger recovery restore rollback via the UI or by posting to `/api/v1/cloud-infra/restore`.
3. Verify cluster state logs to ensure nodes are fully synced.
