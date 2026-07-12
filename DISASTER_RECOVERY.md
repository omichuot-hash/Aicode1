# FilmAI Studio Enterprise — Disaster Recovery Guide

This guide details steps to handle outages, nodes failovers, and rollback triggers.

---

## 1. Primary Failover Scenarios
- **Postgres Node Outage**: HAProxy redirects write queries to primary replica nodes.
- **Provider API Outage**: Engine fallbacks automatically route prompts to secondary providers.

---

## 2. Disaster Recovery Restores
If database corruption occurs:
1. Fetch latest stable backup snapshot from S3/MinIO.
2. Route a POST request to `/api/v1/cloud-infra/restore` with authorization token.
3. Validate metrics on the dashboard to ensure the restore completed successfully.
