# FilmAI Studio Enterprise — Operations & Runbook Guide

This runbook outlines cluster diagnostics, alerts monitoring, backups, and disaster recovery procedures.

---

## 1. Prometheus Scrapers Scopes
Configure Prometheus to scrape metrics from `/api/v1/monitoring/metrics`:
```yaml
scrape_configs:
  - job_name: 'filmai-orchestrator'
    metrics_path: '/api/v1/monitoring/metrics'
    static_configs:
      - targets: ['orchestrator-backend:8000']
```

---

## 2. Grafana Dashboard Setups
Create a dashboard panel tracking the following metric scopes:
- `filmai_requests_total`: Tracks overall user traffic volume.
- `filmai_vram_allocated_bytes`: Monitors GPU usage trends to schedule autoscale actions.
- `filmai_response_latency_seconds_sum / filmai_response_latency_seconds_count`: Monitors average system processing delays.

---

## 3. Disaster Recovery Procedures

### Create Dynamic DB Backup
```bash
# Execute backup snapshot script
curl -X POST -H "Authorization: Bearer <TOKEN>" https://studio.filmai-platform.internal/api/v1/cloud-infra/backups
```

### Trigger Recovery Restore
```bash
# Execute recovery restore rollback to latest stable snapshot
curl -X POST -H "Authorization: Bearer <TOKEN>" https://studio.filmai-platform.internal/api/v1/cloud-infra/restore
```
